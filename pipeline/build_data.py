"""Build JourneyLens data files.

    python build_data.py            # generated sample in Retailrocket layout (offline)
    python build_data.py --real     # real Retailrocket data (see fetch_real.py)

Writes small aggregated Arrow files + meta.json to ../web/public/data/.
Raw clickstream stays here; the browser only gets the funnel cube, paths and
the experiment tables, so the site stays fast even on the full dataset.
"""
from __future__ import annotations

import argparse
import json
from datetime import date
from pathlib import Path

import duckdb
import pyarrow as pa

HERE = Path(__file__).parent
OUT = HERE.parent / "web" / "public" / "data"
EXPORT = ["funnel_cube", "paths", "experiment_daily", "experiment_summary"]


def build(real: bool = False) -> dict:
    if real:
        import fetch_real
        frames = fetch_real.load()
    else:
        import sample_data
        frames = sample_data.make()

    con = duckdb.connect()
    for name, df in frames.items():
        con.register(f"raw_{name}", df)
    con.execute((HERE / "sql" / "model.sql").read_text())

    OUT.mkdir(parents=True, exist_ok=True)
    for t in EXPORT:
        tbl = con.sql(f"SELECT * FROM {t}").to_arrow_table()
        with pa.OSFile(str(OUT / f"{t}.arrow"), "wb") as sink, pa.ipc.new_stream(sink, tbl.schema) as w:
            w.write_table(tbl)
        print(f"{t:20s} {tbl.num_rows:>8,} rows")

    first, last, n_sessions = con.execute("SELECT MIN(day), MAX(day), SUM(sessions) FROM funnel_cube").fetchone()
    meta = {
        "source": "real" if real else "sample",
        "built_at": date.today().isoformat(),
        "date_range": [str(first), str(last)],
        "sessions": int(n_sessions),
        "notes": "" if real else "Clickstream is generated in the exact Retailrocket file layout.",
    }
    (OUT / "meta.json").write_text(json.dumps(meta, indent=2))
    return meta


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--real", action="store_true")
    print(build(p.parse_args().real))
