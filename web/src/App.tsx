import { useEffect, useState } from "react";
import { BookOpen, FlaskConical, LayoutDashboard, ScanSearch, Search, Target } from "lucide-react";
import { FiltersProvider } from "./lib/filters";
import { Overview } from "./pages/Overview";
import { Opportunities, type ExperimentSeed } from "./pages/Opportunities";
import { Experiments } from "./pages/Experiments";
import { Explore } from "./pages/Explore";
import { Method } from "./pages/Method";

type Page = "overview" | "opportunities" | "experiments" | "explore" | "method";
const NAV: { key: Page; label: string; icon: typeof LayoutDashboard; title: string; sub: string }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard, title: "Conversion overview", sub: "Where shoppers drop out of the purchase journey" },
  { key: "opportunities", label: "Opportunities", icon: Target, title: "Opportunities", sub: "Which segment and step to fix first, sized in orders per month" },
  { key: "experiments", label: "Experiment Lab", icon: FlaskConical, title: "Experiment Lab", sub: "Plan an A/B test, then decide with evidence" },
  { key: "explore", label: "Explore & brief", icon: Search, title: "Explore & brief", sub: "Build any question without code, run your own SQL, and write the PM brief in one click" },
  { key: "method", label: "How it works", icon: BookOpen, title: "How it works", sub: "Definitions, data and stack" },
];

interface Meta { source: "sample" | "real"; date_range: [string, string]; sessions: number }

export default function App() {
  const [page, setPage] = useState<Page>(() => (location.hash.slice(1) as Page) || "overview");
  const [seed, setSeed] = useState<ExperimentSeed | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  useEffect(() => { location.hash = page; window.scrollTo({ top: 0 }); }, [page]);
  useEffect(() => { fetch(`${import.meta.env.BASE_URL}data/meta.json`).then((r) => r.json()).then(setMeta).catch(() => null); }, []);
  const current = NAV.find((n) => n.key === page)!;

  return (
    <FiltersProvider>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-ink-800 bg-ink-900/60 px-4 py-6 lg:flex">
          <div className="mb-8 flex items-center gap-2.5 px-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-lens-400 to-lens-600"><ScanSearch size={18} className="text-white" /></div>
            <div><div className="font-semibold text-white">JourneyLens</div><div className="text-[11px] text-ink-300">Conversion & experimentation</div></div>
          </div>
          <nav className="space-y-1">
            {NAV.map(({ key, label, icon: Icon }) => (
              <button key={key} onClick={() => setPage(key)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${page === key ? "bg-lens-500/15 font-medium text-white ring-1 ring-lens-500/30" : "text-ink-300 hover:bg-ink-850 hover:text-white"}`}>
                <Icon size={17} className={page === key ? "text-lens-400" : ""} />{label}
              </button>
            ))}
          </nav>
          <div className="mt-auto rounded-xl border border-ink-700/70 bg-ink-850 p-3 text-xs text-ink-300">
            <div className="mb-1 font-medium text-white">{meta?.source === "real" ? "Retailrocket data" : "Sample data"}</div>
            {meta && <div>{meta.sessions.toLocaleString()} sessions · {meta.date_range[0]} → {meta.date_range[1]}</div>}
            {meta?.source === "sample" && <div className="mt-1 text-amber-400">Generated in the Retailrocket layout. Run the pipeline with --real.</div>}
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-5 py-6 lg:px-10">
          <div className="mb-5 flex gap-1 overflow-auto lg:hidden">
            {NAV.map(({ key, label }) => (
              <button key={key} onClick={() => setPage(key)} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs ${page === key ? "bg-lens-500 text-white" : "bg-ink-850 text-ink-300"}`}>{label}</button>
            ))}
          </div>
          <header className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-white">{current.title}</h1>
            <p className="mt-1 text-sm text-ink-300">{current.sub}</p>
          </header>
          {page === "overview" && <Overview go={setPage} />}
          {page === "opportunities" && <Opportunities onTest={(s) => { setSeed(s); setPage("experiments"); }} />}
          {page === "experiments" && <Experiments seed={seed} />}
          {page === "explore" && <Explore />}
          {page === "method" && <Method />}
          <footer className="mt-10 text-center text-xs text-ink-500">Independent portfolio project inspired by public conversion-optimization work in online retail · not affiliated with any retailer</footer>
        </main>
      </div>
    </FiltersProvider>
  );
}
