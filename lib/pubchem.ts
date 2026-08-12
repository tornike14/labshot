const BASE = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name";

// PubChem asks for no more than five requests a second, and a page with
// several reagents fans out well past that, so every call waits its turn
const GAP_MS = 250;
const TIMEOUT_MS = 8000;
let queue: Promise<unknown> = Promise.resolve();

function queued<T>(run: () => Promise<T>): Promise<T> {
  const result = queue.then(run, run);
  queue = result.then(
    () => new Promise((r) => setTimeout(r, GAP_MS)),
    () => new Promise((r) => setTimeout(r, GAP_MS))
  );
  return result;
}

// a queued request that hangs would hold up every later one, so each gets a deadline
function get(path: string): Promise<Response> {
  return fetch(`${BASE}/${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
}

export function fetchSdf(name: string): Promise<string | null> {
  return queued(async () => {
    try {
      const res = await get(`${encodeURIComponent(name)}/SDF?record_type=3d`);
      return res.ok ? await res.text() : null;
    } catch {
      return null;
    }
  });
}

export function fetchMolecularWeight(name: string): Promise<number | null> {
  return queued(async () => {
    try {
      const res = await get(
        `${encodeURIComponent(name)}/property/MolecularWeight/JSON`
      );
      if (!res.ok) return null;
      const body = await res.json();
      const value = Number(
        body?.PropertyTable?.Properties?.[0]?.MolecularWeight
      );
      return Number.isFinite(value) && value > 0 ? value : null;
    } catch {
      return null;
    }
  });
}

export const WATER_MW = 18.015;

// Counts hydrate waters in names like "La(NO3)3·6H2O" or "nickel chloride
// hexahydrate". The separator may be spaced out, since that is as ordinary a
// way to write it as the closed-up form, and stripHydrate has to take the
// whole suffix off: a leftover separator resolves to nothing at PubChem and
// the row loses its MW check without saying so. Whitespace alone counts as a
// separator, but only one punctuation character may appear, so a name that
// happens to end in one of them keeps it.
const HYDRATE_DIGIT = /(?:\s*[·.*x]\s*|\s+)(\d+)\s*H2O\s*$/i;
const HYDRATE_WORD =
  /(mono|di|tri|tetra|penta|hexa|hepta|octa|nona|deca)hydrate\s*$/i;
const WORD_COUNTS: Record<string, number> = {
  mono: 1,
  di: 2,
  tri: 3,
  tetra: 4,
  penta: 5,
  hexa: 6,
  hepta: 7,
  octa: 8,
  nona: 9,
  deca: 10,
};

export function hydrateWaterCount(name: string): number {
  const digits = name.match(HYDRATE_DIGIT);
  if (digits) return Number(digits[1]);
  const words = name.match(HYDRATE_WORD);
  if (words) return WORD_COUNTS[words[1].toLowerCase()] ?? 0;
  return 0;
}

// "sodium acetate·3H2O" becomes "sodium acetate", so the anhydrous compound
// can be looked up even when the model does not supply a stripped name
export function stripHydrate(name: string): string {
  return name.replace(HYDRATE_DIGIT, "").replace(HYDRATE_WORD, "").trim();
}
