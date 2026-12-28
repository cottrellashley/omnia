/** The visual parts of one stay, reconstructed once on arrival. Never a second on-disk format. */
export interface BuildingForm {
  readonly row: number;
  readonly height: number;
  readonly floor: number;
  readonly bay: number;
  readonly seed: number;
  readonly walls: string;
  readonly roofing: string;
  readonly wallColour: readonly [number, number, number];
  readonly roofColour: readonly [number, number, number];
  /** Local east, north and height in metres. Each face is one triangle or a convex quad. */
  readonly faces: readonly BuildingFace[];
}

export interface BuildingFace {
  readonly sort: 'wall' | 'bare wall' | 'deck' | 'rim' | 'slope' | 'unit' | 'tank';
  readonly corners: readonly (readonly [number, number, number])[];
}
