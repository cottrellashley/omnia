/*
 * How large the patterns are that ink and colour lays on the ground. `kit/shaders/paint.wgsl` lays them.
 *
 * A pattern is told in steps, and has about one hill on each. It goes over from one size to one twice as large, so its
 * steps are as long as this says, or up to twice as long.
 */

export interface PatternOfPaint {
  /** How long the shortest step is, as a share of the short side of the picture. */
  readonly step: number;
  /** How often it is pressed together along the wind and across it. A pattern that has no way of its own leaves this out. */
  readonly drawnOut?: readonly [along: number, across: number];
  /** Where it begins, in steps. So no two of them lie on each other. */
  readonly begins: number;
  /** How far it goes to and fro on the beat, in steps. One that stands still leaves this out. */
  readonly sways?: number;
}

/** In the order in which `Paint` of the shader holds them. */
export const PATTERNS = {
  grain: { step: 0.034, begins: 0 },
  tooth: { step: 0.0085, begins: 2.7 },
  broad: { step: 0.22, drawnOut: [0.5, 1.4], begins: 1.3, sways: 0.3 },
  fine: { step: 0.02, drawnOut: [0.35, 1.9], begins: 5.3, sways: 0.7 },
} as const satisfies Record<string, PatternOfPaint>;

/** The wind goes along every plane that this stands square to. Its length is 1. */
export const ACROSS_WIND = [-0.6177, 0.4177, 0.6663] as const;

/** A brick of pattern begins again after so many steps. */
export const COMES_AGAIN = 6;
