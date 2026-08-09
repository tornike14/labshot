const BASE = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name";

export async function fetchSdf(name: string): Promise<string | null> {
  try {
    const res = await fetch(
      `${BASE}/${encodeURIComponent(name)}/SDF?record_type=3d`
    );
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

export async function fetchMolecularWeight(
  name: string
): Promise<number | null> {
  try {
    const res = await fetch(
      `${BASE}/${encodeURIComponent(name)}/property/MolecularWeight/JSON`
    );
    if (!res.ok) return null;
    const body = await res.json();
    const value = Number(body?.PropertyTable?.Properties?.[0]?.MolecularWeight);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export const WATER_MW = 18.015;

// counts hydrate waters in names like "La(NO3)3·6H2O" or "nickel chloride hexahydrate"
const HYDRATE_DIGIT = /[·.\s*x](\d+)\s*H2O\s*$/i;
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
