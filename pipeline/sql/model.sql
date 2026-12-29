-- JourneyLens model. Inputs registered by build_data.py:
--   raw_events (timestamp ms, visitorid, event, itemid, transactionid)
--   raw_item_properties (itemid, property, value)  -- property = 'categoryid'
--   raw_category_tree (categoryid, parentid)

-- 1. Events with real timestamps
CREATE OR REPLACE TABLE events AS
SELECT
    make_timestamp(CAST(timestamp AS BIGINT) * 1000)  AS ts,      -- ms -> microseconds
    CAST(visitorid AS BIGINT)                         AS visitor_id,
    event,
    CAST(itemid AS BIGINT)                            AS item_id
FROM raw_events;

-- 2. Every item's top-level category (walk up the category tree)
CREATE OR REPLACE TABLE item_category AS
WITH RECURSIVE climb AS (
    SELECT CAST(categoryid AS BIGINT) AS categoryid, CAST(categoryid AS BIGINT) AS ancestor,
           TRY_CAST(parentid AS BIGINT) AS parent, 0 AS depth
    FROM raw_category_tree
    UNION ALL
    SELECT c.categoryid, t.categoryid, TRY_CAST(t.parentid AS BIGINT), c.depth + 1
    FROM climb c JOIN raw_category_tree t ON CAST(t.categoryid AS BIGINT) = c.parent
    WHERE c.depth < 10
),
roots AS (SELECT categoryid, ancestor AS top_category FROM climb WHERE parent IS NULL)
SELECT CAST(p.itemid AS BIGINT) AS item_id,
       COALESCE('Category ' || CAST(r.top_category AS VARCHAR), 'Unknown') AS category
FROM raw_item_properties p
LEFT JOIN roots r ON r.categoryid = TRY_CAST(p.value AS BIGINT)
WHERE p.property = 'categoryid';

-- 3. Sessions: a new session starts after 30 minutes of inactivity
CREATE OR REPLACE TABLE session_events AS
WITH gaps AS (
    SELECT *,
           CASE WHEN ts - LAG(ts) OVER (PARTITION BY visitor_id ORDER BY ts) > INTERVAL 30 MINUTE
                  OR LAG(ts) OVER (PARTITION BY visitor_id ORDER BY ts) IS NULL THEN 1 ELSE 0 END AS new_session
    FROM events
)
SELECT *,
       SUM(new_session) OVER (PARTITION BY visitor_id ORDER BY ts ROWS UNBOUNDED PRECEDING) AS session_number
FROM gaps;

CREATE OR REPLACE TABLE sessions AS
WITH per_item AS (
    SELECT visitor_id, session_number, item_id, COUNT(*) FILTER (WHERE event = 'view') AS item_views
    FROM session_events GROUP BY ALL
),
first_item AS (
    SELECT visitor_id, session_number, arg_min(item_id, ts) AS first_item
    FROM session_events GROUP BY ALL
)
SELECT
    s.visitor_id,
    s.session_number,
    MIN(s.ts)                                                        AS started_at,
    CAST(MIN(s.ts) AS DATE)                                          AS day,
    CASE WHEN HOUR(MIN(s.ts)) BETWEEN 6 AND 11 THEN 'Morning'
         WHEN HOUR(MIN(s.ts)) BETWEEN 12 AND 17 THEN 'Afternoon'
         WHEN HOUR(MIN(s.ts)) BETWEEN 18 AND 23 THEN 'Evening'
         ELSE 'Night' END                                            AS daypart,
    CASE WHEN s.session_number = 1 THEN 'New' ELSE 'Returning' END   AS visitor_type,
    COUNT(*) FILTER (WHERE s.event = 'view')                         AS views,
    COUNT(*) FILTER (WHERE s.event = 'addtocart') > 0                AS carted,
    COUNT(*) FILTER (WHERE s.event = 'transaction') > 0              AS purchased,
    COUNT(*) FILTER (WHERE s.event = 'transaction')                  AS items_purchased,
    ANY_VALUE(COALESCE(c.category, 'Unknown'))                       AS category
FROM session_events s
JOIN first_item f USING (visitor_id, session_number)
LEFT JOIN item_category c ON c.item_id = f.first_item
GROUP BY s.visitor_id, s.session_number;

