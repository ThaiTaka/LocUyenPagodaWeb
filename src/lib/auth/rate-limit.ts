// In-memory sliding window. Enough for a single Node process (PM2 fork mode, 1 instance).
const hits = new Map<string, number[]>();
const MAX_KEYS = 10_000;

export const LIMITS = {
  login: { max: 5, windowMs: 15 * 60_000 },
  register: { max: 5, windowMs: 60 * 60_000 },
  reset: { max: 5, windowMs: 60 * 60_000 },
  form: { max: 10, windowMs: 60 * 60_000 },
  forum: { max: 20, windowMs: 60 * 60_000 },
} as const;

export type LimitName = keyof typeof LIMITS;

/** Records an attempt; false once the caller has used up the window. */
export function allow(name: LimitName, key: string, now = Date.now()): boolean {
  const { max, windowMs } = LIMITS[name];
  const id = `${name}:${key}`;
  const recent = (hits.get(id) ?? []).filter((at) => at > now - windowMs);
  if (recent.length >= max) {
    hits.set(id, recent);
    return false;
  }
  recent.push(now);
  hits.delete(id);
  hits.set(id, recent);
  // Bound memory: drop the least recently used keys.
  while (hits.size > MAX_KEYS) hits.delete(hits.keys().next().value!);
  return true;
}

/** Gives back the latest attempt, so that only failed sign-ins use up the window. */
export function refund(name: LimitName, key: string) {
  hits.get(`${name}:${key}`)?.pop();
}

export const resetLimits = () => hits.clear();
