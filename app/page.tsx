import Link from "next/link";
import { CheckDemo } from "@/components/landing/CheckDemo";
import { Tiers } from "@/components/landing/Tiers";

const CHECKS = [
  {
    label: "Arithmetic",
    body: "Mass in grams should equal mmol times molecular weight. Every row is recomputed and compared against what is written. Catches transcription errors in numbers.",
  },
  {
    label: "Database",
    body: "Written molecular weights are checked against PubChem, with hydrates handled properly. A 6H2O salt is looked up anhydrous and corrected by six waters. Catches wrong values used on the page itself.",
  },
  {
    label: "Second read",
    body: "A separate pass re-reads the image without trusting the first transcription and reports only the fields where the two readings disagree. Catches misread names and missed rows.",
  },
];

export default function Landing() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-4 px-4 py-3 sm:px-6">
          <span className="text-[15px] font-semibold tracking-tight">
            labshot
          </span>
          <nav className="ml-auto flex items-center gap-4 text-sm">
            <a
              href="https://github.com/tornike14/labshot"
              className="text-muted transition-colors hover:text-foreground"
            >
              Source
            </a>
            <Link
              href="/app"
              className="rounded-lg border border-border bg-card px-3 py-1.5 font-medium transition-colors hover:border-accent/50"
            >
              Try it
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6">
        <section className="py-14 sm:py-20">
          <span className="inline-block rounded border border-accent/40 bg-accent-soft px-2 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-accent">
            New · batch upload
          </span>
          <h1 className="mt-4 max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
            Handwritten lab pages, digitized and checked against themselves.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted">
            Drop a photo of a prep sheet, or a folder of them. Each reagent
            table transcribes itself, then the numbers get verified three
            independent ways. You review the cells that disagree instead of all
            forty. Finished pages stack up in a sidebar you can sort so the
            flagged ones come first.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/app"
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90"
            >
              Try the demo
            </Link>
            <a
              href="https://github.com/tornike14/labshot"
              className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium transition-colors hover:border-accent/50"
            >
              Run it in your lab
            </a>
          </div>
        </section>

        <CheckDemo />

        <section className="border-t border-border py-14">
          <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
            Three checks, three blind spots covered
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {CHECKS.map((check, i) => (
              <div
                key={check.label}
                className="rounded-xl border border-border bg-card p-5"
              >
                <span className="font-mono text-xs tabular-nums text-accent">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-2 text-sm font-medium">{check.label}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                  {check.body}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-5 max-w-2xl text-[13px] leading-relaxed text-muted">
            Nothing is corrected automatically. The extraction transcribes
            exactly what is written, even when it is wrong, which is what makes
            the checks worth anything. Flagged cells point back at the photo and
            a human decides.
          </p>
        </section>

        <Tiers />

        <section className="border-t border-border py-14">
          <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
            Run it yourself
          </h2>
          <p className="mt-4 max-w-2xl text-[13px] leading-relaxed text-muted">
            Clone it, add a key, and it runs on your machine. Point
            EXTRACTION_BASE_URL at a local vision model instead and no page ever
            leaves your network.
          </p>
          <pre className="mt-4 overflow-x-auto rounded-xl border border-border bg-card p-5 font-mono text-xs leading-relaxed">
            {`git clone https://github.com/tornike14/labshot
cd labshot
npm install
cp .env.example .env.local   # add your ANTHROPIC_API_KEY
npm run dev`}
          </pre>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-4 text-xs text-muted sm:px-6">
          <span>MIT licensed. Use it, fork it, run it inside your lab.</span>
          <a
            href="https://github.com/tornike14/labshot"
            className="ml-auto transition-colors hover:text-foreground"
          >
            github.com/tornike14/labshot
          </a>
        </div>
      </footer>
    </div>
  );
}
