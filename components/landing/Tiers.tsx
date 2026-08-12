import Link from "next/link";

interface Point {
  text: string;
  badge?: string;
}

interface Tier {
  name: string;
  badge?: string;
  summary: string;
  points: Point[];
  caveat: string;
  action: { label: string; href: string; primary: boolean };
}

const TIERS: Tier[] = [
  {
    name: "Demo",
    summary: "Try it in a browser, no setup.",
    points: [
      { text: "Up to 3 pages at a time, or a folder", badge: "New" },
      { text: "All three verification passes" },
      { text: "JSON and CSV export" },
      { text: "History kept in your browser only" },
      { text: "A few runs per hour, or bring your own key for none", badge: "New" },
    ],
    caveat:
      "Extraction runs through Anthropic's API, so keep sensitive pages off it.",
    action: { label: "Open the demo", href: "/app", primary: true },
  },
  {
    name: "Self-hosted",
    // it runs today, but the distribution around it is unfinished, so the
    // badge sets the expectation instead of the page overselling it
    badge: "In dev",
    summary: "Your machine, your key, your data.",
    points: [
      { text: "Batch size is yours to set", badge: "New" },
      { text: "No shared key and no shared rate limit" },
      { text: "Local vision model option, nothing leaves your network" },
      { text: "All three verification passes" },
      { text: "JSON and CSV export" },
      { text: "MIT licensed, fork and modify freely" },
    ],
    caveat:
      "Node and a terminal for now. A one click deploy and a Dockerfile are still to come.",
    action: {
      label: "Setup instructions",
      href: "https://github.com/tornike14/labshot#quickstart",
      primary: false,
    },
  },
];

function Badge({ label }: { label: string }) {
  const isNew = label === "New";
  return (
    <span
      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] ${
        isNew
          ? "border-accent/40 bg-accent-soft text-accent"
          : "border-border bg-background text-muted"
      }`}
    >
      {label}
    </span>
  );
}

export function Tiers() {
  return (
    <section className="border-t border-border py-14">
      <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
        Two ways to run it
      </h2>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {TIERS.map((tier) => (
          <div
            key={tier.name}
            className="flex flex-col rounded-xl border border-border bg-card p-6"
          >
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold tracking-tight">
                {tier.name}
              </h3>
              {tier.badge && <Badge label={tier.badge} />}
            </div>
            <p className="mt-0.5 text-sm text-muted">{tier.summary}</p>

            <ul className="mt-4 flex-1 space-y-2">
              {tier.points.map((point) => (
                <li key={point.text} className="flex gap-2.5 text-[13px]">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    {point.text}
                    {point.badge && <Badge label={point.badge} />}
                  </span>
                </li>
              ))}
            </ul>

            <p className="mt-4 border-t border-border pt-3 text-xs leading-relaxed text-muted">
              {tier.caveat}
            </p>

            {tier.action.primary ? (
              <Link
                href={tier.action.href}
                className="mt-4 rounded-lg bg-accent px-4 py-2 text-center text-sm font-medium text-white transition-opacity hover:opacity-90"
              >
                {tier.action.label}
              </Link>
            ) : (
              <a
                href={tier.action.href}
                className="mt-4 rounded-lg border border-border px-4 py-2 text-center text-sm font-medium transition-colors hover:border-accent/50"
              >
                {tier.action.label}
              </a>
            )}
          </div>
        ))}
      </div>

      <p className="mt-5 text-[13px] text-muted">
        Running this for a lab and want help setting it up?{" "}
        <a
          href="https://github.com/tornike14/labshot/issues/new"
          className="text-accent underline underline-offset-2"
        >
          Get in touch
        </a>
        .
      </p>
    </section>
  );
}
