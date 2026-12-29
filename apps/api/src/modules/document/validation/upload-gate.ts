/** Per-process limit. Acquire before allocating or reading request bodies. */
export function createUploadGate(limit: number) {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError("Invalid upload limit");
  let active = 0;
  return {
    tryAcquire(): (() => void) | null {
      if (active >= limit) return null;
      active++;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        active--;
      };
    },
  };
}

export const uploadGate = createUploadGate(2);
