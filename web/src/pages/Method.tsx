import type { ReactNode } from "react";
import { Panel } from "../components/ui";

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-t border-ink-800 py-3 sm:grid-cols-3">
      <div className="font-medium text-white">{term}</div>
      <div className="text-sm text-slate-300 sm:col-span-2">{children}</div>
    </div>
  );
}

export function Method() {
  return (
    <div className="grid max-w-5xl gap-5">
      <Panel title="The 30-second explanation">
        <p className="text-[15px] leading-relaxed text-slate-200">
          Online stores lose most shoppers between looking and buying. JourneyLens shows <b className="text-white">where</b> they drop out (the funnel),{" "}
          <b className="text-white">who</b> drops out most (segments), <b className="text-white">which fix is worth the most</b> (opportunities sized in orders per month), and{" "}
          <b className="text-white">whether a fix actually worked</b> (A/B test analysis). A no-code question builder and a SQL playground answer follow-up questions, and one click writes a
          one-page PM brief from the computed numbers.
        </p>
      </Panel>

      <Panel title="The product loop it supports">
        <ol className="grid gap-3 sm:grid-cols-5">
          {[["1. Measure", "Funnel and trends"], ["2. Diagnose", "Segments and journey paths"], ["3. Prioritize", "Opportunities in orders per month"], ["4. Test", "Size and read an A/B test"], ["5. Decide", "Ship, don't ship, keep testing"]].map(([a, b]) => (
            <li key={a} className="rounded-xl bg-ink-850 p-3"><div className="font-semibold text-lens-400">{a}</div><div className="text-sm text-slate-300">{b}</div></li>
          ))}
        </ol>
      </Panel>

      <Panel title="How each number is calculated">
        <Row term="Session">All of one visitor's activity until 30 minutes pass with no activity (the industry-standard definition).</Row>
        <Row term="Funnel stages">Viewed a product → engaged (viewed 2+ products or added to cart) → added to cart → purchased. Reaching a later stage counts as passing the earlier ones, because some real purchases have no cart event in the same session.</Row>
        <Row term="Conversion rate">Sessions with a purchase ÷ all sessions.</Row>
        <Row term="Cart abandonment">1 − (sessions that purchased ÷ sessions that added to cart).</Row>
        <Row term="New vs returning">A visitor's first session is "new"; later ones are "returning".</Row>
        <Row term="High intent">The shopper looked at the same product two or more times in one session.</Row>
        <Row term="Opportunity size">Shoppers reaching a step × gap to the average rate × share who go on to buy, per month. "If this segment converted like the average shopper, how many more orders would we get?"</Row>
        <Row term="Sample size">Two-proportion power calculation at 95% confidence and 80% power.</Row>
        <Row term="Test result">Two-proportion z-test, 95% confidence interval of the difference, a sample-ratio-mismatch check, and a guardrail (items per order).</Row>
      </Panel>

      <Panel title="Data, and what's real">
        <Row term="Clickstream">Retailrocket e-commerce dataset (Kaggle): real, anonymized product views, add-to-cart events and purchases from an online store over about 4.5 months in 2015.</Row>
        <Row term="Data licence">
          <a className="text-lens-400 underline hover:text-lens-300" href="https://www.kaggle.com/datasets/retailrocket/ecommerce-dataset" target="_blank" rel="noreferrer">Retailrocket e-commerce dataset</a>, used under{" "}
          <a className="text-lens-400 underline hover:text-lens-300" href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a> (non-commercial). Changes: events were grouped into sessions and
          aggregated, and the simulated experiment was added. The aggregated data files on this site are shared under the same licence.
        </Row>
        <Row term="Experiment">Simulated. Real cart sessions are split 50/50 and a lift is planted in the treatment group, so the analysis method can be demonstrated. The dataset contains no real A/B test.</Row>
        <Row term="Not included">Device type, traffic source and checkout sub-steps aren't in the dataset, so JourneyLens doesn't invent them.</Row>
      </Panel>

      <Panel title="Stack">
        <p className="text-sm text-slate-300">
          Python + DuckDB pipeline (SQL sessionization with window functions) → Arrow files → React 19 + TypeScript + Tailwind CSS v4 + Recharts, with DuckDB-WASM running SQL in the
          browser. The question builder writes SQL from dropdown choices, and the PM brief is generated from computed metrics. No database
          server, no paid API: the whole app is a free static site.
        </p>
      </Panel>
    </div>
  );
}
