// Free self-serve analysis plus the PM brief. No AI, no API key.
import { useMemo, useState, type ReactNode } from "react";
import { Copy, Download, FileText, Play, Search } from "lucide-react";
import { Badge, Panel, ResultChart } from "../components/ui";
import { examples, explore, tables, type ChartSpec } from "../project";
import { buildSql } from "../lib/explore";
import { isSafeSelect, runQuery, type QueryResult } from "../lib/duck";
import { opportunitiesSql, totalsSql } from "../lib/metrics";
import { decide, sampleSizePerVariant, twoProportionTest } from "../lib/stats";
import { proposeChange, templateBrief, type BriefFacts } from "../lib/brief";

// Minimal markdown: ## headings, - bullets, **bold**, *italic*
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).map((part, i) =>
    part.startsWith("**") ? <b key={i} className="text-white">{part.slice(2, -2)}</b> : part.startsWith("*") && part.length > 2 ? <i key={i}>{part.slice(1, -1)}</i> : part
  );
}
function Markdown({ text }: { text: string }) {
  return (
    <div className="space-y-2 text-sm leading-relaxed text-slate-200">
      {text.split("\n").filter((l) => l.trim()).map((line, i) =>
        line.startsWith("## ") ? <h4 key={i} className="pt-3 text-sm font-semibold uppercase tracking-wide text-lens-400">{line.slice(3)}</h4>
        : line.startsWith("- ") ? <div key={i} className="flex gap-2 pl-1"><span className="text-lens-400">•</span><span>{inline(line.slice(2))}</span></div>
        : <p key={i}>{inline(line)}</p>
      )}
    </div>
  );
}

async function gatherFacts(): Promise<BriefFacts> {
  const t = (await runQuery(tables, totalsSql(""))).rows[0];
  const n = (k: string) => Number(t[k]);
  const steps = [["Viewed", "viewed"], ["Engaged", "engaged"], ["Added to cart", "carted"], ["Purchased", "purchased"]] as const;
  const drops = steps.slice(1).map(([label, k], i) => ({ step: `${steps[i][0]} → ${label}`, lossRate: 1 - n(k) / n(steps[i][1]) }));
  const opps = (await runQuery(tables, opportunitiesSql(""))).rows.slice(0, 3);
  const e = (await runQuery(tables, "SELECT variant, sessions, purchases, items_per_order FROM experiment_summary ORDER BY variant")).rows;
  const c = e.find((r) => r.variant === "Control")!, tr = e.find((r) => r.variant === "Treatment")!;
  const test = twoProportionTest(Number(c.sessions), Number(c.purchases), Number(tr.sessions), Number(tr.purchases));
  const top = opps[0];
  const baseline = top ? Number(top.current_rate) : n("purchased") / n("carted");
  const perVariant = sampleSizePerVariant(baseline, 0.1);
  const traffic = top ? Number(top.reached) / Number(top.days) : n("carted") / n("days");
  return {
    period: `${t.first_day} to ${t.last_day}`,
    sessions: n("sessions"),
    conversionRate: n("purchased") / n("sessions"),
    cartAbandonment: 1 - n("purchased") / n("carted"),
    biggestDrop: drops.reduce((a, b) => (b.lossRate > a.lossRate ? b : a)),
    opportunities: opps.map((o) => ({ segment: `${o.dimension}: ${o.segment}`, step: String(o.step), currentRate: Number(o.current_rate), siteRate: Number(o.site_rate), monthlyOrdersGained: Number(o.monthly_orders_gained) })),
    proposedTest: {
      change: top ? proposeChange(String(top.segment), String(top.step)) : "Simplify checkout",
      primaryMetric: top && String(top.step).startsWith("View") ? "view-to-cart rate" : "cart-to-purchase rate",
      baseline, mde: 0.1, shoppersPerVariant: perVariant, days: Math.ceil((2 * perVariant) / Math.max(traffic, 1)),
    },
    experiment: { name: "One-tap checkout from cart", relLift: test.relLift, pValue: test.pValue, ciLow: test.ciLow, ciHigh: test.ciHigh, decision: decide(test, Number(tr.items_per_order) >= Number(c.items_per_order) * 0.98).decision, simulated: true },
  };
}

const selectCls = "rounded-lg border border-ink-700 bg-ink-850 px-3 py-2 text-sm normal-case tracking-normal text-slate-100 outline-none focus:border-lens-500";
const labelCls = "flex flex-col gap-1 text-[11px] font-medium uppercase tracking-wide text-ink-500";

