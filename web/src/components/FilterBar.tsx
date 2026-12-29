import { useFilters, type Filters } from "../lib/filters";
import { useQuery } from "../lib/useQuery";

function Select<K extends keyof Filters>({ k, label, options }: { k: K; label: string; options: { value: string; label: string }[] }) {
  const { filters, set } = useFilters();
  return (
    <label className="flex flex-col gap-1 text-[11px] font-medium uppercase tracking-wide text-ink-500">
      {label}
      <select
        value={String(filters[k])}
        onChange={(e) => set({ [k]: e.target.value } as Partial<Filters>)}
        className="rounded-lg border border-ink-700 bg-ink-850 px-3 py-2 text-sm normal-case tracking-normal text-slate-100 outline-none focus:border-lens-500"
      >
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function FilterBar() {
  const cats = useQuery("SELECT category FROM funnel_cube GROUP BY category ORDER BY SUM(sessions) DESC");
  const { filters, set } = useFilters();
  const active = filters.range !== "all" || filters.visitorType !== "All" || filters.category !== "All" || filters.dayType !== "All";
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Select k="range" label="Period" options={[{ value: "all", label: "All data" }, { value: "60", label: "Last 60 days" }, { value: "30", label: "Last 30 days" }]} />
      <Select k="visitorType" label="Visitors" options={["All", "New", "Returning"].map((v) => ({ value: v, label: v }))} />
      <Select k="category" label="Category" options={[{ value: "All", label: "All categories" }, ...(cats.data?.rows ?? []).map((r) => ({ value: String(r.category), label: String(r.category) }))]} />
      <Select k="dayType" label="Days" options={["All", "Weekday", "Weekend"].map((v) => ({ value: v, label: v }))} />
      {active && (
        <button onClick={() => set({ range: "all", visitorType: "All", category: "All", dayType: "All" })} className="mb-1 text-xs text-lens-400 hover:text-lens-300">
          Reset filters
        </button>
      )}
    </div>
  );
}
