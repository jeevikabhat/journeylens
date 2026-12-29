import { useMemo, useState } from "react";
import { FlaskConical } from "lucide-react";
import { FilterBar } from "../components/FilterBar";
import { Badge, Loading, Panel } from "../components/ui";
import { useFilters } from "../lib/filters";
import { DIMENSIONS, opportunitiesSql } from "../lib/metrics";
import { fmt, useQuery } from "../lib/useQuery";

export interface ExperimentSeed { label: string; step: string; baseline: number; dailyTraffic: number }

export function Opportunities({ onTest }: { onTest: (seed: ExperimentSeed) => void }) {
  const { where } = useFilters();
  const [dim, setDim] = useState("all");
  const dims = dim === "all" ? DIMENSIONS : DIMENSIONS.filter((d) => d.key === dim);
  const opps = useQuery(useMemo(() => opportunitiesSql(where, dims), [where, dim]));
  const rows = opps.data?.rows ?? [];
  const max = Math.max(1, ...rows.map((r) => Number(r.monthly_orders_gained)));
  const total = rows.slice(0, 3).reduce((s, r) => s + Number(r.monthly_orders_gained), 0);

  return (
    <div className="space-y-5">
      <FilterBar />

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h3 className="text-lg font-semibold text-white">Where would fixing the funnel matter most?</h3>
            <p className="mt-1 text-sm text-ink-300">
              Every segment is compared with the average shopper at two steps. The size of each opportunity is the number of extra orders per month if that segment converted like the
              average. Ranking by orders, not by how bad a rate looks, keeps small segments from stealing the roadmap.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 rounded-xl bg-ink-850 p-1">
            {[{ key: "all", label: "All segments" }, ...DIMENSIONS].map((d) => (
              <button key={d.key} onClick={() => setDim(d.key)} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${dim === d.key ? "bg-lens-500 text-white" : "text-ink-300 hover:text-white"}`}>
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </Panel>

      {opps.data ? (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            {rows.slice(0, 3).map((r, i) => (
              <div key={i} className="flex flex-col rounded-2xl border border-lens-500/30 bg-gradient-to-b from-lens-500/10 to-ink-900 p-5">
                <div className="flex items-center justify-between">
                  <Badge>#{i + 1} opportunity</Badge>
                  <span className="text-xs text-ink-300">{String(r.dimension)}</span>
                </div>
                <div className="mt-3 text-lg font-semibold text-white">{String(r.segment)}</div>
                <div className="text-sm text-ink-300">{String(r.step)}</div>
                <div className="mt-4 flex items-end gap-2">
                  <span className="text-3xl font-semibold text-mint-400">+{fmt.int(r.monthly_orders_gained)}</span>
                  <span className="pb-1 text-sm text-ink-300">orders / month</span>
                </div>
                <div className="mt-1 text-xs text-ink-300">
                  {fmt.pct(r.current_rate)} today vs {fmt.pct(r.site_rate)} average
                </div>
                <button
                  onClick={() => onTest({ label: `${r.segment}: ${r.step}`, step: String(r.step), baseline: Number(r.current_rate), dailyTraffic: Number(r.reached) / Number(r.days) })}
                  className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-lens-500/50 px-3 py-2 text-sm font-medium text-lens-400 hover:bg-lens-500 hover:text-white"
                >
                  <FlaskConical size={15} /> Turn into an experiment
                </button>
              </div>
            ))}
          </div>
          {rows.length > 0 && (
            <p className="text-sm text-ink-300">
              The top three together are worth about <b className="text-white">{fmt.int(total)} extra orders a month</b>. Overlapping segments share shoppers, so treat this as a ranking, not a sum to promise.
            </p>
          )}

          <Panel title="Opportunity board" hint="Every segment and step with a gap to the average, ranked by orders gained per month">
            <div className="overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-ink-300">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Segment</th><th className="pr-3 font-medium">Step</th><th className="pr-3 font-medium">Sessions</th>
                    <th className="pr-3 font-medium">Rate</th><th className="pr-3 font-medium">Average</th><th className="w-1/3 font-medium">Orders gained / month</th><th />
                  </tr>
                </thead>
                <tbody>
                  {rows.slice(0, 15).map((r, i) => (
                    <tr key={i} className="border-t border-ink-800">
                      <td className="py-2.5 pr-3"><div className="font-medium text-white">{String(r.segment)}</div><div className="text-xs text-ink-500">{String(r.dimension)}</div></td>
                      <td className="pr-3 text-slate-300">{String(r.step)}</td>
                      <td className="pr-3 text-slate-300">{fmt.int(r.sessions)}</td>
                      <td className="pr-3 text-rose-400">{fmt.pct(r.current_rate)}</td>
                      <td className="pr-3 text-slate-300">{fmt.pct(r.site_rate)}</td>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 rounded-full bg-ink-800"><div className="h-full rounded-full bg-mint-400" style={{ width: `${(Number(r.monthly_orders_gained) / max) * 100}%` }} /></div>
                          <span className="w-12 text-right text-slate-200">{fmt.int(r.monthly_orders_gained)}</span>
                        </div>
                      </td>
                      <td className="pl-3">
                        <button onClick={() => onTest({ label: `${r.segment}: ${r.step}`, step: String(r.step), baseline: Number(r.current_rate), dailyTraffic: Number(r.reached) / Number(r.days) })} className="text-xs text-lens-400 hover:text-lens-300">
                          Test →
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length === 0 && <p className="py-6 text-center text-sm text-ink-300">No segment falls below the average for these filters.</p>}
            </div>
          </Panel>
        </>
      ) : (
        <Loading error={opps.error} />
      )}
    </div>
  );
}
