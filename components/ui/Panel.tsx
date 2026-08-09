"use client";

export function PanelHeader({
  title,
  meta,
}: {
  title: string;
  meta?: string;
}) {
  return (
    <div className="mb-3 flex items-baseline justify-between border-b border-border pb-2">
      <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
        {title}
      </h2>
      {meta && (
        <span className="font-mono text-[11px] tabular-nums text-muted">
          {meta}
        </span>
      )}
    </div>
  );
}

export function Panel({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-lg border border-border bg-card p-4 ${className}`}
    >
      {children}
    </section>
  );
}
