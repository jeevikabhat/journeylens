// Table definitions (used to load data and to document the SQL playground)
// and the example questions that also work without an API key (src/examples.json).
import examplesJson from "./examples.json";

export interface ColumnDef { name: string; type: string; desc: string }
export interface TableDef { name: string; file: string; description: string; columns: ColumnDef[] }
export interface ChartSpec { type: "bar" | "line" | "table"; x?: string; y?: string[] }
export interface Example { q: string; sql: string; chart: ChartSpec }
export interface Measure { label: string; sql: string }
export interface Dimension { label: string; sql: string; time?: boolean }
export interface ExploreDataset { label: string; table: string; measures: Measure[]; dimensions: Dimension[] }

export const tables: TableDef[] = [
  {
    name: "funnel_cube",
    file: "funnel_cube.arrow",
    description: "Shopping sessions aggregated by day and segment, with how many reached each funnel stage",
    columns: [
      { name: "day", type: "DATE", desc: "session date" },
      { name: "visitor_type", type: "VARCHAR", desc: "'New' (first session) or 'Returning'" },
      { name: "intent", type: "VARCHAR", desc: "'High intent' (viewed the same product 2+ times) or 'Browsing'" },
      { name: "category", type: "VARCHAR", desc: "top-level category of the first product viewed" },
      { name: "daypart", type: "VARCHAR", desc: "'Morning', 'Afternoon', 'Evening' or 'Night'" },
      { name: "is_weekend", type: "BOOLEAN", desc: "Saturday or Sunday" },
      { name: "sessions", type: "INTEGER", desc: "all sessions" },
      { name: "viewed", type: "INTEGER", desc: "sessions that viewed a product (or reached a later stage)" },
      { name: "engaged", type: "INTEGER", desc: "sessions that viewed 2+ products, added to cart or purchased" },
      { name: "carted", type: "INTEGER", desc: "sessions that added to cart (or purchased, e.g. from an earlier session's cart)" },
      { name: "purchased", type: "INTEGER", desc: "sessions that purchased" },
      { name: "items_purchased", type: "INTEGER", desc: "items bought" },
    ],
  },
  {
    name: "paths",
    file: "paths.arrow",
    description: "How sessions moved through the store (e.g. '5+ products → cart → left')",
    columns: [
      { name: "path", type: "VARCHAR", desc: "journey pattern" },
      { name: "sessions", type: "INTEGER", desc: "sessions with this path" },
      { name: "purchases", type: "INTEGER", desc: "of those, sessions that purchased" },
    ],
  },
  {
    name: "experiment_daily",
    file: "experiment_daily.arrow",
    description: "SIMULATED A/B test 'one-tap checkout from cart' on real cart sessions, per day and variant",
    columns: [
      { name: "day", type: "DATE", desc: "date" },
      { name: "variant", type: "VARCHAR", desc: "'Control' or 'Treatment'" },
      { name: "sessions", type: "INTEGER", desc: "cart sessions in the test" },
      { name: "purchases", type: "INTEGER", desc: "sessions that purchased" },
    ],
  },
  {
    name: "experiment_summary",
    file: "experiment_summary.arrow",
    description: "SIMULATED A/B test totals per variant",
    columns: [
      { name: "variant", type: "VARCHAR", desc: "'Control' or 'Treatment'" },
      { name: "sessions", type: "INTEGER", desc: "cart sessions" },
      { name: "purchases", type: "INTEGER", desc: "purchases" },
      { name: "items_per_order", type: "DOUBLE", desc: "guardrail: average items per order" },
    ],
  },
];

export const examples: Example[] = examplesJson as Example[];


export const explore: ExploreDataset[] = [
  {
    label: "Shopping sessions",
    table: "funnel_cube",
    measures: [
      { label: "Conversion rate", sql: "ROUND(SUM(purchased) / SUM(sessions), 4)" },
      { label: "Add-to-cart rate", sql: "ROUND(SUM(carted) / SUM(sessions), 4)" },
      { label: "Cart-to-purchase rate", sql: "ROUND(SUM(purchased) / NULLIF(SUM(carted), 0), 4)" },
      { label: "Cart abandonment rate", sql: "ROUND(1 - SUM(purchased) / NULLIF(SUM(carted), 0), 4)" },
      { label: "Engagement rate", sql: "ROUND(SUM(engaged) / SUM(sessions), 4)" },
      { label: "Sessions", sql: "SUM(sessions)" },
      { label: "Purchases", sql: "SUM(purchased)" },
    ],
    dimensions: [
      { label: "Visitor type", sql: "visitor_type" },
      { label: "Shopping intent", sql: "intent" },
      { label: "Category", sql: "category" },
      { label: "Time of day", sql: "daypart" },
      { label: "Weekday vs weekend", sql: "CASE WHEN is_weekend THEN 'Weekend' ELSE 'Weekday' END" },
      { label: "Day of week", sql: "dayname(day)" },
      { label: "Week", sql: "strftime(DATE_TRUNC('week', day), '%Y-%m-%d')", time: true },
    ],
  },
  {
    label: "Experiment (simulated)",
    table: "experiment_daily",
    measures: [
      { label: "Conversion rate", sql: "ROUND(SUM(purchases) / SUM(sessions), 4)" },
      { label: "Sessions", sql: "SUM(sessions)" },
      { label: "Purchases", sql: "SUM(purchases)" },
    ],
    dimensions: [
      { label: "Variant", sql: "variant" },
      { label: "Day", sql: "CAST(day AS VARCHAR)", time: true },
    ],
  },
];
