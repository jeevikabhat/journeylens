// Global filters shared by every page. Each filter becomes part of a SQL
// WHERE clause on funnel_cube, so every chart answers the same question.
import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

export interface Filters {
  range: "all" | "30" | "60";
  visitorType: "All" | "New" | "Returning";
  category: string; // "All" or a category name
  dayType: "All" | "Weekday" | "Weekend";
}

const DEFAULT: Filters = { range: "all", visitorType: "All", category: "All", dayType: "All" };

const Ctx = createContext<{ filters: Filters; set: (f: Partial<Filters>) => void; where: string } | null>(null);

export function whereClause(f: Filters): string {
  const parts: string[] = [];
  if (f.range !== "all") parts.push(`day > (SELECT MAX(day) FROM funnel_cube) - INTERVAL ${Number(f.range)} DAY`);
  if (f.visitorType !== "All") parts.push(`visitor_type = '${f.visitorType}'`);
  if (f.category !== "All") parts.push(`category = '${f.category.replace(/'/g, "''")}'`);
  if (f.dayType !== "All") parts.push(f.dayType === "Weekend" ? "is_weekend" : "NOT is_weekend");
  return parts.length ? `WHERE ${parts.join(" AND ")}` : "";
}

export function FiltersProvider({ children }: { children: ReactNode }) {
  const [filters, setFilters] = useState<Filters>(DEFAULT);
  const value = useMemo(
    () => ({ filters, set: (f: Partial<Filters>) => setFilters((x) => ({ ...x, ...f })), where: whereClause(filters) }),
    [filters]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFilters() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useFilters outside FiltersProvider");
  return v;
}
