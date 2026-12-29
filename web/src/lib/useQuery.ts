import { useEffect, useState } from "react";
import { tables } from "../project";
import { runQuery, type QueryResult } from "./duck";

export function useQuery(sql: string | null) {
  const [state, setState] = useState<{ sql: string | null; data: QueryResult | null; error: string | null }>({ sql: null, data: null, error: null });
  useEffect(() => {
    if (!sql) return;
    let alive = true;
    runQuery(tables, sql)
      .then((data) => alive && setState({ sql, data, error: null }))
      .catch((e) => alive && setState({ sql, data: null, error: String(e.message ?? e) }));
    return () => {
      alive = false;
    };
  }, [sql]);
  // keep showing the previous result while a new filter value loads
  return { data: state.data, error: state.error, loading: state.sql !== sql };
}

export const fmt = {
  int: (v: unknown) => (typeof v === "number" && isFinite(v) ? Math.round(v).toLocaleString() : "–"),
  pct: (v: unknown, d = 1) => (typeof v === "number" && isFinite(v) ? `${(v * 100).toFixed(d)}%` : "–"),
  pp: (v: unknown, d = 1) => (typeof v === "number" && isFinite(v) ? `${v >= 0 ? "+" : ""}${(v * 100).toFixed(d)} pts` : "–"),
  signedPct: (v: unknown, d = 1) => (typeof v === "number" && isFinite(v) ? `${v >= 0 ? "+" : ""}${(v * 100).toFixed(d)}%` : "–"),
};
