/* At most one song preview plays app-wide. Each useSongPreviewPlayer instance
   claims ownership when it starts; a new claim stops the previous owner. */

type Stopper = () => void;

let owner: symbol | null = null;
let stopCurrent: Stopper | null = null;

export function claimPreview(stop: Stopper): symbol {
  const token = Symbol('preview');
  if (owner && owner !== token && stopCurrent) {
    try {
      stopCurrent();
    } catch {
      /* previous player may already be gone */
    }
  }
  owner = token;
  stopCurrent = stop;
  return token;
}

export function releasePreview(token: symbol): void {
  if (owner !== token) return;
  owner = null;
  stopCurrent = null;
}

/** Test helper. */
export function resetPreviewCoordinatorForTests(): void {
  owner = null;
  stopCurrent = null;
}
