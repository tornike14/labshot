import { presentReagents, presentSteps, type PartialPage } from "./types";
import { verifyReagents } from "./verify";

export interface SavedSession {
  id: string;
  createdAt: number;
  title: string;
  sampleId?: string;
  date?: string;
  reagentCount: number;
  stepCount: number;
  flagCount: number;
  data: PartialPage;
  thumbnail?: string;
}

const STORAGE_KEY = "labshot.sessions";
const MAX_SESSIONS = 20;

// The archived copy is what a saved page is reviewed against, so it has to
// stay readable rather than just recognisable. At this edge a page costs
// roughly 120KB, so a full history of 20 sits near 2.5MB and leaves room
// under the usual 5MB localStorage budget. persist() still drops the oldest
// if a browser disagrees.
const ARCHIVE_EDGE = 1400;
const ARCHIVE_QUALITY = 0.72;

export function loadSessions(): SavedSession[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedSession[]) : [];
  } catch {
    return [];
  }
}

// drops oldest sessions until the payload fits the localStorage quota
function persist(sessions: SavedSession[]): SavedSession[] {
  let list = sessions.slice(0, MAX_SESSIONS);
  while (list.length > 0) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      return list;
    } catch {
      list = list.slice(0, -1);
    }
  }
  return list;
}

// Pages from one experiment often carry the same heading, so a batch of them
// would fill the sidebar with identical rows and stop being reviewable. Done
// at save time rather than in buildSession because saves run concurrently and
// this way each one sees what the previous one actually wrote.
export function disambiguateTitle(title: string, taken: string[]): string {
  if (!taken.includes(title)) return title;
  let n = 2;
  while (taken.includes(`${title} p${n}`)) n += 1;
  return `${title} p${n}`;
}

export function saveSession(session: SavedSession): SavedSession[] {
  const rest = loadSessions().filter((s) => s.id !== session.id);
  const titled = {
    ...session,
    title: disambiguateTitle(
      session.title,
      rest.map((s) => s.title)
    ),
  };
  return persist([titled, ...rest]);
}

export function deleteSession(id: string): SavedSession[] {
  return persist(loadSessions().filter((s) => s.id !== id));
}

export async function buildSession(
  id: string,
  data: PartialPage,
  photo: string
): Promise<SavedSession> {
  const reagents = presentReagents(data.reagents);
  return {
    id,
    createdAt: Date.now(),
    title:
      data.page?.title ||
      data.page?.sample_id ||
      data.page?.aim?.slice(0, 40) ||
      "Untitled page",
    sampleId: data.page?.sample_id,
    date: data.page?.date,
    reagentCount: reagents.length,
    stepCount: presentSteps(data.procedure).length,
    flagCount: verifyReagents(reagents).issues,
    data,
    thumbnail: await makeThumbnail(photo),
  };
}

function makeThumbnail(dataUrl: string): Promise<string | undefined> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(ARCHIVE_EDGE / Math.max(img.width, img.height), 1);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(undefined);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", ARCHIVE_QUALITY));
    };
    img.onerror = () => resolve(undefined);
    img.src = dataUrl;
  });
}
