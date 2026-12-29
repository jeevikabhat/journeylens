// SQL used across pages, kept in one place so each definition is easy to explain.

export const totalsSql = (where: string) => `
  SELECT SUM(sessions) AS sessions, SUM(viewed) AS viewed, SUM(engaged) AS engaged,
         SUM(carted) AS carted, SUM(purchased) AS purchased,
         COUNT(DISTINCT day) AS days, MIN(day) AS first_day, MAX(day) AS last_day
  FROM funnel_cube ${where}`;

export const weeklySql = (where: string) => `
  SELECT strftime(DATE_TRUNC('week', day), '%Y-%m-%d') AS week,
         ROUND(SUM(purchased) / SUM(sessions), 5) AS conversion_rate,
         ROUND(SUM(carted) / SUM(sessions), 5) AS cart_rate
  FROM funnel_cube ${where} GROUP BY 1 ORDER BY 1`;

export const segmentCompareSql = (where: string, dim: string) => `
  SELECT ${dim} AS segment,
         ROUND(SUM(carted) / SUM(sessions), 5) AS cart_rate,
         ROUND(SUM(purchased) / NULLIF(SUM(carted), 0), 5) AS cart_to_purchase_rate
  FROM funnel_cube ${where} GROUP BY 1 ORDER BY 1`;

/** Segment types a PM can slice by: label, SQL expression for the segment name. */
export const DIMENSIONS: { key: string; label: string; expr: string }[] = [
  { key: "visitor_type", label: "Visitor type", expr: "visitor_type" },
  { key: "intent", label: "Shopping intent", expr: "intent" },
  { key: "category", label: "Category", expr: "category" },
  { key: "daypart", label: "Time of day", expr: "daypart" },
  { key: "day_type", label: "Weekday vs weekend", expr: "CASE WHEN is_weekend THEN 'Weekend' ELSE 'Weekday' END" },
];

/**
 * Opportunity sizing. For each segment and each step:
 *   orders gained per month = shoppers reaching the step
 *                             x gap to the site-wide rate at that step
 *                             x share of them who would go on to buy
 *                             x 30 / days in the period
 * "If this segment converted like the average shopper at this step, how many
 * more orders would we get each month?"
 */
export function opportunitiesSql(where: string, dims = DIMENSIONS, minSessions = 300): string {
  const segs = dims
    .map((d) => `SELECT '${d.label}' AS dimension, CAST(${d.expr} AS VARCHAR) AS segment, SUM(sessions) AS s, SUM(carted) AS c, SUM(purchased) AS p FROM f GROUP BY 2`)
    .join(" UNION ALL ");
  return `
    WITH f AS (SELECT * FROM funnel_cube ${where}),
    site AS (SELECT SUM(carted) / SUM(sessions) AS cart_rate,
                    SUM(purchased) / NULLIF(SUM(carted), 0) AS buy_rate,
                    COUNT(DISTINCT day) AS days FROM f),
    seg AS (${segs}),
    steps AS (
      SELECT dimension, segment, s AS sessions, s AS reached, site.days, 'View → add to cart' AS step,
             c / s AS current_rate, site.cart_rate AS site_rate,
             GREATEST(site.cart_rate - c / s, 0) * s * COALESCE(p / NULLIF(c, 0), site.buy_rate) * 30.0 / site.days AS monthly_orders_gained
      FROM seg, site WHERE s >= ${minSessions}
      UNION ALL
      SELECT dimension, segment, s, c, site.days, 'Cart → purchase',
             p / NULLIF(c, 0), site.buy_rate,
             GREATEST(site.buy_rate - p / NULLIF(c, 0), 0) * c * 30.0 / site.days
      FROM seg, site WHERE s >= ${minSessions} AND c >= 30
    )
    SELECT dimension, segment, step, sessions, reached, days, current_rate, site_rate, ROUND(monthly_orders_gained, 1) AS monthly_orders_gained
    FROM steps WHERE monthly_orders_gained > 0
    ORDER BY monthly_orders_gained DESC`;
}
