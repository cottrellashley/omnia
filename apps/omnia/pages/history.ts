import { dated, events, sequence, subjects } from '../history/chronicle.ts';
import { articleFor, citations, pageKey, personal, startOf, storyPlaces } from '../history/collections.ts';
import { download } from '../history/download.ts';
import { collection } from '../history/records.ts';
import type { Episode } from '../history/types.ts';
import { alliance } from './alliance.ts';
import type { Reading } from './book.ts';
import { entryFor } from './library.ts';
import type { Subject } from './subject.ts';
import './history.css';

function part<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, style?: string) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (style) node.className = style;
  return node;
}

function references(article: HTMLElement, sources: Episode['sources']) {
  const list = part('div', '', 'account-sources');
  for (const [name, url] of sources) {
    const a = part('a', `${name} ↗`);
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    list.append(a);
  }
  article.append(list);
}

/** A line through the evidence is chronological. It says nothing about the path taken between places. */
export function historyArticle(
  reading: Reading,
  open: (subject: Subject) => void,
  travel: (id: string) => void,
) {
  const { id } = reading.subject;
  const note = articleFor(id);
  if (note) {
    const { module, feature } = note;
    const article = part('article', '', 'account');
    const title = part('h1', feature.title);
    title.id = 'page-title';
    const field = module === personal ? 'Local file' : 'History';
    const dates = feature.kind === 'track' ? feature.stops.map((s) => s.date) : [feature.from];
    const scene = part('section', '', 'account-scene');
    const until = feature.until ? ` · Ends before ${feature.until}` : '';
    scene.append(
      part('div', `${feature.group ?? module.title} · ${startOf(feature)}${until}`, 'page-field'),
      part('p', feature.text),
    );
    if (feature.kind === 'track')
      scene.append(part('small', `Estimated between ${dates.length} dated stops through ${dates.at(-1)}.`));
    if (reading.release === 'cosmos') {
      const go = part('button', 'Visit in Omnia  ↗', 'account-visit');
      go.type = 'button';
      go.dataset.visit = id;
      go.onclick = () => travel(id);
      scene.append(go);
    }
    if (feature.source) scene.append(part('small', feature.source));
    const links = citations.get(module);
    if (links) references(scene, links);
    article.append(
      part('div', `${field} · ${module.title}`, 'page-field'),
      title,
      part('p', module.description),
      scene,
    );
    for (const other of module.features.toSorted((a, b) =>
      String(startOf(a)).localeCompare(String(startOf(b))),
    )) {
      if (other === feature) continue;
      const link = part('button', `${startOf(other)}  ·  ${other.title}`, 'page-link');
      link.type = 'button';
      link.onclick = () => {
        const subject = entryFor(pageKey(module, other));
        if (subject) open(subject);
      };
      article.append(link);
    }
    return article;
  }
  const specific = events.get(id);
  const story = subjects.get(specific?.story ?? id);
  if (!story) return;
  const article = part('article', '', 'account');
  const title = part('h1', story.title);
  title.id = 'page-title';
  article.append(
    part('div', story.kind === 'Idea' ? 'Political thought' : `History  ·  ${story.kind}`, 'page-field'),
    title,
    part('p', story.lead),
  );
  const steps = sequence.filter((e) => e.story === story.id);
  const current = specific ?? steps[0];
  if (current) {
    const scene = part('section', '', 'account-scene');
    scene.setAttribute('aria-label', story.kind === 'Battle' ? 'Stages of the battle' : 'Documented stops');
    const line = part('div', '', 'account-stops');
    for (const step of steps) {
      const b = part('button', '');
      b.type = 'button';
      b.dataset.stop = step.id;
      b.append(part('i', ''), part('span', step.place), part('small', dated(step)));
      if (step === current) b.setAttribute('aria-current', 'step');
      b.onclick = () => {
        const subject = entryFor(step.id);
        if (subject && step !== current) open(subject);
      };
      line.append(b);
    }
    const name = part('h2', current.title);
    scene.append(line, name, part('p', current.text));
    if (reading.release === 'cosmos') {
      const go = part('button', `Visit ${current.place}  ↗`, 'account-visit');
      go.type = 'button';
      go.dataset.visit = current.id;
      go.title = `Go to ${current.place} on ${dated(current)} in Omnia`;
      go.onclick = () => travel(current.id);
      scene.append(go);
    }
    scene.append(part('small', current.extent));
    references(scene, current.sources);
    const after = sequence[sequence.indexOf(current) + 1];
    const linked = entryFor(after?.id ?? collection.further);
    if (linked) {
      const another = part('button', '', 'account-next');
      another.type = 'button';
      another.append(part('span', 'Read next'), part('b', `${after?.title ?? linked.name} →`));
      another.onclick = () => open(linked);
      scene.append(another);
    }
    article.append(scene);
  }
  if (story.id === 'alliances') {
    article.append(
      alliance(reading.figureValue, (value) => {
        reading.figureValue = value;
      }),
    );
  }
  article.append(part('h2', story.question), part('p', story.text));
  references(article, story.sources);
  if (steps.length) {
    const save = part('button', 'Download these places as an Omnia file', 'page-link');
    save.type = 'button';
    save.dataset.download = story.id;
    save.onclick = () => {
      const module = storyPlaces(story.id);
      if (module) download(module);
    };
    article.append(save);
  }
  article.append(part('div', 'Follow the connection', 'page-field'));
  for (const id of story.related) {
    const subject = entryFor(id);
    if (!subject) continue;
    const button = part('button', subject.name, 'page-link');
    button.type = 'button';
    button.onclick = () => open(subject);
    article.append(button);
  }
  return article;
}
