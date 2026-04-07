export function getNextRetryDelayMs(attempt: number): number {
  const normalizedAttempt = Number.isInteger(attempt) && attempt > 0 ? attempt : 1;
  const delay = 1000 * 2 ** (normalizedAttempt - 1);

  return Math.min(delay, 30000);
}
