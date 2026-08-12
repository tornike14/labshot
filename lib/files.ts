// The extraction API accepts JPEG, PNG, GIF and WebP, and nothing else. GIF is
// left out on purpose: a notebook page is never one, and only its first frame
// would be read anyway. Anything outside this list has to be caught here,
// because the API answers an unsupported format with an empty stream, which
// reaches the queue looking exactly like a page that was not a lab page.
export const ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ACCEPT_ATTR = ACCEPTED_TYPES.join(",");

export function isAcceptedType(type: string): boolean {
  return (ACCEPTED_TYPES as readonly string[]).includes(type);
}

// The budget is on the encoded data URL, not on the file, because that is what
// actually travels. A serverless request body over 4.5MB is rejected by the
// host with its own 413 before the route ever runs, and base64 inflates bytes
// by 4/3, so budgeting on file size lets a photo through the client that the
// platform then refuses. Localhost has no such limit, which is exactly why
// that failure only ever appears in production. This number leaves room for
// the JSON wrapper and for the ceiling to be a little under the documented one.
export const MAX_DATA_URL_CHARS = 4 * 1024 * 1024;

// base64 is 4 characters per 3 bytes, plus the "data:image/jpeg;base64," head.
// Exported so a test can hold it against the platform's own body limit, which
// is the disagreement that produced the production-only 413.
export function encodedLength(bytes: number): number {
  return Math.ceil(bytes / 3) * 4 + 64;
}

// The largest file worth handing to the browser's decoder. Far above the
// request budget, since everything past it gets resized down to fit.
export const MAX_INPUT_BYTES = 30 * 1024 * 1024;
const MAX_INPUT_MB = Math.round(MAX_INPUT_BYTES / (1024 * 1024));

// Every path that turns a file away says the limit, because "could not read
// this file" leaves the person with nothing to act on. No byte figure for the
// upload itself: resizing means size is no longer the thing that stops you.
export const LIMITS_HINT = `JPEG, PNG or WebP, up to ${MAX_INPUT_MB}MB. Large photos are resized before they are sent.`;

// The API downscales beyond this anyway, so there is nothing to gain by
// sending more pixels than it will look at.
const MAX_EDGE = 2576;

// Handwriting is the thing being read, so quality starts high and only steps
// down if the encode does not fit under the cap.
const QUALITY_STEPS = [0.9, 0.8, 0.7];

// How many pages one run may submit. The demo caps this because every page is
// a call on a shared key and the hourly throttle would otherwise make a large
// batch look broken. Self-hosters set NEXT_PUBLIC_BATCH_LIMIT=0 for no cap.
export const BATCH_LIMIT = readLimit();

function readLimit(): number {
  const raw = process.env.NEXT_PUBLIC_BATCH_LIMIT;
  if (raw == null || raw === "") return 3;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 3;
}

// a folder drop can hold anything, so the scan stops rather than walking a
// home directory someone dropped by accident
const MAX_SCANNED = 200;

export type FileProblem = "type" | "size";

export function fileProblem(file: File): FileProblem | null {
  if (!isAcceptedType(file.type)) return "type";
  if (file.size > MAX_INPUT_BYTES) return "size";
  return null;
}

export function problemText(problem: FileProblem): string {
  return problem === "type"
    ? "JPEG, PNG or WebP only"
    : `Over ${MAX_INPUT_MB}MB`;
}

// true for files that will be resized before they are sent, so the drop zone
// can say so rather than letting it look like nothing happened. longEdge comes
// from the preview image the drop zone has already decoded, so knowing it
// costs nothing; without it only the size reason can be predicted.
export function willResize(file: File, longEdge?: number): boolean {
  if (fileProblem(file) != null) return false;
  if (encodedLength(file.size) > MAX_DATA_URL_CHARS) return true;
  return longEdge != null && longEdge > MAX_EDGE;
}

export function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