-- Intent: did the shopper come back to the same product within the session?
CREATE OR REPLACE TABLE sessions AS
SELECT s.*,
       CASE WHEN COALESCE(m.max_item_views, 0) >= 2 THEN 'High intent' ELSE 'Browsing' END AS intent
FROM sessions s
LEFT JOIN (
    SELECT visitor_id, session_number, MAX(n) AS max_item_views
    FROM (SELECT visitor_id, session_number, item_id, COUNT(*) AS n
          FROM session_events WHERE event = 'view' GROUP BY ALL)
    GROUP BY ALL
) m USING (visitor_id, session_number);

-- 4. Funnel cube (what the dashboard queries). Stages:
--    viewed a product -> engaged (2+ product views) -> added to cart -> purchased
--    Reaching a later stage counts as passing the earlier ones. In the real data some
--    sessions buy with no cart event (carted in an earlier session, or never logged)
--    or start at the cart with no view event. `sessions` keeps the raw events.
CREATE OR REPLACE TABLE funnel_cube AS
SELECT
    day, visitor_type, intent, category, daypart,
    DAYOFWEEK(day) IN (0, 6)                                              AS is_weekend,
    CAST(COUNT(*) AS INTEGER)                                             AS sessions,
    CAST(COUNT(*) FILTER (WHERE views >= 1 OR carted OR purchased) AS INTEGER) AS viewed,
    CAST(COUNT(*) FILTER (WHERE views >= 2 OR carted OR purchased) AS INTEGER) AS engaged,
    CAST(COUNT(*) FILTER (WHERE carted OR purchased) AS INTEGER)          AS carted,
    CAST(COUNT(*) FILTER (WHERE purchased) AS INTEGER)                    AS purchased,
    CAST(SUM(items_purchased) AS INTEGER)                                 AS items_purchased
FROM sessions
GROUP BY ALL;

-- 5. Journey paths: the same outcome can hide very different journeys
CREATE OR REPLACE TABLE paths AS
SELECT
    CASE WHEN views <= 1 THEN '1 product' WHEN views <= 4 THEN '2–4 products' ELSE '5+ products' END
      || CASE WHEN carted THEN ' → cart' ELSE '' END
      || CASE WHEN purchased THEN ' → purchase' ELSE ' → left' END       AS path,
    CAST(COUNT(*) AS INTEGER)                                             AS sessions,
    CAST(COUNT(*) FILTER (WHERE purchased) AS INTEGER)                    AS purchases
FROM sessions
GROUP BY 1;

-- 6. Experiment (SIMULATED): "one-tap checkout from cart".
--    Real cart sessions from the last 28 days are split 50/50 by a hash of
--    the session id. Control keeps its real outcome; in treatment a planted
--    +12% relative lift is applied. Labeled simulated everywhere in the app.
CREATE OR REPLACE TABLE experiment_sessions AS
WITH eligible AS (
    SELECT *, visitor_id || '-' || session_number AS session_key
    FROM sessions
    WHERE carted AND day > (SELECT MAX(day) FROM sessions) - INTERVAL 28 DAY
),
base AS (SELECT AVG(CAST(purchased AS DOUBLE)) AS p FROM eligible)
SELECT
    e.day,
    CASE WHEN hash(e.session_key) % 2 = 0 THEN 'Control' ELSE 'Treatment' END AS variant,
    CASE WHEN hash(e.session_key) % 2 = 1 AND NOT e.purchased
              AND (hash(e.session_key || 'lift') % 10000) / 10000.0 < 0.12 * b.p / (1 - b.p)
         THEN TRUE ELSE e.purchased END                                    AS purchased,
    GREATEST(e.items_purchased, 1)                                         AS items_if_purchased
FROM eligible e CROSS JOIN base b;

CREATE OR REPLACE TABLE experiment_daily AS
SELECT day, variant,
       CAST(COUNT(*) AS INTEGER)                          AS sessions,
       CAST(COUNT(*) FILTER (WHERE purchased) AS INTEGER) AS purchases
FROM experiment_sessions GROUP BY ALL;

CREATE OR REPLACE TABLE experiment_summary AS
SELECT variant,
       CAST(COUNT(*) AS INTEGER)                                        AS sessions,
       CAST(COUNT(*) FILTER (WHERE purchased) AS INTEGER)               AS purchases,
       ROUND(AVG(items_if_purchased) FILTER (WHERE purchased), 3)       AS items_per_order
FROM experiment_sessions GROUP BY variant ORDER BY variant;
