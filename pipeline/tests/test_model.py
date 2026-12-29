import json
from pathlib import Path

import duckdb
import pyarrow as pa
import pytest

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "web" / "public" / "data"
EXAMPLES = json.loads((ROOT / "web" / "src" / "examples.json").read_text())


@pytest.fixture(scope="module")
def con():
    c = duckdb.connect()
    for f in DATA.glob("*.arrow"):
        with pa.OSFile(str(f), "rb") as src:
            c.register(f.stem, pa.ipc.open_stream(src).read_all())
    return c


def test_funnel_never_grows(con):
    bad = con.execute("SELECT COUNT(*) FROM funnel_cube WHERE NOT (sessions >= viewed AND viewed >= engaged AND engaged >= carted AND carted >= purchased)").fetchone()[0]
    assert bad == 0


def test_paths_add_up_to_sessions(con):
    a = con.execute("SELECT SUM(sessions) FROM paths").fetchone()[0]
    b = con.execute("SELECT SUM(sessions) FROM funnel_cube").fetchone()[0]
    assert a == b


def test_experiment_split_is_roughly_even(con):
    c, t = [r[0] for r in con.execute("SELECT sessions FROM experiment_summary ORDER BY variant").fetchall()]
    assert abs(c - t) / (c + t) < 0.05


def test_experiment_daily_matches_summary(con):
    assert con.execute("SELECT SUM(sessions) FROM experiment_daily").fetchone()[0] == con.execute("SELECT SUM(sessions) FROM experiment_summary").fetchone()[0]


@pytest.mark.parametrize("ex", EXAMPLES, ids=lambda e: e["q"][:40])
def test_example_questions_run(con, ex):
    res = con.execute(ex["sql"])
    cols = [d[0] for d in res.description]
    assert res.fetchall()
    if ex["chart"]["type"] != "table":
        assert ex["chart"]["x"] in cols and all(y in cols for y in ex["chart"]["y"])


def test_sessionization_splits_on_30_minute_gap():
    con = duckdb.connect()
    ms = lambda minutes: 1_430_000_000_000 + minutes * 60_000
    import pandas as pd
    con.register("raw_events", pd.DataFrame({
        "timestamp": [ms(0), ms(10), ms(50), ms(55)], "visitorid": [1, 1, 1, 1],
        "event": ["view", "addtocart", "view", "transaction"], "itemid": [5, 5, 6, 6], "transactionid": [None, None, None, 1]}))
    con.register("raw_item_properties", pd.DataFrame({"timestamp": [0, 0], "itemid": [5, 6], "property": ["categoryid"] * 2, "value": ["10", "10"]}))
    con.register("raw_category_tree", pd.DataFrame({"categoryid": [10], "parentid": [None]}))
    con.execute((ROOT / "pipeline" / "sql" / "model.sql").read_text())
    rows = con.execute("SELECT session_number, visitor_type, carted, purchased FROM sessions ORDER BY 1").fetchall()
    assert rows == [(1, "New", True, False), (2, "Returning", False, True)]
    # Session 2 buys without a cart event: the funnel still counts it at every earlier stage
    funnel = con.execute("SELECT visitor_type, viewed, engaged, carted, purchased FROM funnel_cube ORDER BY 1").fetchall()
    assert funnel == [("New", 1, 1, 1, 0), ("Returning", 1, 1, 1, 1)]
