"""Generated clickstream in the exact file layout of the Retailrocket dataset,
so the app runs before you download anything (clearly labeled as sample).

    events.csv            timestamp (ms), visitorid, event, itemid, transactionid
    item_properties.csv   timestamp, itemid, property, value   (property 'categoryid')
    category_tree.csv     categoryid, parentid

A few behaviors are planted so every screen has something to find:
returning visitors convert better, one category loses many shoppers between
cart and purchase, and evening sessions browse more but buy less.
"""
from __future__ import annotations

import numpy as np
import pandas as pd

START = pd.Timestamp("2015-05-03")
DAYS = 138
TOP_CATEGORIES = {  # top-level category id -> (share of traffic, cart rate mult, purchase-from-cart mult)
    1: (0.24, 1.00, 1.00), 2: (0.18, 1.10, 0.55), 3: (0.15, 0.90, 1.15), 4: (0.13, 1.00, 1.00),
    5: (0.12, 1.25, 0.95), 6: (0.10, 0.80, 1.05), 7: (0.08, 1.05, 1.20),
}


def make(seed: int = 7, n_visitors: int = 90000) -> dict[str, pd.DataFrame]:
    rng = np.random.default_rng(seed)

    # category tree: 7 top-level categories, each with 6 child categories
    tree, item_cat = [], {}
    for top in TOP_CATEGORIES:
        tree.append((top, None))
        for k in range(6):
            tree.append((top * 100 + k, top))
    child_cats = [c for c, p in tree if p is not None]
    tops = np.array(list(TOP_CATEGORIES))
    top_p = np.array([v[0] for v in TOP_CATEGORIES.values()])
    items_by_top = {t: [] for t in TOP_CATEGORIES}
    for item in range(1, 4001):
        cat = int(rng.choice(child_cats))
        item_cat[item] = cat
        items_by_top[cat // 100].append(item)

    rows, txn = [], 0
    for visitor in range(n_visitors):
        n_sessions = int(rng.choice([1, 1, 1, 1, 2, 2, 3, 4]))
        first_day = int(rng.integers(0, DAYS))
        for s in range(n_sessions):
            day = min(DAYS - 1, first_day + s * int(rng.integers(1, 15)))
            hour = int(rng.choice(24, p=_hour_weights()))
            t = START + pd.Timedelta(days=day, hours=hour, minutes=int(rng.integers(0, 60)))
            top = int(rng.choice(tops, p=top_p / top_p.sum()))
            _, cart_mult, buy_mult = TOP_CATEGORIES[top]
            returning = s > 0
            evening = 18 <= hour <= 23
            n_views = int(min(25, rng.geometric(0.45 if not evening else 0.36)))
            pool = rng.choice(items_by_top[top], size=10, replace=False)  # what this shopper browses
            viewed = list(rng.choice(pool, size=n_views, replace=True))
            for item in viewed:
                rows.append((t, visitor, "view", item, None))
                t += pd.Timedelta(seconds=int(rng.integers(20, 240)))
            repeat_view = n_views >= 3 and len(set(viewed)) < n_views
            p_cart = 0.035 * cart_mult * (1.8 if returning else 1.0) * (1.9 if repeat_view else 1.0) * (0.8 if evening else 1.0)
            p_cart *= min(2.5, 1 + 0.12 * (n_views - 1))
            if rng.random() < min(p_cart, 0.6):
                item = viewed[-1]
                rows.append((t, visitor, "addtocart", item, None))
                t += pd.Timedelta(seconds=int(rng.integers(30, 600)))
                p_buy = 0.32 * buy_mult * (1.35 if returning else 1.0) * (0.75 if evening else 1.0)
                if rng.random() < min(p_buy, 0.9):
                    txn += 1
                    rows.append((t, visitor, "transaction", item, txn))

    events = pd.DataFrame(rows, columns=["ts", "visitorid", "event", "itemid", "transactionid"])
    events["timestamp"] = events["ts"].values.astype("datetime64[ms]").astype("int64")  # epoch ms, like Retailrocket
    events = events.drop(columns="ts").sort_values("timestamp", ignore_index=True)
    props = pd.DataFrame({"timestamp": int(START.value // 1_000_000), "itemid": list(item_cat),
                          "property": "categoryid", "value": [str(c) for c in item_cat.values()]})
    cats = pd.DataFrame(tree, columns=["categoryid", "parentid"])
    return {"events": events[["timestamp", "visitorid", "event", "itemid", "transactionid"]],
            "item_properties": props, "category_tree": cats}


def _hour_weights() -> np.ndarray:
    w = np.array([2, 1, 1, 1, 1, 2, 3, 5, 6, 7, 7, 7, 8, 7, 7, 7, 8, 9, 11, 12, 12, 10, 7, 4], dtype=float)
    return w / w.sum()
