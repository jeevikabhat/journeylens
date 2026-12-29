import { fmt } from "../lib/useQuery";

export interface Stage { label: string; value: number; hint: string }

/** Horizontal funnel: bar width = share of sessions; flags the biggest drop. */
export function Funnel({ stages }: { stages: Stage[] }) {
  const top = stages[0]?.value || 1;
  const drops = stages.slice(1).map((s, i) => 1 - s.value / (stages[i].value || 1));
  const worst = drops.indexOf(Math.max(...drops));
  return (
    <div className="space-y-2">
      {stages.map((s, i) => (
        <div key={s.label}>
          {i > 0 && (
            <div className="flex items-center gap-2 py-1 pl-2 text-xs">
              <span className="text-ink-500">↓</span>
              <span className={i - 1 === worst ? "font-semibold text-rose-400" : "text-ink-300"}>
                {fmt.pct(1 - drops[i - 1])} continue · {fmt.pct(drops[i - 1])} drop off
              </span>
              {i - 1 === worst && <span className="rounded-full bg-rose-400/15 px-2 py-0.5 text-[11px] font-medium text-rose-400">biggest drop</span>}
            </div>
          )}
          <div className="flex items-center gap-4">
            <div className="w-40 shrink-0">
              <div className="text-sm font-medium text-white">{s.label}</div>
              <div className="text-[11px] text-ink-500">{s.hint}</div>
            </div>
            <div className="relative h-10 flex-1 overflow-hidden rounded-xl bg-ink-800/70">
              <div
                className="h-full rounded-xl bg-gradient-to-r from-lens-600 to-lens-400 transition-all duration-500"
                style={{ width: `${Math.max(2, (s.value / top) * 100)}%`, opacity: 1 - i * 0.12 }}
              />
              <div className="absolute inset-y-0 right-3 flex items-center gap-3 text-sm">
                <span className="font-semibold text-white">{fmt.int(s.value)}</span>
                <span className="w-14 text-right text-slate-200/90">{fmt.pct(s.value / top)}</span>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
