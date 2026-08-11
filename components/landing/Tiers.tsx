import Link from "next/link";

const TIERS = [
  {
    name: "Demo",
    summary: "Try it in a browser, no setup.",
    points: [
      "Up to 3 pages at a time",
      "All three verification passes",
      "JSON and CSV export",
      "History kept in your browser only",
      "A few runs per hour on a shared key",
    ],
    caveat:
      "Extraction runs through Anthropic's API, so keep sensitive pages off it.",
    action: { label: "Open the demo", href: "/app", primary: true },
  },
  {
    name: "Self-hosted",
    summary: "Your machine, your key, your data.",
    points: [
      "Unlimited pages and batch sizes",
      "No shared key and no shared rate limit",
      "Local vision model option, nothing leaves your network",
      "All three verification passes",
      "JSON and CSV export",
      "MIT licensed, fork and modify freely",
    ],
    caveat: "Node and a terminal, or one click to deploy your own instance.",
    action: {
      label: "Setup instructions",
      href: "https://github.com/tornike14/labshot#quickstart",
      primary: false,
    },
  },
];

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
            <h3 className="text-base font-semibold tracking-tight">
              {tier.name}
            </h3>
            <p className="mt-0.5 text-sm text-muted">{tier.summary}</p>

            <ul className="mt-4 flex-1 space-y-2">
              {tier.points.map((point) => (
                <li key={point} className="flex gap-2.5 text-[13px]">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" />
                  <span>{point}</span>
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
