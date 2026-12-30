/** Live Photo Booth planner moment, if this event has one. */
export function findPhotoboothSection<T extends { module: string | null }>(sections: T[]): T | null {
  return sections.find((s) => s.module === 'photobooth') ?? null;
}
