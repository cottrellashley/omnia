/**
 * Watches a device, so that nothing is made on it while a picture is drawn. Gives back what runs the work of one
 * picture under that watch.
 */
export function guardMaking(device: GPUDevice): (work: () => void) => void {
  let isDrawing = false;
  for (const name in device) {
    // An encoder is no thing on the chip, and each picture needs a fresh one.
    if (!name.startsWith('create') || name === 'createCommandEncoder') continue;
    const make = device[name as keyof GPUDevice] as unknown as (...given: unknown[]) => unknown;
    const guarded = (...given: unknown[]) => {
      if (!isDrawing) return make.apply(device, given);
      throw new Error(
        `${name} was called while a picture was being drawn, and making something holds the picture up. ` +
          'Make it beforehand, where the pass is built.',
      );
    };
    Object.defineProperty(device, name, { value: guarded });
  }
  return (work) => {
    isDrawing = true;
    try {
      work();
    } finally {
      isDrawing = false;
    }
  };
}
