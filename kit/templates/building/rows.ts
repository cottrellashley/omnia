import type { Offset } from '../../../contract/plane.ts';
import { areaOf, linesOf, type Plan } from './polygon.ts';

/*
 * The rows of houses on a solid that stands for all houses of a block. They lie side by side along its longest edge, round
 * the middle of what it covers across that. `kit/looks/rows.wgsl` paints them, and needs to know how many fit.
 */
export interface RowsOfHouses {
  readonly many: number;
  /** How deep each of them is, in metres. */
  readonly deep: number;
  /** Where the middle of them all lies, to the left of whoever walks along that edge, in metres from the place of the solid. */
  readonly middle: number;
}

/** A row is about as deep as this, in metres, with the yards behind its houses: under level roofs, and under sloping ones. */
const USUAL = { level: 34, sloping: 22 };

/** A block that covers more square metres than any in a town has larger buildings on it, up to so many times. */
const TOWN_BLOCK = 18_000;
const LARGEST = 2.4;

/** Lays the rows on a plan along a way of length 1. `slopes` says how much of its roofs slopes, from 0 to 1. */
export function rowsOn(plan: Plan, [east, north]: Offset, slopes: number): RowsOfHouses {
  const across = plan.outline.map(([x, y]) => y * east - x * north);
  const [low, high] = [Math.min(...across), Math.max(...across)];
  const large = Math.min(LARGEST, Math.max(1, Math.sqrt(areaOfPlan(plan) / TOWN_BLOCK)));
  const usual = (1 - slopes) * large * USUAL.level + slopes * USUAL.sloping;
  const many = Math.max(1, Math.round((high - low) / Math.min(usual, thicknessOf(plan))));
  return { many, deep: (high - low) / many, middle: (low + high) / 2 };
}

/** How much ground a plan covers, in square metres. */
export function areaOfPlan(plan: Plan): number {
  return Math.abs(linesOf(plan).reduce((sum, ring) => sum + areaOf(ring), 0));
}

/**
 * How thick a plan is, in metres: the shorter side of the box that covers as much ground and has as long an edge. So a row
 * that goes round a corner is as thick as one that is straight.
 */
export function thicknessOf(plan: Plan): number {
  const half =
    linesOf(plan).reduce((sum, ring) => {
      return ring.reduce((sum, [x, y], at) => {
        const [toX, toY] = ring[(at + 1) % ring.length] as Offset;
        return sum + Math.sqrt((toX - x) ** 2 + (toY - y) ** 2);
      }, sum);
    }, 0) / 2;
  const area = areaOfPlan(plan);
  // No plan covers more ground than a square of its edge does, but a round one.
  return half * half > 4 * area ? (2 * area) / (half + Math.sqrt(half * half - 4 * area)) : Math.sqrt(area);
}
