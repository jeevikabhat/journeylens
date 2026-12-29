// Builds the SQL for the question builder. Pure function, so it can be tested.
import type { ChartSpec, ExploreDataset } from "../project";

export const alias = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");

export function buildSql(ds: ExploreDataset, measureIdx: number[], dimIdx: number): { sql: string; chart: ChartSpec } {
  const dim = ds.dimensions[dimIdx];
  const ms = measureIdx.map((i) => ds.measures[i]);
  const dimAlias = alias(dim.label);
  const cols = ms.map((m) => `${m.sql} AS ${alias(m.label)}`).join(",\n       ");
  const order = dim.time ? "1" : `${alias(ms[0].label)} DESC`;
  const sql = `SELECT ${dim.sql} AS ${dimAlias},\n       ${cols}\nFROM ${ds.table}\nGROUP BY 1\nORDER BY ${order}\nLIMIT ${dim.time ? 500 : 25}`;
  return { sql, chart: { type: dim.time ? "line" : "bar", x: dimAlias, y: ms.map((m) => alias(m.label)) } };
}
