import { fields, finite, items, type Kind, point, words, year } from '../kind.ts';

/** A dated interval or a single moment at a place, entered on the same time line as authored happenings. */
const events: Kind = ({ of, id, evidence, data }) => {
  const seen = new Set<string>();
  return items(data).map((entry) => {
    const row = fields(entry, [
      'key',
      'name',
      'language',
      'start',
      'end',
      'ground',
      'rank',
      'plate',
      'width',
    ]);
    const happening = id(words(row.key));
    if (seen.has(happening)) throw new Error(`Duplicate event "${happening}".`);
    seen.add(happening);
    const start = year(row.start);
    const when = row.end === undefined ? { moment: start } : { life: { start, end: year(row.end) } };
    if (when.life && when.life.end <= start) throw new Error('An event must end after it starts.');
    return {
      happening,
      names: [{ name: words(row.name), language: row.language === undefined ? 'en' : words(row.language) }],
      ...when,
      where: {
        thing: of,
        ...(row.width !== undefined && { width: finite(row.width) }),
        ground: point(row.ground),
        plate: row.plate === undefined ? 'none' : words(row.plate),
      },
      rank: finite(row.rank),
      evidence,
    };
  });
};

export default events;