export function Explore() {
  const [dsIdx, setDsIdx] = useState(0);
  const ds = explore[dsIdx];
  const [m1, setM1] = useState(0);
  const [m2, setM2] = useState(-1);
  const [dim, setDim] = useState(0);
  const built = useMemo(() => buildSql(ds, m2 >= 0 && m2 !== m1 ? [m1, m2] : [m1], dim), [ds, m1, m2, dim]);

  const [sql, setSql] = useState("");
  const [view, setView] = useState<{ title: string; chart?: ChartSpec; result?: QueryResult; error?: string } | null>(null);
  const [brief, setBrief] = useState<string | null>(null);
  const [briefBusy, setBriefBusy] = useState(false);

  async function run(q: string, title: string, chart?: ChartSpec) {
    setSql(q);
    if (!isSafeSelect(q)) return setView({ title, error: "Only a single read-only SELECT (or WITH … SELECT) query can run here." });
    try {
      setView({ title, chart, result: await runQuery(tables, q) });
    } catch (e) {
      setView({ title, error: String((e as Error).message ?? e) });
    }
  }

  async function makeBrief() {
    setBriefBusy(true);
    try {
      setBrief(templateBrief(await gatherFacts()));
    } finally {
      setBriefBusy(false);
    }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-5">
      <div className="space-y-5 xl:col-span-3">
        <Panel>
          <div className="mb-1 flex items-center gap-2"><Search size={16} className="text-lens-400" /><h3 className="font-semibold text-white">Build a question</h3></div>
          <p className="mb-4 text-sm text-ink-300">Pick what to measure and how to break it down. JourneyLens writes the SQL, runs it in your browser and picks the chart.</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className={labelCls}>Data
              <select className={selectCls} value={dsIdx} onChange={(e) => { setDsIdx(+e.target.value); setM1(0); setM2(-1); setDim(0); }}>
                {explore.map((d, i) => <option key={d.label} value={i}>{d.label}</option>)}
              </select>
            </label>
            <label className={labelCls}>Measure
              <select className={selectCls} value={m1} onChange={(e) => setM1(+e.target.value)}>
                {ds.measures.map((m, i) => <option key={m.label} value={i}>{m.label}</option>)}
              </select>
            </label>
            <label className={labelCls}>Compare with
              <select className={selectCls} value={m2} onChange={(e) => setM2(+e.target.value)}>
                <option value={-1}>None</option>
                {ds.measures.map((m, i) => <option key={m.label} value={i}>{m.label}</option>)}
              </select>
            </label>
            <label className={labelCls}>Broken down by
              <select className={selectCls} value={dim} onChange={(e) => setDim(+e.target.value)}>
                {ds.dimensions.map((d, i) => <option key={d.label} value={i}>{d.label}</option>)}
              </select>
            </label>
            <button onClick={() => run(built.sql, `${ds.measures[m1].label} by ${ds.dimensions[dim].label.toLowerCase()}`, built.chart)}
              className="inline-flex items-center gap-2 rounded-lg bg-lens-500 px-4 py-2 text-sm font-medium text-white hover:bg-lens-600"><Play size={14} /> Show me</button>
          </div>
          <div className="mt-4 text-xs text-ink-500">Popular questions</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {examples.map((e) => (
              <button key={e.q} onClick={() => run(e.sql, e.q, e.chart)} className="rounded-full border border-ink-700 bg-ink-850 px-3 py-1.5 text-xs text-ink-300 hover:border-lens-500 hover:text-white">{e.q}</button>
            ))}
          </div>
        </Panel>

        {view && (
          <Panel title={view.title}>
            {view.error && <div className="rounded-lg border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-300">{view.error}</div>}
            {view.result && <ResultChart result={view.result} spec={view.chart} />}
          </Panel>
        )}

        <Panel title="SQL playground" hint="Edit the query behind any answer, or write your own. Read-only: it can't change the data.">
          <textarea value={sql} onChange={(e) => setSql(e.target.value)} placeholder={built.sql} spellCheck={false}
            className="h-44 w-full rounded-xl border border-ink-700 bg-ink-950 p-3 font-mono text-[13px] text-slate-200 outline-none placeholder:text-ink-500 focus:border-lens-500" />
          <div className="mt-3 flex items-center gap-3">
            <button onClick={() => run(sql || built.sql, "Your query")} className="inline-flex items-center gap-2 rounded-lg bg-lens-500 px-4 py-2 text-sm font-medium text-white hover:bg-lens-600"><Play size={14} /> Run SQL</button>
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer text-xs text-ink-300">Tables and columns you can query</summary>
            <div className="mt-2 space-y-3">
              {tables.map((t) => (
                <div key={t.name} className="text-xs">
                  <div className="text-slate-200"><code className="text-lens-400">{t.name}</code>: {t.description}</div>
                  <div className="mt-1 text-ink-300">{t.columns.map((c) => `${c.name} (${c.desc})`).join(" · ")}</div>
                </div>
              ))}
            </div>
          </details>
        </Panel>
      </div>

      <div className="xl:col-span-2">
        <Panel className="sticky top-6">
          <div className="mb-2 flex items-center gap-2"><FileText size={16} className="text-lens-400" /><h3 className="font-semibold text-white">PM brief</h3></div>
          <p className="mb-4 text-sm text-ink-300">One click turns the analysis into a one-page product brief: problem, evidence, hypothesis, a sized test plan and the next step. Every number is computed from the data.</p>
          <button onClick={makeBrief} disabled={briefBusy} className="w-full rounded-xl bg-gradient-to-r from-lens-600 to-lens-400 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
            {briefBusy ? "Writing brief…" : brief ? "Regenerate brief" : "Write the PM brief"}
          </button>
          {brief && (
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between">
                <Badge tone="muted">Generated from computed metrics</Badge>
                <div className="flex gap-2">
                  <button title="Copy" onClick={() => navigator.clipboard.writeText(brief)} className="rounded-lg border border-ink-700 p-1.5 text-ink-300 hover:text-white"><Copy size={14} /></button>
                  <button title="Download" onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([brief], { type: "text/markdown" })); a.download = "journeylens-pm-brief.md"; a.click(); }}
                    className="rounded-lg border border-ink-700 p-1.5 text-ink-300 hover:text-white"><Download size={14} /></button>
                </div>
              </div>
              <div className="max-h-[60vh] overflow-auto rounded-xl border border-ink-700/70 bg-ink-950/60 p-4"><Markdown text={brief} /></div>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
