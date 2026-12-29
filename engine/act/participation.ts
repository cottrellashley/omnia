import type { Catalogue, Precision, Process } from '../../contract/processes.ts';
import { compareDates, type ExactDate } from '../../contract/time/dates.ts';
import { lastReached } from '../../contract/time/notches.ts';
import type { View } from '../../contract/view.ts';
import { type Detail, depiction } from './depiction.ts';
import { compileProcess, factAt, type ProcessPage, passage } from './processes.ts';

/** What an author asks about, even when none of its pages have arrived yet. */
export interface Participation extends Pick<Process, 'release' | 'field' | 'revision' | 'domain'> {
  readonly precision: Precision;
  readonly essential?: boolean;
}

type Header = Pick<Process, 'release' | 'field' | 'revision' | 'domain' | 'coverage'>;
interface Series {
  request: Participation;
  readonly pages: ProcessPage[];
}

function key({ field: { property, frame, footprint, unit }, domain }: Participation | Header) {
  return JSON.stringify([property, frame, footprint, unit, domain]);
}

function reached(pages: readonly ProcessPage[], date: ExactDate) {
  return lastReached(pages, (p) => compareDates(p.source.coverage.from, date) <= 0);
}

/** One subject can take part in several processes. Each has its own evidence,
 * revision and domain. Delivery pages of one series partition time. Overlapping
 * claims belong together on each page they touch so factAt can resolve them. */
export function compileParticipation(
  catalogue: Catalogue,
  declarations: readonly Participation[],
  resident: readonly Process[] = [],
) {
  const subjects = new Map<string, Map<string, Series>>();
  const forSubject = (release: string, subject: string) => JSON.stringify([release, subject]);

  function declare(request: Participation, revising: boolean) {
    const { release, field, revision, domain } = request;
    if (
      !Object.hasOwn(catalogue, field.property) ||
      ![
        release,
        field.subject,
        field.frame,
        field.footprint,
        field.unit,
        field.property,
        domain,
        revision,
      ].every((s) => s.trim())
    )
      throw new Error('Name the subject, process, domain and revision.');
    const subject = forSubject(release, field.subject);
    const fields = subjects.get(subject) ?? new Map<string, Series>();
    const id = key(request);
    const old = fields.get(id);
    if (old && !revising) throw new Error('Declare each process on a field and domain once.');
    if (!old && revising) throw new Error('Revise a declared field.');
    const pages = old?.request.revision === revision ? old.pages : [];
    fields.set(id, { request, pages });
    subjects.set(subject, fields);
  }

  function forPage(header: Header) {
    const fields = subjects.get(forSubject(header.release, header.field.subject));
    const series = fields?.get(key(header));
    return series?.request.revision === header.revision ? series.pages : undefined;
  }

  function put(input: Process) {
    const pages = forPage(input);
    if (!pages) return false;
    const page = compileProcess(catalogue, input);
    const { from, to } = page.source.coverage;
    const at = reached(pages, from) + 1;
    const previous = pages[at - 1],
      next = pages[at];
    if (
      (previous && compareDates(previous.source.coverage.to, from) > 0) ||
      (next && compareDates(next.source.coverage.from, to) < 0)
    )
      throw new Error('Delivery pages of one process must not overlap.');
    pages.splice(at, 0, page);
    return true;
  }

  function drop(header: Header) {
    const pages = forPage(header);
    if (!pages) return false;
    const { from, to } = header.coverage;
    const at = reached(pages, from);
    const range = pages[at]?.source.coverage;
    if (!range || compareDates(range.from, from) !== 0 || compareDates(range.to, to) !== 0) return false;
    pages.splice(at, 1);
    return true;
  }

  /** A seek opens at most one page per participating field. Playback also visits
   * intervening pages of that field, in either direction. */
  function sample(
    { release, width, date }: Pick<View, 'release' | 'width' | 'date'>,
    subject: string,
    tier: 0 | 1 | 2,
    options: Detail = {},
  ) {
    if (!Number.isFinite(width) || width <= 0 || ![0, 1, 2].includes(tier))
      throw new RangeError('Give a positive width and a depiction tier from 0 to 2.');
    const fields = subjects.get(forSubject(release, subject));
    if (!fields) return [];
    return Array.from(fields.values(), ({ request, pages }) => {
      const { field, domain, revision, precision } = request;
      const at = reached(pages, date);
      const page = pages[at];
      const fact = factAt(request, page, date, precision);
      const answer = { field, domain, revision, fact };
      if (!page || fact.state === 'pending')
        return { ...answer, draw: undefined, crossed: [], complete: false };
      const detail = request.essential ? { ...options, essential: true } : options;
      const draw = depiction(page, fact, width, tier, date, detail);
      const { from } = options;
      if (!from) return { ...answer, draw, crossed: [], complete: true };
      const start = reached(pages, from);
      const through = start < at ? pages.slice(Math.max(start, 0), at) : pages.slice(at + 1, start + 1);
      return { ...answer, draw, ...passage(page, through, from, date) };
    });
  }

  for (const request of declarations) declare(request, false);
  for (const input of resident) put(input);
  return { put, drop, revise: (request: Participation) => declare(request, true), sample };
}
