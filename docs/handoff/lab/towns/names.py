"""Puts the other names of the towns into the table.

  python3 -I names.py <towns.csv> <other-names.csv> <into.csv>

Each line of other-names.csv gives a town by the first name that it has in the table, the place where it stands there, and
its other names: how it is called in English, what it was called before, and under which name it is known from old times. A
name that was in use for some years only has them behind it, as "Edo (1457 to 1868)". The years of 1 BC and before are
counted as 0 and less, so 200 BC is -199.

The first name of a town stays, because the other lists beside this one go by it. Whatever other names the table had are
dropped first, so the script can run again after a new line. It has to run after true_places.py, which leaves them out.

At the end it says the hash that content/cosmos/known-ground.yaml has to give for the table.
"""
import csv, hashlib, math, sys

table, names, into = sys.argv[1:]
read = lambda path: list(csv.reader(open(path, encoding='utf8')))
head, *rows = read(table)
rows = [[row[0].split(';')[0], *row[1:]] for row in rows]
for name, longitude, latitude, others in read(names)[1:]:
    def far(row):
        east = (float(row[1]) - float(longitude)) * math.cos(math.radians(float(latitude)))
        return 111.2 * math.hypot(east, float(row[2]) - float(latitude))
    alike = [row for row in rows if row[0] == name and far(row) < 10]
    if alike:
        row = min(alike, key=far)
        row[0] = f'{row[0]}; {others}'
    else:
        print('no row for', name, longitude, latitude)
text = '\n'.join(','.join(row) for row in [head, *rows]) + '\n'
with open(into, 'w', encoding='utf8') as file:
    file.write(text)
print('table hash:', hashlib.sha256(text.encode()).hexdigest()[:32])
