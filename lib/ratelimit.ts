const WINDOW_MS = 60 * 60 * 1000;
const LIMIT = 5;

const hits = new Map<string, number[]>();

export function allowRequest(ip: string): boolean {
  if (process.env.NODE_ENV === "development") return true;
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}
