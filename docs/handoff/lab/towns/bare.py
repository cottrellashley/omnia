"""Says which of the well-known old towns are bare ground in a year in which they stood at their height.

  python3 -I bare.py <towns.csv> <well-known.csv>

A line of well-known.csv is a town, its middle and such a year. All of it is general knowledge. A town is bare where no town of
the table reaches as far as three quarters of the way to it. The three nearest rows of the table are printed beside it.
"""
import csv, math, sys

YEARS = [-9500, -8000, -7000, -6000, -5000, -4000, -3500, -3000, -2500, -2000, -1500, -1000, -700, -400, -200, 1, 200, 400,
         600, 800, 1000, 1150, 1300, 1400, 1500, 1600, 1700, 1800, 1850, 1900, 1950, 1980, 2000, 2020]
read = lambda path: list(csv.reader(open(path, encoding='utf8')))[1:]
rows = read(sys.argv[1])


def reach(row, year):
    """How far a town reached in a year, by the rules of contract/settled.ts."""
    first, last, since, told = row[3:]
    points = list(zip(YEARS[YEARS.index(int(since)):], map(float, told.split())))
    if last:
        end = int(last)
        lived = [point for point in points if point[0] <= end] or [(int(first or end), points[0][1])]
        points = lived + [(end + 1, lived[-1][1]), (end + 2, 0)]
    if first and int(first) < points[0][0]:
        points.insert(0, (int(first), 40))
    if year < points[0][0]:
        return 0
    for (a, x), (b, y) in zip(points, points[1:]):
        if a <= year <= b:
            return x + (y - x) * (year - a) / (b - a)
    return points[-1][1]


def km(a, b, c, d):
    return 111.2 * math.hypot((a - c) * math.cos(math.radians((b + d) / 2)), b - d)


asked, bare = read(sys.argv[2]), 0
for name, longitude, latitude, year in asked:
    near = sorted((km(float(longitude), float(latitude), float(row[1]), float(row[2])), row) for row in rows)[:3]
    if any(away * 1000 <= 0.75 * reach(row, int(year)) for away, row in near):
        continue
    bare += 1
    print(f'{name} in {year}:', '; '.join(f'{row[0]} is {away:.1f} km away and reaches {reach(row, int(year)):.0f} m' for away, row in near if away < 12) or 'no town near it')
print(bare, 'of', len(asked), 'are bare')
