"""Load the real Retailrocket e-commerce dataset (Kaggle: retailrocket/ecommerce-dataset).

Download once, either way:
  A) Kaggle CLI:  pip install kaggle  (API token in ~/.kaggle/kaggle.json)
                  kaggle datasets download -d retailrocket/ecommerce-dataset -p data/raw --unzip
  B) By hand: download the zip from the Kaggle page and unzip it into pipeline/data/raw/

Expected files: events.csv, item_properties_part1.csv, item_properties_part2.csv, category_tree.csv
"""
from __future__ import annotations

from pathlib import Path

import duckdb
import pandas as pd

RAW = Path(__file__).parent / "data" / "raw"


def load() -> dict[str, pd.DataFrame]:
    needed = ["events.csv", "item_properties_part1.csv", "item_properties_part2.csv", "category_tree.csv"]
    missing = [f for f in needed if not (RAW / f).exists()]
    if missing:
        raise RuntimeError(f"Missing {missing} in {RAW}. See the download steps at the top of fetch_real.py.")
    con = duckdb.connect()
    events = con.sql(f"SELECT * FROM read_csv_auto('{RAW / 'events.csv'}')").df()
    # item properties are ~20M rows; keep only the category, latest value per item
    props = con.sql(f"""
        SELECT itemid, arg_max(value, timestamp) AS value, 'categoryid' AS property, MAX(timestamp) AS timestamp
        FROM read_csv_auto(['{RAW / 'item_properties_part1.csv'}', '{RAW / 'item_properties_part2.csv'}'], all_varchar = true)
        WHERE property = 'categoryid'
        GROUP BY itemid""").df()
    props["itemid"] = props["itemid"].astype("int64")
    cats = pd.read_csv(RAW / "category_tree.csv")
    return {"events": events, "item_properties": props, "category_tree": cats}
