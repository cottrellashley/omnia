import { fields, finite, items, type Kind, point, words, year } from '../kind.ts';

/**
 * A moving front. Each vertex must be the same feature at consecutive observations.
 * Splits and mergers need separate lifetimes. The normal map check also checks the path between keys.
 */
const shapes: Kind = ({ of, id, evidence, data }) => {
  const row = fields(data, [
    'name',
    'detail',
    'look',
    'material',
    'state',
    'frames',
    'end',
    'plate',
    'surface',
  ]);
  const frames = items(row.frames);
  if (frames.length < 2) throw new Error('Give at least two dated outlines.');
  let previous = -Infinity;
  let count = 0;
  const keys = frames.map((frame, at) => {
    const pair = items(frame);
    if (pair.length !== 2) throw new Error('Give a year and an outline for each frame.');
    const date = year(pair[0]);
    if (date <= previous) throw new Error('Frames must be in increasing year order.');
    previous = date;
    const outline = items(pair[1]).map(point);
    if (!at) count = outline.length;
    if (count < 3 || outline.length !== count)
      throw new Error('Match at least three vertices across every frame.');
    return {
      ...(at > 0 && { date }),
      shapes: [{ outline, plate: row.plate === undefined ? 'none' : words(row.plate) }],
    };
  });
  const end = row.end === undefined ? undefined : year(row.end);
  if (end !== undefined && end <= previous) throw new Error('End the map after the last frame.');
  const start = year(items(frames[0])[0]);
  // Maps and layers share a globe-wide name space. Display names alone are not unique.
  const name = `${words(row.name)} ${id('area')
    .slice(of.indexOf(':') + 1)
    .replaceAll('/', '.')}`;
  const look = words(row.look);
  const surface =
    row.surface === undefined
      ? look === 'ice'
        ? 'ice on land'
        : look === 'sea'
          ? 'sea'
          : undefined
      : words(row.surface);
  const layer = {
    surface,
    name,
    look,
    shown: 'always',
    ...(row.material !== undefined && { material: words(row.material) }),
    ...(row.state !== undefined && { state: words(row.state) }),
    change: 'grows',
    keys,
  };
  return [
    {
      part: 'map on a globe',
      name,
      of,
      detail: finite(row.detail),
      life: { start, end },
      layers: [layer],
      evidence,
    },
  ];
};

export default shapes;
