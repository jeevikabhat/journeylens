import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, CircleHelp, XCircle, AlertTriangle } from "lucide-react";
import { Badge, Loading, Panel, ResultChart } from "../components/ui";
import { decide, sampleSizePerVariant, twoProportionTest } from "../lib/stats";
import { fmt, useQuery } from "../lib/useQuery";
import type { ExperimentSeed } from "./Opportunities";

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-ink-300">
      {label}
      <input type="number" min={0} value={value} onChange={(e) => onChange(Math.max(0, Number(e.target.value)))}
        className="w-full rounded-lg border border-ink-700 bg-ink-850 px-3 py-2 text-sm text-white outline-none focus:border-lens-500" />
    </label>
  );
}

const ICON = { "Ship it": CheckCircle2, "Don't ship": XCircle, "Keep testing": CircleHelp, "Check the split": AlertTriangle };
const TONE = { "Ship it": "text-mint-400 border-mint-400/40 bg-mint-400/10", "Don't ship": "text-rose-400 border-rose-400/40 bg-rose-400/10", "Keep testing": "text-amber-400 border-amber-400/40 bg-amber-400/10", "Check the split": "text-amber-400 border-amber-400/40 bg-amber-400/10" };

export function Experiments({ seed }: { seed: ExperimentSeed | null }) {
  const site = useQuery("SELECT SUM(purchased) / SUM(carted) AS buy_rate, SUM(carted) / COUNT(DISTINCT day) AS carts_per_day FROM funnel_cube");
  const summary = useQuery("SELECT variant, sessions, purchases, items_per_order FROM experiment_summary ORDER BY variant");
  const cumulative = useQuery(`
    SELECT CAST(day AS VARCHAR) AS day,
      MAX(CASE WHEN variant = 'Control' THEN cum_rate END) AS control_rate,
      MAX(CASE WHEN variant = 'Treatment' THEN cum_rate END) AS treatment_rate
    FROM (SELECT day, variant, SUM(purchases) OVER w / SUM(sessions) OVER w AS cum_rate
          FROM experiment_daily WINDOW w AS (PARTITION BY variant ORDER BY day)) GROUP BY day ORDER BY day`);

  // --- planner ---
  const s0 = site.data?.rows[0];
  const baseline = seed?.baseline ?? Number(s0?.buy_rate ?? 0.3);
  const traffic = seed?.dailyTraffic ?? Number(s0?.carts_per_day ?? 100);
  const [mde, setMde] = useState(0.1);
  const n = baseline > 0 && baseline < 1 ? sampleSizePerVariant(baseline, mde) : NaN;
  const days = Math.ceil((2 * n) / Math.max(traffic, 1));

  // --- result reader (editable so you can paste in any test) ---
  const [v, setV] = useState({ nC: 0, xC: 0, nT: 0, xT: 0, ipoC: 1, ipoT: 1 });
  useEffect(() => {
    const rows = summary.data?.rows;
    if (!rows?.length) return;
    const c = rows.find((r) => r.variant === "Control")!, t = rows.find((r) => r.variant === "Treatment")!;
    setV({ nC: Number(c.sessions), xC: Number(c.purchases), nT: Number(t.sessions), xT: Number(t.purchases), ipoC: Number(c.items_per_order), ipoT: Number(t.items_per_order) });
  }, [summary.data]);
  const valid = v.nC > 0 && v.nT > 0 && v.xC <= v.nC && v.xT <= v.nT && v.xC + v.xT > 0;
  const r = useMemo(() => (valid ? twoProportionTest(v.nC, v.xC, v.nT, v.xT) : null), [v, valid]);
  const guardrailOk = v.ipoT >= v.ipoC * 0.98;
  const verdict = r ? decide(r, guardrailOk) : null;
  const Icon = verdict ? ICON[verdict.decision] : CircleHelp;

  return (
    <div className="space-y-5">
      <div className="grid gap-5 xl:grid-cols-2">
        <Panel title="1 · Plan the test" hint="How many shoppers do we need before the result means anything?">
          {seed && <div className="mb-4 rounded-lg border border-lens-500/30 bg-lens-500/10 px-3 py-2 text-sm text-lens-400">From the opportunity board: <b>{seed.label}</b></div>}
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><div className="text-xs text-ink-300">Baseline conversion</div><div className="text-2xl font-semibold text-white">{fmt.pct(baseline)}</div><div className="text-xs text-ink-500">{seed ? seed.step : "Cart → purchase, all shoppers"}</div></div>
              <div><div className="text-xs text-ink-300">Eligible shoppers per day</div><div className="text-2xl font-semibold text-white">{fmt.int(traffic)}</div><div className="text-xs text-ink-500">from the data</div></div>
            </div>
            <label className="block text-sm text-slate-200">
              Smallest lift worth detecting: <b className="text-white">{fmt.signedPct(mde, 0)}</b> relative ({fmt.pct(baseline)} → {fmt.pct(baseline * (1 + mde))})
              <input type="range" min={0.03} max={0.3} step={0.01} value={mde} onChange={(e) => setMde(+e.target.value)} className="mt-2 w-full" />
            </label>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl bg-ink-850 p-4"><div className="text-xs text-ink-300">Shoppers needed per variant</div><div className="text-2xl font-semibold text-white">{fmt.int(n)}</div></div>
              <div className="rounded-xl bg-ink-850 p-4"><div className="text-xs text-ink-300">Test length at current traffic</div><div className="text-2xl font-semibold text-white">{isFinite(days) ? `${days} days` : "–"}</div></div>
            </div>
            <p className="text-xs leading-relaxed text-ink-500">
              95% confidence, 80% power, two-sided. Smaller lifts need far more traffic: halving the lift roughly quadruples the sample. If the test would run longer than about four
              weeks, test a bolder change or a bigger segment.
            </p>
          </div>
        </Panel>

        <Panel title="2 · Read the result" hint="Example test below. Type in any A/B test’s numbers to analyze it" action={<Badge tone="warn">Simulated test</Badge>}>
          <div className="mb-3 text-sm text-slate-200"><b className="text-white">One-tap checkout from cart</b>: real cart sessions from the last 28 days, split 50/50, with a planted effect in treatment.</div>
          {summary.data ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <NumberField label="Control shoppers" value={v.nC} onChange={(x) => setV({ ...v, nC: x })} />
                <NumberField label="Control orders" value={v.xC} onChange={(x) => setV({ ...v, xC: x })} />
                <NumberField label="Treatment shoppers" value={v.nT} onChange={(x) => setV({ ...v, nT: x })} />
                <NumberField label="Treatment orders" value={v.xT} onChange={(x) => setV({ ...v, xT: x })} />
              </div>
              {r && verdict ? (
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div className="rounded-xl bg-ink-850 p-3"><div className="text-xs text-ink-300">Conversion</div><div className="font-semibold text-white">{fmt.pct(r.pControl)} → {fmt.pct(r.pTreatment)}</div></div>
                    <div className="rounded-xl bg-ink-850 p-3"><div className="text-xs text-ink-300">Lift</div><div className="font-semibold text-white">{fmt.signedPct(r.relLift)} <span className="text-ink-300">({fmt.pp(r.absLift)})</span></div></div>
                    <div className="rounded-xl bg-ink-850 p-3"><div className="text-xs text-ink-300">p-value</div><div className="font-semibold text-white">{r.pValue < 0.0001 ? "< 0.0001" : r.pValue.toFixed(4)}</div></div>
                    <div className="col-span-2 rounded-xl bg-ink-850 p-3"><div className="text-xs text-ink-300">95% confidence interval (absolute)</div><div className="font-semibold text-white">{fmt.pp(r.ciLow, 2)} to {fmt.pp(r.ciHigh, 2)}</div></div>
                    <div className="rounded-xl bg-ink-850 p-3"><div className="text-xs text-ink-300">Guardrail: items/order</div><div className={`font-semibold ${guardrailOk ? "text-mint-400" : "text-rose-400"}`}>{v.ipoC.toFixed(2)} → {v.ipoT.toFixed(2)}</div></div>
                  </div>
                  <div className={`flex gap-3 rounded-xl border p-4 ${TONE[verdict.decision]}`}>
                    <Icon className="mt-0.5 shrink-0" size={20} />
                    <div><div className="font-semibold">{verdict.decision}</div><div className="text-sm text-slate-200">{verdict.why}</div></div>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-sm text-ink-300">Enter shopper and order counts (orders can't exceed shoppers).</p>
              )}
            </>
          ) : (
            <Loading error={summary.error} />
          )}
        </Panel>
      </div>

      <Panel title="Conversion over the life of the test" hint="Cumulative conversion by variant. Early days swing; that's why you wait for the planned sample size." action={<Badge tone="warn">Simulated</Badge>}>
        {cumulative.data ? <ResultChart result={cumulative.data} spec={{ type: "line", x: "day", y: ["control_rate", "treatment_rate"] }} /> : <Loading error={cumulative.error} />}
      </Panel>
    </div>
  );
}
