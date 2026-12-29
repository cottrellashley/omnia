type References = readonly [name: string, url: string][];

/** The date and the extent describe the evidence. The point is a representative label position. */
export interface Episode {
  readonly id: string;
  readonly story: string;
  readonly title: string;
  readonly place: string;
  readonly date: string;
  readonly lat: number;
  readonly lon: number;
  readonly extent: string;
  readonly text: string;
  readonly sources: References;
}

/** An independent subject can link to any others and may have no geography whatsoever. */
export interface Story {
  readonly id: string;
  readonly kind: 'Journey' | 'Battle' | 'Idea';
  readonly title: string;
  readonly lead: string;
  readonly question: string;
  readonly text: string;
  readonly sources: References;
  readonly related: readonly string[];
}
