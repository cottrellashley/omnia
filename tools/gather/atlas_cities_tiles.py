"""Read only the requested Overture PMTiles ranges. Preserve the small cache for later replay."""

import gzip
import math
from functools import lru_cache
from pathlib import Path

import mapbox_vector_tile
import requests
from pmtiles.reader import Reader
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

RELEASE = "2026-12-16.0"
TILES = "https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles"
TAGS = {
    "buildings": "60ff31903c6212ae87cb4e9c6608fc45-677",
    "transportation": "dce7e50eb7222a5eab2d95fdd6b119ad-504",
    "base": "4be82b918147be03227e17c727424e96-719",
}


def grid(lon, lat, zoom):
    """Web Mercator tile coordinates with y increasing southward."""
    scale = 2**zoom
    return (lon + 180) * scale / 360, (
        1 - math.asinh(math.tan(math.radians(lat))) / math.pi
    ) * scale / 2


class Archive:
    def __init__(self, folder, theme, offline):
        self.cache = Path(folder) / RELEASE / theme
        self.cache.mkdir(parents=True, exist_ok=True)
        self.url = f"{TILES}/{RELEASE}/{theme}.pmtiles"
        self.offline = offline
        self.tag = TAGS[theme]
        self.http = requests.Session()
        self.http.headers.update(
            {"User-Agent": "Omnia-atlas-cities/1.0 (offline vector data preparation)"}
        )
        retries = Retry(
            total=4, status_forcelist=[429, 500, 502, 503, 504], backoff_factor=1
        )
        self.http.mount("https://", HTTPAdapter(max_retries=retries))
        self.reader = Reader(lru_cache(maxsize=16)(self._read))
        self.zoom = self.reader.header()["max_zoom"]

    def _read(self, offset, size):
        path = self.cache / f"{offset}.{size}"
        if not path.exists():
            if self.offline:
                raise ValueError(f"Uncached range {path}")
            end = offset + size - 1
            headers = {"Range": f"bytes={offset}-{end}", "If-Match": f'"{self.tag}"'}
            with self.http.get(
                self.url, headers=headers, stream=True, timeout=35
            ) as response:
                response.raise_for_status()
                if (
                    response.status_code != 206
                    or response.headers.get("ETag") != f'"{self.tag}"'
                    or not response.headers["Content-Range"].startswith(
                        f"bytes {offset}-{end}/"
                    )
                ):
                    raise ValueError(f"Unexpected release or range at {self.url}")
                content = response.content
                if len(content) != size:
                    raise ValueError(f"Incomplete range from {self.url}")
                # Concurrent jobs may need the same directory. Only complete ranges are visible.
                tmp = path.with_suffix(f".{size}.{id(self)}.tmp")
                tmp.write_bytes(content)
                tmp.replace(path)
        if path.stat().st_size != size:
            raise ValueError(f"Incomplete cache at {path}")
        return path.read_bytes()

    def tile(self, x, y):
        body = self.reader.get(self.zoom, x, y)
        if body is None:
            return {}
        return mapbox_vector_tile.decode(
            gzip.decompress(body), default_options={"y_coord_down": True}
        )
