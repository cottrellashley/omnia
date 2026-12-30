// Read-only export of the EPFL 1891-95 London GeoPackage to buffered slippy tiles.
// For the source edition, attribution, limitations and license see manifest.json.
#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <map>
#include <sqlite3.h>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>
#include <zlib.h>
using namespace std;
namespace fs = std::filesystem;
using Bytes = string;
// Bounded reader for the edition checked by the caller.
struct Reader {
  const unsigned char *at;
  const unsigned char *end;
  template <typename T> T next() {
    T n;
    if (end - at < ptrdiff_t(sizeof(T)))
      throw runtime_error("short geometry");
    memcpy(&n, at, sizeof(T));
    at += sizeof(T);
    return n;
  }
  void check(int type) {
    if (next<uint8_t>() != 1 || next<uint32_t>() != uint32_t(type))
      throw runtime_error("expected a little-endian multipolygon");
  }
};
struct Pt {
  int x, y;
  bool operator==(const Pt &p) const { return x == p.x && y == p.y; }
};
using Ring = vector<Pt>;
using Polygon = vector<Ring>;
// The only protobuf messages written are Tile, Layer, and polygon Feature.
void var(Bytes &b, unsigned long long n) {
  while (n >= 128) {
    b.push_back(128 | (n & 127));
    n >>= 7;
  }
  b.push_back(n);
}
void num(Bytes &b, int i, unsigned long long n) {
  var(b, i * 8);
  var(b, n);
}
void field(Bytes &b, int i, const Bytes &s) {
  var(b, i * 8 + 2);
  var(b, s.size());
  b += s;
}
unsigned zz(int n) { return (unsigned(n) << 1) ^ unsigned(n >> 31); }
// Twice the signed area and unnormalised first moments in tile coordinates.
double area(const Ring &r, double &cx, double &cy) {
  double a = 0;
  const Pt o = r.front();
  Pt p = r.back();
  for (Pt q : r) {
    const auto w = double(p.x - o.x) * (q.y - o.y) - double(q.x - o.x) * (p.y - o.y);
    cx += double(p.x + q.x + o.x) * w;
    cy += double(p.y + q.y + o.y) * w;
    a += w;
    p = q;
  }
  return a;
}
// Remove consecutive collinear vertices and sub-pixel noise while preserving corners.
void simplify(Ring &r, double t) {
  bool again = true;
  while (again && r.size() > 3) {
    again = false;
    auto prev = r.back();
    size_t n = 0;
    for (size_t i = 0; i < r.size(); ++i) {
      Pt p = r[i], q = r[(i + 1) % r.size()];
      double x = p.x - prev.x, y = p.y - prev.y, u = q.x - prev.x, v = q.y - prev.y;
      double cross = x * v - y * u;
      if (n + r.size() - 1 - i >= 3 && ((cross * cross <= t * t * (u * u + v * v) && x * u + y * v >= 0 &&
                                         (u - x) * u + (v - y) * v >= 0) ||
                                        (prev == q))) {
        again = true;
        continue;
      }
      r[n++] = p;
      prev = p;
    }
    r.resize(n);
  }
}
struct Tile {
  Bytes layer;
  int count = 0;
};
// Each footprint piece has exactly one tile owner. Keep the original perimeter
// beyond the tile edge so roofs never acquire artificial walls at a seam.
struct Export {
  fs::path out;
  int z;
  int step;
  double scale;
  map<pair<int, int>, Tile> tiles;
  size_t total = 0, lost = 0;
  Export(fs::path out, int z) : out(out), z(z), step(4096), scale((1ULL << z) * step / 40075016.68557849) {}
  void shape(Reader &r, int64_t fid) {
    r.check(3);
    auto n = r.next<uint32_t>();
    double cx = 0, cy = 0, totalArea = 0;
    Polygon all;
    for (unsigned k = 0; k < n; ++k) {
      auto m = r.next<uint32_t>();
      Ring points;
      for (unsigned j = 0; j < m; ++j) {
        double x = r.next<double>(), y = r.next<double>();
        Pt p = {int(round((x + 20037508.342789244) * scale)), int(round((20037508.342789244 - y) * scale))};
        if (points.empty() || !(p == points.back()))
          points.push_back(p);
      }
      if (points.size() > 1 && points.front() == points.back())
        points.pop_back();
      if (points.size() < 3)
        continue;
      simplify(points, z >= 14 ? 1.0 : 1.35);
      double x = 0, y = 0;
      double a = area(points, x, y);
      if (!a || (k > 0 && all.empty()))
        continue;
      if ((a < 0) == (k == 0)) {
        reverse(points.begin(), points.end());
        a = -a;
        x = -x;
        y = -y;
      }
      totalArea += a;
      cx += x;
      cy += y;
      all.push_back(std::move(points));
    }
    if (totalArea <= 0) {
      ++lost;
      return;
    }
    // The renderer uses the same area-weighted centroid.
    int tx = int(floor(cx / (3 * totalArea * step))), ty = int(floor(cy / (3 * totalArea * step)));
    if (tx < 0 || tx >= (1 << z) || ty < 0 || ty >= (1 << z))
      throw runtime_error("bad centroid");
    auto &t = tiles[{tx, ty}];
    Bytes path, feature;
    // MVT MoveTo, LineTo and ClosePath commands with signed coordinate deltas.
    int lx = tx * step, ly = ty * step;
    for (auto &ring : all) {
      var(path, 9);
      for (size_t k = 0; k < ring.size(); ++k) {
        if (k == 1)
          var(path, ((ring.size() - 1) << 3) | 2);
        Pt p = ring[k];
        var(path, zz(p.x - lx));
        var(path, zz(p.y - ly));
        lx = p.x;
        ly = p.y;
      }
      var(path, 15);
    }
    num(feature, 1, fid);
    num(feature, 3, 3);
    field(feature, 4, path);
    field(t.layer, 2, feature);
    ++t.count;
    ++total;
  }
  void save() {
    ofstream index(out / ("tiles-" + to_string(z) + ".tsv"));
    size_t sum = 0;
    for (auto &[xy, t] : tiles) {
      auto [x, y] = xy;
      Bytes layer;
      num(layer, 15, 2);
      field(layer, 1, "building");
      num(layer, 5, step);
      layer += t.layer;
      Bytes body;
      field(body, 3, layer);
      fs::path path = out / "buildings" / to_string(z) / to_string(x) / (to_string(y) + ".mvt");
      fs::create_directories(path.parent_path());
      gzFile f = gzopen(path.c_str(), "wb6");
      if (!f || gzwrite(f, body.data(), body.size()) != int(body.size()) || gzclose(f) != Z_OK)
        throw runtime_error("write failed");
      index << x << "\t" << y << "\t" << t.count << "\t" << fs::file_size(path) << "\n";
      sum += fs::file_size(path);
    }
    cout << "zoom " << z << " tiles " << tiles.size() << " pieces " << total << " collapsed " << lost
         << " bytes " << sum << endl;
  }
};
#undef main
// Fill each footprint into a common 1.5m grid. Reading adjacent windows from one
// mask leaves town blocks in continuity across aerial tile boundaries.
constexpr int W = 7 * 2048, H = 5 * 2048;
static uint8_t mask[H][W];
constexpr double unit = (4096.0 * 2048) / 40075016.68557849;
struct XY {
  double x, y;
};
void shade(Reader &r) {
  r.check(3);
  vector<vector<XY>> rings;
  double low = H, high = 0;
  int nr = r.next<uint32_t>();
  for (int i = 0; i < nr; ++i) {
    int np = r.next<uint32_t>();
    vector<XY> path;
    for (int j = 0; j < np; ++j) {
      double x = (20037508.342789244 + r.next<double>()) * unit - 2043 * 2048.0;
      double y = (20037508.342789244 - r.next<double>()) * unit - 1360 * 2048.0;
      low = min(low, y);
      high = max(high, y);
      path.push_back({x, y});
    }
    if (!path.empty())
      rings.push_back(std::move(path));
  }
  vector<double> spans;
  for (int y = max(0, int(floor(low))); y <= min(H - 1, int(high)); ++y) {
    spans.clear();
    double v = y + 0.5;
    for (auto &path : rings) {
      auto p = path.back();
      for (auto q : path) {
        if ((p.y > v) != (q.y > v))
          spans.push_back(p.x + (v - p.y) * (q.x - p.x) / (q.y - p.y));
        p = q;
      }
    }
    sort(spans.begin(), spans.end());
    for (size_t j = 1; j < spans.size(); j += 2) {
      int a = max(0, int(round(spans[j - 1]))), b = min(W, int(round(spans[j])));
      if (b > a)
        memset(mask[y] + a, 255, size_t(b - a));
    }
  }
}

