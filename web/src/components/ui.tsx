import type { ReactNode } from "react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import type { QueryResult } from "../lib/duck";
import type { ChartSpec } from "../project";

export const SERIES = ["#a78bfa", "#34d399", "#fbbf24", "#60a5fa", "#fb7185"];

export function Panel({ title, hint, children, className = "", action }: { title?: string; hint?: string; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={`rounded-2xl border border-ink-700/70 bg-ink-900/80 p-5 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            {title && <h3 className="text-[15px] font-semibold text-white">{title}</h3>}
            {hint && <p className="mt-0.5 text-xs text-ink-300">{hint}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub, tone = "default" }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "default" | "good" | "bad" }) {
  const color = tone === "good" ? "text-mint-400" : tone === "bad" ? "text-rose-400" : "text-white";
  return (
    <div className="rounded-2xl border border-ink-700/70 bg-ink-900/80 px-5 py-4">
      <div className="text-xs font-medium uppercase tracking-wide text-ink-300">{label}</div>
      <div className={`mt-1.5 text-[28px] font-semibold leading-tight tracking-tight ${color}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-ink-300">{sub}</div>}
    </div>
  );
}

export function Badge({ children, tone = "lens" }: { children: ReactNode; tone?: "lens" | "good" | "bad" | "warn" | "muted" }) {
  const tones = {
    lens: "bg-lens-500/15 text-lens-400 ring-lens-500/30",
    good: "bg-mint-400/15 text-mint-400 ring-mint-400/30",
    bad: "bg-rose-400/15 text-rose-400 ring-rose-400/30",
    warn: "bg-amber-400/15 text-amber-400 ring-amber-400/30",
    muted: "bg-ink-700/60 text-ink-300 ring-ink-700",
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${tones[tone]}`}>{children}</span>;
}

export function Loading({ error }: { error?: string | null }) {
  if (error) return <div className="rounded-lg border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-300">{error}</div>;
  return <div className="h-40 animate-pulse rounded-xl bg-ink-800/60" />;
}

const isRate = (c: string) => /rate|share|abandon|conversion|pct/i.test(c);
const tooltipStyle = { background: "#11141d", border: "1px solid #2a3042", borderRadius: 10, color: "#e2e8f0", fontSize: 12 };

function numeric(r: QueryResult, c: string) {
  return r.rows.some((row) => typeof row[c] === "number");
}

export function guessChart(r: QueryResult): ChartSpec {
  const [x, ...rest] = r.columns;
  const ys = rest.filter((c) => numeric(r, c));
  if (!x || !ys.length || r.rows.length < 2) return { type: "table" };
  return { type: /day|week|month|date/i.test(x) ? "line" : "bar", x, y: ys.slice(0, 3) };
}

export function ResultChart({ result, spec, height = 280, area }: { result: QueryResult; spec?: ChartSpec; height?: number; area?: boolean }) {
  const s = spec && spec.type !== "table" && spec.x && result.columns.includes(spec.x) ? spec : guessChart(result);
  const ys = (s.y ?? []).filter((y) => result.columns.includes(y) && numeric(result, y));
  if (s.type === "table" || !s.x || !ys.length) return <DataTable result={result} />;
  const asPct = ys.every(isRate);
  const yFmt = (v: number) => (asPct ? `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%` : v >= 1e4 ? `${(v / 1e3).toFixed(0)}k` : v.toLocaleString());
  const long = s.type === "bar" && result.rows.some((r) => String(r[s.x!] ?? "").length > 10);
  const axis = { stroke: "#6b7390", fontSize: 11, tickLine: false, axisLine: false };
  const common = (
    <>
      <CartesianGrid stroke="#1c2130" vertical={false} />
      <XAxis dataKey={s.x} {...axis} interval={s.type === "bar" ? 0 : "preserveStartEnd"} angle={long ? -25 : 0} textAnchor={long ? "end" : "middle"} height={long ? 70 : 28} />
      <YAxis {...axis} width={52} tickFormatter={yFmt} />
      <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(139,92,246,0.08)" }} formatter={(v) => (typeof v === "number" ? (asPct ? `${(v * 100).toFixed(2)}%` : v.toLocaleString()) : v)} />
      {ys.length > 1 && <Legend wrapperStyle={{ fontSize: 12, color: "#a9b0c7" }} />}
    </>
  );
  return (
    <ResponsiveContainer width="100%" height={height + (long ? 40 : 0)}>
      {s.type === "line" && area ? (
        <AreaChart data={result.rows}>
          <defs>
            {ys.map((y, i) => (
              <linearGradient key={y} id={`g-${y}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={SERIES[i]} stopOpacity={0.35} />
                <stop offset="100%" stopColor={SERIES[i]} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          {common}
          {ys.map((y, i) => <Area key={y} dataKey={y} stroke={SERIES[i]} fill={`url(#g-${y})`} strokeWidth={2} />)}
        </AreaChart>
      ) : s.type === "line" ? (
        <LineChart data={result.rows}>
          {common}
          {ys.map((y, i) => <Line key={y} dataKey={y} stroke={SERIES[i]} dot={false} strokeWidth={2} />)}
        </LineChart>
      ) : (
        <BarChart data={result.rows}>
          {common}
          {ys.map((y, i) => <Bar key={y} dataKey={y} fill={SERIES[i]} radius={[6, 6, 0, 0]} maxBarSize={48} />)}
        </BarChart>
      )}
    </ResponsiveContainer>
  );
}

export function DataTable({ result, max = 50 }: { result: QueryResult; max?: number }) {
  const show = (c: string, v: unknown) =>
    typeof v === "number"
      ? isRate(c) && Math.abs(v) <= 1.5 ? `${(v * 100).toFixed(1)}%` : v.toLocaleString(undefined, { maximumFractionDigits: 3 })
      : typeof v === "boolean" ? (v ? "yes" : "no") : String(v ?? "");
  return (
    <div className="max-h-96 overflow-auto rounded-xl border border-ink-700/70">
      <table className="w-full text-left text-[13px]">
        <thead className="sticky top-0 bg-ink-850 text-xs uppercase tracking-wide text-ink-300">
          <tr>{result.columns.map((c) => <th key={c} className="px-3 py-2 font-medium">{c.replace(/_/g, " ")}</th>)}</tr>
        </thead>
        <tbody>
          {result.rows.slice(0, max).map((r, i) => (
            <tr key={i} className="border-t border-ink-800 hover:bg-ink-850/60">
              {result.columns.map((c) => <td key={c} className="whitespace-nowrap px-3 py-2 text-slate-200">{show(c, r[c])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
