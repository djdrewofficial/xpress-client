/* An empty event list only means "join an event" when every lookup answered.
   If any lookup failed (offline, timeout, server error) and nothing was found,
   the list is unknown and the app offers a retry instead of the join prompt. */

export type QueryOutcome = { error: unknown } | null | undefined;

export function countFailures(results: QueryOutcome[]): number {
  return results.filter((result) => result != null && result.error != null).length;
}

export function eventListFailed(found: number, failures: number): boolean {
  return found === 0 && failures > 0;
}