// Read the pinned correction once. The GeoPackage uses little-endian, 2D EPSG:3857
// multi-polygons with an XY envelope. There is no guessed datum conversion.
int main(int argc, char **argv) try {
  if (argc != 4)
    throw runtime_error("expected the GeoPackage, output folder and scratch mask");
  uint32_t one = 1;
  if (*reinterpret_cast<unsigned char *>(&one) != 1)
    throw runtime_error("This input requires a little-endian host.");
  fs::create_directories(argv[2]);
  Export detailed(argv[2], 14), district(argv[2], 13);
  sqlite3 *db;
  sqlite3_stmt *st;
  if (sqlite3_open_v2(argv[1], &db, SQLITE_OPEN_READONLY, nullptr) != SQLITE_OK)
    throw runtime_error("Cannot open input database.");
  if (sqlite3_prepare_v2(db, "SELECT fid,geom FROM \"london_buildings_1891-96_corr_v1\" ORDER BY fid", -1,
                         &st, nullptr) != SQLITE_OK)
    throw runtime_error("Unexpected GeoPackage schema.");
  int n = 0, status;
  while ((status = sqlite3_step(st)) == SQLITE_ROW) {
    auto *p = (const unsigned char *)sqlite3_column_blob(st, 1);
    auto len = sqlite3_column_bytes(st, 1);
    if (len < 40 || p[0] != 'G' || p[1] != 'P' || p[3] != 3)
      throw runtime_error("Unexpected GeoPackage header.");
    Reader r{p + 40, p + len};
    r.check(6);
    auto parts = r.next<uint32_t>();
    for (unsigned k = 0; k < parts; ++k) {
      const auto fid = sqlite3_column_int64(st, 0);
      Reader copy = r;
      detailed.shape(copy, fid);
      copy = r;
      district.shape(copy, fid);
      shade(r);
    }
    if (r.at != r.end)
      throw runtime_error("Trailing bytes in input.");
    ++n;
  }
  if (status != SQLITE_DONE || n != 1299040)
    throw runtime_error("Incomplete 1891-95 survey.");
  sqlite3_finalize(st);
  sqlite3_close(db);
  detailed.save();
  district.save();
  ofstream out(argv[3], ios::binary);
  if (!out.write((const char *)mask, sizeof(mask)))
    throw runtime_error("Cannot write occupancy mask.");
  return 0;
} catch (const exception &e) {
  cerr << e.what() << endl;
  return 1;
}
