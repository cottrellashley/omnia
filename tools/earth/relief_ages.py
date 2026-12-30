"""Build Omnia's plate-local relief atlas. See relief_ages.md for sources and format."""

import re
from argparse import ArgumentParser
from hashlib import file_digest, sha256
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import h5py
import numpy as np
import pygplates as plates

AGES = range(0, 541, 5)
ROWS, COLUMNS, SAMPLES = 180, 360, 5
UNKNOWN = 255
DEM_SHA = 'ab360184d8260a815ef5ed6b8b4e0abdbf99ef5ee8aa87dfd070af323ceb42da'
MODEL_SHA = 'a58409f42bdb5f247e0dd543e8c3287f5d291d5928d0df730af8b2fa1ae7be65'


def archive(path, digest):
    with path.open('rb') as stream:
        if file_digest(stream, 'sha256').hexdigest() != digest:
            raise ValueError(f'Unexpected archive at {path}, see relief_ages.md')
    return ZipFile(path)


def dates(archive):
    files = {}
    for name in archive.namelist():
        # Ignore AppleDouble metadata for 0 and 5 Ma.
        age = re.fullmatch(r'Map.*_(\d+)Ma\.nc', Path(name).name)
        if age:
            key = int(age[1])
            if key in files:
                raise ValueError(f'Duplicate map at {key} Ma')
            files[key] = name
    if set(files) != set(AGES):
        raise ValueError('Expected one map every 5 Ma from 0 through 540')
    return files


def heights(source, name):
    with h5py.File(BytesIO(source.read(name)), 'r') as data:
        lat = data['latitude'][:]
        lon = data['longitude'][:]
        z = data['z'][:]
    if not (np.allclose(lat, np.linspace(90, -90, 1801))
            and np.allclose(lon, np.linspace(-180, 180, 3601))
            and z.shape == (1801, 3601) and np.isfinite(z).all()):
        raise ValueError(f'Unexpected grid in {name}')
    # Some very deep ocean trenches contain isolated positive spikes above
    # 7 km. Only reject them when surrounded by deep water on opposite sides.
    y, x = np.where(z > 7000)
    for dy, dx in [(5, 0), (0, 5)]:
        a = z[np.maximum(y - dy, 0), (x - dx) % 3600]
        b = z[np.minimum(y + dy, 1800), (x + dx) % 3600]
        spike = (a < -3500) & (b < -3500)
        z[y[spike], x[spike]] = (a[spike] + b[spike]) / 2
    return z


def partition(path, lat, lon):
    # Follow the climate atlas. Use spherical polygons and let the
    # smallest region win at overlaps. The IDs here index polygon records,
    # since pieces with the same rotation may have different ages.
    pieces = []
    for feature in plates.FeatureCollection(str(path)):
        if not feature.is_valid_at_time(0):
            continue
        shapes = [plates.PolygonOnSphere(g) for g in feature.get_all_geometries() if len(g) > 2]
        if shapes:
            pieces.append((sum(g.get_area() for g in shapes), shapes,
                           feature.get_reconstruction_plate_id(), feature.get_valid_time()[0]))
    pieces.sort(key=lambda p: p[0])
    features = []
    for i, (_, shapes, _, _) in enumerate(pieces, 1):
        feature = plates.Feature()
        feature.set_geometry(shapes)
        feature.set_reconstruction_plate_id(i)
        features.append(feature)
    inside = plates.PlatePartitioner(features, plates.RotationModel([]), sort_partitioning_plates=None)
    spots = (inside.partition_point(plates.PointOnSphere(y, x)) for y, x in zip(lat, lon))
    ids = np.fromiter((s.get_feature().get_reconstruction_plate_id() if s else 0 for s in spots),
                      np.int32, len(lat))
    return ids, pieces


def close_gaps(ids, shelf):
    # Only mend narrow omissions on a continental margin. If two or more
    # known neighbours agree and none disagree, extend their polygon once.
    # Transfer a rotation, never the height of the donor or a second fill.
    y, x = np.where((ids == 0) & shelf)
    neighbours = np.stack([ids[np.clip(y + dy, 0, len(ids) - 1), (x + dx) % ids.shape[1]]
                           for dy in (-1, 0, 1) for dx in (-1, 0, 1) if dy or dx])
    first = neighbours.max(axis=0)
    agree = ((neighbours == first) | (neighbours == 0)).all(axis=0)
    good = agree & (np.count_nonzero(neighbours, axis=0) >= 2)
    ids[y[good], x[good]] = first[good]
    print(f'Filled {good.sum()} of {len(y)} unassigned shelf samples')


