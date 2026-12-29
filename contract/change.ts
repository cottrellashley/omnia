/**
 * What happens to the outlines of a layer between two of its keys, beside what their plates do.
 *
 * In a layer that `moves`, plates carry them and nothing else changes. In one that `grows`, each point goes to its place in
 * the next key, the shortest way and at one speed. In one that `jumps`, they keep still on the ground until the next key.
 *
 * In one that `blends`, those of a key go over into those of the next, however many each of the two has. An edge draws near
 * to the one that is close to it there. What has no edge near it comes or goes halfway.
 */
export type Change = 'moves' | 'grows' | 'jumps' | 'blends';

/** Whether each key of a layer goes over into the next one bit by bit. Otherwise it holds until then. */
export function goesOver({ change }: { readonly change: Change }): boolean {
  return change === 'grows' || change === 'blends';
}