// A page is resized for either of two reasons: it encodes past the request
// budget, or it carries more pixels than the API will look at. The second one
// is pure upload cost. Anthropic downscales beyond MAX_EDGE before reading,
// so sending a 4000px photo spends the reader's bandwidth on detail that is
// discarded at the other end, and on a brought key that upload leaves their
// own connection rather than a datacenter.
//
// Anything already within both limits is sent untouched: re-encoding a good
// photo only costs legibility, and handwriting is the one thing on the page
// that has to survive.
export async function prepareImage(file: File): Promise<string> {
  const withinBudget = encodedLength(file.size) <= MAX_DATA_URL_CHARS;
  const decoded = await decodeImage(file);

  try {
    const longEdge = Math.max(decoded.width, decoded.height);
    if (withinBudget && longEdge <= MAX_EDGE) {
      return await readAsDataUrl(file);
    }

    const scale = Math.min(MAX_EDGE / longEdge, 1);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(decoded.width * scale));
    canvas.height = Math.max(1, Math.round(decoded.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error(`Could not resize ${file.name}.`);
    ctx.drawImage(decoded.source, 0, 0, canvas.width, canvas.height);

    for (const quality of QUALITY_STEPS) {
      const url = canvas.toDataURL("image/jpeg", quality);
      // the exact length the route checks, so the two cannot disagree
      if (url.length <= MAX_DATA_URL_CHARS) return url;
    }
    throw new Error(`${file.name} is still too large after resizing.`);
  } finally {
    decoded.release();
  }
}

interface Decoded {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

// createImageBitmap applies the EXIF rotation a phone writes instead of turning
// the pixels, which an <img> does not do everywhere. It is tried first for that
// reason, with the element as the fallback where the options bag is unsupported.
async function decodeImage(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        release: () => bitmap.close(),
      };
    } catch {
      // fall through to the element path
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Could not read ${file.name}.`));
      el.src = url;
    });
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

// A dropped folder arrives as a directory entry rather than as its contents,
// so it has to be walked. Files dropped directly are returned as they are, and
// keep any problem they have so the user gets told why they were skipped.
// Folder contents keep anything that calls itself an image, so a folder of
// phone photos still reports the unsupported format rather than looking empty,
// while every .DS_Store alongside them is dropped quietly.
export async function filesFromDrop(
  transfer: DataTransfer
): Promise<{ files: File[]; fromFolder: boolean }> {
  // both items and files stop being readable once the drop handler returns, so
  // everything up to the first await has to happen now, not after the walk
  const entries = Array.from(transfer.items)
    .filter((item) => item.kind === "file")
    .map((item) => item.webkitGetAsEntry?.() ?? null);
  const direct = Array.from(transfer.files);

  if (!entries.some((entry) => entry?.isDirectory)) {
    return { files: direct, fromFolder: false };
  }

  const found: File[] = [];
  for (const entry of entries) {
    if (entry) await collect(entry, found);
  }
  return {
    files: found.filter((file) => file.type.startsWith("image/")),
    fromFolder: true,
  };
}

export function looksLikeImage(file: File): boolean {
  return file.type.startsWith("image/");
}

async function collect(entry: FileSystemEntry, found: File[]): Promise<void> {
  if (found.length >= MAX_SCANNED) return;
  if (entry.name.startsWith(".")) return;

  if (entry.isFile) {
    const file = await new Promise<File | null>((resolve) =>
      (entry as FileSystemFileEntry).file(resolve, () => resolve(null))
    );
    if (file) found.push(file);
    return;
  }

  if (!entry.isDirectory) return;
  const reader = (entry as FileSystemDirectoryEntry).createReader();
  // readEntries hands back at most 100 at a time and signals the end with an
  // empty batch, so it has to be called until it runs dry
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve) =>
      reader.readEntries(resolve, () => resolve([]))
    );
    if (batch.length === 0) return;
    for (const child of batch) {
      if (found.length >= MAX_SCANNED) return;
      await collect(child, found);
    }
  }
}
