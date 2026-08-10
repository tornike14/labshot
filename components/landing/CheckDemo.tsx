const ROWS = [
  { name: "salicylic acid", mw: "138.12", equiv: "1", mmol: "10", mass: "1.381", ok: true },
  { name: "acetic anhydride", mw: "102.09", equiv: "1.5", mmol: "15", mass: "1.531", ok: true },
  { name: "sodium acetate", mw: "82.03", equiv: "0.5", mmol: "5", mass: "0.510", ok: false },
];

export function CheckDemo() {
  return (
    <section className="border-t border-border py-14">
      <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
        What a flagged page looks like
      </h2>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="rounded-xl border border-border bg-card p-5">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="text-muted">
                <th className="w-4 pb-2" />
                <th className="pb-2 pr-4 text-left font-mono text-[10px] font-medium uppercase tracking-[0.12em]">
                  Reagent
                </th>
                {["MW g/mol", "Equiv", "mmol", "Mass g"].map((label) => (
                  <th
                    key={label}
                    className="pb-2 pl-2 text-right font-mono text-[10px] font-medium uppercase tracking-[0.12em]"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.name} className="border-t border-border">
                  <td className="py-2">
                    <span
                      className={`block h-1.5 w-1.5 rounded-full ${row.ok ? "bg-pass" : "bg-accent"}`}
                    />
                  </td>
                  <td className="py-2 pr-4 font-medium">{row.name}</td>
                  {[row.mw, row.equiv, row.mmol].map((value, i) => (
                    <td key={i} className="py-1 pl-2 text-right">
                      <span className="inline-block rounded bg-pass-soft px-1.5 py-0.5 font-mono tabular-nums text-pass">
                        {value}
                      </span>
                    </td>
                  ))}
                  <td className="py-1 pl-2 text-right">
                    <span
                      className={`inline-block rounded px-1.5 py-0.5 font-mono tabular-nums ${
                        row.ok
                          ? "bg-pass-soft text-pass"
                          : "bg-accent-soft text-accent ring-1 ring-accent/50"
                      }`}
                    >
                      {row.mass}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="mb-3 border-b border-border pb-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-muted">
            Checks
          </h3>
          <div className="mb-3 flex gap-2">
            <span className="rounded bg-pass-soft px-2 py-1 font-mono text-[11px] tabular-nums text-pass">
              2 pass
            </span>
            <span className="rounded bg-accent-soft px-2 py-1 font-mono text-[11px] tabular-nums text-accent">
              1 flagged
            </span>
          </div>
          <p className="text-[13px] font-medium text-accent">sodium acetate</p>
          <p className="font-mono text-xs tabular-nums text-muted">
            written 0.510 g · computed 0.410 g
          </p>
          <p className="mt-3 border-t border-border pt-3 font-mono text-[11px] tabular-nums text-pass">
            second read: 18/18 fields confirmed ✓
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            The transcription is faithful, so the mismatch is on the paper.
          </p>
        </div>
      </div>
    </section>
  );
}