def grid(model, now):
    # Five samples in each direction. Their centres fall on the original
    # six-minute grid, at odd row and column numbers.
    today = now[1::2, 1::2]
    shelf = today > -3500
    rows, cols = np.nonzero(shelf)
    lat, lon = 90 - (rows + 0.5) / SAMPLES, (cols + 0.5) / SAMPLES - 180
    owners, pieces = partition(model / 'PALEOMAP_PlatePolygons.gpml', lat, lon)
    ids = np.zeros(today.shape, dtype=np.int32)
    ids[shelf] = owners
    close_gaps(ids, shelf)
    owners = ids[shelf]
    lat, lon = np.radians(lat), np.radians(lon)
    weight = np.cos(lat)
    xyz = np.column_stack((weight * np.cos(lon), weight * np.sin(lon), np.sin(lat)))
    cell = (rows // SAMPLES) * COLUMNS + cols // SAMPLES
    order = owners.argsort(kind='stable')
    starts = np.bincount(owners, minlength=len(pieces) + 1).cumsum()
    groups = []
    for (_, _, plate, since), start, end in zip(pieces, starts, starts[1:]):
        if start < end and since > 0:
            take = order[start:end]
            groups.append((plate, since, xyz[take], weight[take], cell[take]))
    return groups


def sample(z, at):
    # Bilinear lookup on the geographic grid of the reconstruction.
    x = (np.degrees(np.arctan2(at[:, 1], at[:, 0])) + 180) * 10
    y = (90 - np.degrees(np.arcsin(np.clip(at[:, 2], -1, 1)))) * 10
    i, j = np.minimum(x.astype(int), 3599), np.minimum(y.astype(int), 1799)
    u, v = x - i, y - j
    return ((z[j, i] * (1 - u) + z[j, i + 1] * u) * (1 - v)
            + (z[j + 1, i] * (1 - u) + z[j + 1, i + 1] * u) * v)


def frame(age, z, groups, rotations):
    if age == 0:
        # All present-day sites are directly known, including the ocean.
        grid = np.maximum(z[1::2, 1::2], 0)
        weight = np.sin(np.pi * (np.arange(len(grid)) + 0.5) / len(grid))
        bands = grid.reshape(ROWS, SAMPLES, COLUMNS, SAMPLES).mean(axis=3, dtype=np.float64)
        weights = weight.reshape(ROWS, SAMPLES, 1)
        return encode((bands * weights).sum(axis=1) / weights.sum(axis=1))
    values, weights, cells = [], [], []
    for plate, since, xyz, weight, cell in groups:
        # Same half-interval tolerance as the sea outlines.
        if since < age - 2.5:
            continue
        turn = rotations.get_rotation(age, plate, 0.0, use_identity_for_missing_plate_ids=False)
        if turn is None:
            continue
        matrix = np.array([(turn * plates.PointOnSphere(*axis)).to_xyz() for axis in np.eye(3)])
        elevation = sample(z, xyz @ matrix)
        values.append(np.maximum(0, elevation) * weight)
        cells.append(cell)
        weights.append(weight)
    indices = np.concatenate(cells)
    total = np.bincount(indices, np.concatenate(values), minlength=ROWS * COLUMNS)
    area = np.bincount(indices, np.concatenate(weights), minlength=ROWS * COLUMNS)
    means = np.full_like(total, np.nan)
    np.divide(total, area, out=means, where=area > 0)
    return encode(means.reshape(ROWS, COLUMNS))


def encode(height):
    # Source plateaus at exactly 240 m, for example, are halfway between
    # two codes. Remove floating point integration noise before rounding up.
    code = np.clip(np.floor(np.round(height, 3) / 32 + 0.5), 0, UNKNOWN - 1)
    return np.where(np.isfinite(code), code, UNKNOWN).astype(np.uint8)


def build(work):
    with archive(work / 'dem6.zip', DEM_SHA) as maps, archive(work / 'model3.zip', MODEL_SHA) as model:
        files = dates(maps)
        with TemporaryDirectory(dir=work) as folder:
            for name in ['PALEOMAP_PlateModel.rot', 'PALEOMAP_PlatePolygons.gpml']:
                model.extract(name, folder)
            turns = plates.RotationModel(str(Path(folder) / 'PALEOMAP_PlateModel.rot'))
            today = heights(maps, files[0])
            groups = grid(Path(folder), today)
            frames = []
            for age in AGES:
                z = heights(maps, files[age]) if age else today
                data = frame(age, z, groups, turns)
                print(f'{age:3d} Ma  {np.sum(data < UNKNOWN):5d} known  '
                      f'{np.sum((data > 0) & (data < UNKNOWN)):5d} above sea level')
                frames.append(data)
    result = np.stack(frames).tobytes()
    if len(result) != 109 * ROWS * COLUMNS:
        raise ValueError('Unexpected atlas size')
    print(len(result), 'bytes, SHA-256', sha256(result).hexdigest())
    return result


if __name__ == '__main__':
    args = ArgumentParser(description=__doc__)
    args.add_argument('--work', type=Path, required=True)
    args.add_argument('--output', type=Path, required=True)
    args.add_argument('--check', action='store_true', help='Compare with the atlas without overwriting it')
    opts = args.parse_args()
    atlas = build(opts.work)
    if opts.check:
        if opts.output.read_bytes() != atlas:
            raise SystemExit(f'Atlas differs from {opts.output}')
        print('Atlas matches', opts.output)
    else:
        opts.output.write_bytes(atlas)
