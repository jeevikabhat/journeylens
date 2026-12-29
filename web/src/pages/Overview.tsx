import { useMemo } from "react";
import { ArrowRight, Lightbulb } from "lucide-react";
import { FilterBar } from "../components/FilterBar";
import { Funnel } from "../components/Funnel";
import { Loading, Panel, ResultChart, Stat } from "../components/ui";
import { useFilters } from "../lib/filters";
import { opportunitiesSql, segmentCompareSql, totalsSql, weeklySql } from "../lib/metrics";
import { fmt, useQuery } from "../lib/useQuery";

export function Overview({ go }: { go: (page: "opportunities") => void }) {
  const { where } = useFilters();
  const totals = useQuery(useMemo(() => totalsSql(where), [where]));
  const weekly = useQuery(useMemo(() => weeklySql(where), [where]));
  const visitors = useQuery(useMemo(() => segmentCompareSql(where, "visitor_type"), [where]));
  const opps = useQuery(useMemo(() => opportunitiesSql(where), [where]));
  const paths = useQuery("SELECT path, sessions, purchases FROM paths ORDER BY sessions DESC");

  const t = totals.data?.rows[0];
  const n = (k: string) => Number(t?.[k] ?? 0);
  const stages = [
    { label: "Viewed a product", value: n("viewed"), hint: "every session" },
    { label: "Engaged", value: n("engaged"), hint: "2+ products or a cart add" },
    { label: "Added to cart", value: n("carted"), hint: "at least one item" },
    { label: "Purchased", value: n("purchased"), hint: "completed an order" },
  ];
  const drops = stages.slice(1).map((s, i) => ({ step: `${stages[i].label} → ${s.label}`, loss: 1 - s.value / (stages[i].value || 1) }));
  const worst = drops.reduce((a, b) => (b.loss > a.loss ? b : a), drops[0]);
  const top = opps.data?.rows[0];
  const maxPath = Math.max(...(paths.data?.rows.map((r) => Number(r.sessions)) ?? [1]));

  return (
    <div className="space-y-5">
      <FilterBar />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Sessions" value={fmt.int(t?.sessions)} sub={t ? `${t.first_day} → ${t.last_day}` : ""} />
        <Stat label="Conversion rate" value={fmt.pct(n("purchased") / n("sessions"), 2)} sub="sessions that purchased" />
        <Stat label="Add-to-cart rate" value={fmt.pct(n("carted") / n("sessions"), 2)} sub="sessions with a cart add" />
        <Stat label="Cart abandonment" value={fmt.pct(1 - n("purchased") / n("carted"))} sub="carts that never became orders" tone="bad" />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Purchase funnel" hint="Where shoppers drop out, for the filters above" className="xl:col-span-2">
          {t ? <Funnel stages={stages} /> : <Loading error={totals.error} />}
        </Panel>

        <Panel className="border-lens-500/30 bg-gradient-to-b from-lens-500/10 to-ink-900/80">
          <div className="mb-3 flex items-center gap-2 text-lens-400">
            <Lightbulb size={16} />
            <span className="text-xs font-semibold uppercase tracking-wide">So what?</span>
          </div>
          {t && worst ? (
            <div className="space-y-4 text-sm leading-relaxed text-slate-200">
              <p>
                <b className="text-white">What's happening:</b> only {fmt.pct(n("purchased") / n("sessions"), 2)} of sessions end in an order. The biggest loss is{" "}
                <b className="text-rose-400">{worst.step.toLowerCase()}</b>, where {fmt.pct(worst.loss)} drop off.
              </p>
              {top && (
                <p>
                  <b className="text-white">Biggest opportunity:</b> {String(top.dimension).toLowerCase()} <b className="text-white">"{String(top.segment)}"</b> at{" "}
                  {String(top.step).toLowerCase()} converts at {fmt.pct(top.current_rate)} vs {fmt.pct(top.site_rate)} on average. Closing that gap is worth about{" "}
                  <b className="text-mint-400">{fmt.int(top.monthly_orders_gained)} orders a month</b>.
                </p>
              )}
              <button onClick={() => go("opportunities")} className="inline-flex items-center gap-1.5 rounded-lg bg-lens-500 px-3 py-2 text-sm font-medium text-white hover:bg-lens-600">
                See all opportunities <ArrowRight size={14} />
              </button>
            </div>
          ) : (
            <Loading error={totals.error} />
          )}
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel title="Weekly conversion" hint="Purchases ÷ sessions, by week" className="xl:col-span-2">
          {weekly.data ? <ResultChart result={weekly.data} spec={{ type: "line", x: "week", y: ["conversion_rate"] }} area /> : <Loading error={weekly.error} />}
        </Panel>
        <Panel title="New vs returning" hint="Rate at each step">
          {visitors.data ? <ResultChart result={visitors.data} spec={{ type: "bar", x: "segment", y: ["cart_rate", "cart_to_purchase_rate"] }} /> : <Loading error={visitors.error} />}
        </Panel>
      </div>

      <Panel title="Journey paths" hint="Same outcome, different stories: how sessions moved through the store (all data)">
        <div className="space-y-2">
          {paths.data?.rows.map((r) => (
            <div key={String(r.path)} className="flex items-center gap-3 text-sm">
              <div className="w-64 shrink-0 text-slate-200">{String(r.path)}</div>
              <div className="h-2.5 flex-1 rounded-full bg-ink-800">
                <div className={`h-full rounded-full ${String(r.path).endsWith("purchase") ? "bg-mint-400" : String(r.path).includes("cart") ? "bg-amber-400" : "bg-ink-500"}`} style={{ width: `${(Number(r.sessions) / maxPath) * 100}%` }} />
              </div>
              <div className="w-20 text-right text-ink-300">{fmt.int(r.sessions)}</div>
            </div>
          )) ?? <Loading error={paths.error} />}
          <p className="pt-2 text-xs text-ink-500">Green: bought · amber: added to cart and left (checkout friction) · grey: browsed and left (discovery problem)</p>
        </div>
      </Panel>
    </div>
  );
}
