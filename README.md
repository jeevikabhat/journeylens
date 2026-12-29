# JourneyLens: Conversion & Experimentation Analytics

**Find where online shoppers drop out, size which fix is worth the most, and prove whether the fix worked.**

JourneyLens is a product analytics app built on real e-commerce clickstream data (Retailrocket). It takes a product team through the full loop: **measure → diagnose → prioritize → test → decide**. A no-code question builder and SQL playground answer follow-up questions, and one click writes a one-page PM brief from the computed numbers. It runs as a free static site: no server, no API key.

**[Open the live app](https://journeylens-analytics.vercel.app)**

![Overview](docs/overview.png)

---

## What it does

Online stores lose most shoppers between looking and buying. JourneyLens shows **where** they drop out, **who** drops out most, **which fix is worth the most** in orders per month, and **whether a fix actually worked**, using A/B test statistics. It's built on 2.7 million real clickstream events, and anyone can explore it without code or generate a one-page PM brief in one click.

## Why this problem

Most visits to an online store end without an order. In this dataset, only 0.8% of 1.76 million sessions include a purchase, and 88% of engaged shoppers leave without adding anything to the cart. A conversion rate alone doesn't say where to act. A team also needs to know which step loses shoppers, which group is affected, how many orders a fix could be worth, and whether a change really worked. JourneyLens answers those questions in one place.

## The product (PM) angle

JourneyLens isn't a reporting dashboard. Every screen ends in a decision:

| Question a PM asks | Where it's answered | Decision it supports |
| --- | --- | --- |
| What's happening? | Overview funnel + "So what?" box | Which step to focus on |
| Who is it happening to? | Segments, journey paths | Discovery problem or checkout problem? |
| What's worth fixing first? | Opportunity board (orders per month) | Roadmap priority |
| How do we know a fix works? | Experiment planner | Test size, length, metric, guardrail |
| Did it work? | Result reader | Ship / don't ship / keep testing |
| How do I tell the team? | One-click PM brief | Problem → evidence → hypothesis → test → next step |
| Can others answer their own questions? | No-code question builder + SQL playground | Self-serve analytics |

## How each number is calculated

| Term | Definition |
| --- | --- |
| Session | One visitor's activity until 30 minutes pass with no activity |
| Funnel | Viewed a product → engaged (2+ products or a cart add) → added to cart → purchased. Reaching a later stage counts as passing the earlier ones (some real purchases have no cart event in the same session) |
| Conversion rate | Sessions with a purchase ÷ all sessions |
| Cart abandonment | 1 − purchases ÷ cart sessions |
| High intent | Looked at the same product 2+ times in one session |
| Opportunity size | Shoppers reaching the step × gap to the average rate × share who go on to buy, per month |
| Sample size | Two-proportion power calculation (95% confidence, 80% power) |
| Test result | Two-proportion z-test, 95% CI, sample-ratio-mismatch check, guardrail (items per order) |

The statistics are checked against `statsmodels` (same z and p-value).

## Data, and what's real

- **Clickstream (real):** [Retailrocket e-commerce dataset](https://www.kaggle.com/datasets/retailrocket/ecommerce-dataset): about 2.7M anonymized views, add-to-cart events and purchases from an online store, May to September 2015.
- **Experiment (simulated):** the dataset has no A/B tests. Real cart sessions are split 50/50 and a lift is planted in treatment so the analysis can be shown. It's labeled "Simulated" everywhere in the app.
- **Not invented:** device type, traffic source and checkout sub-steps aren't in the data, so JourneyLens doesn't fake them.

The repo ships with the **real data, already aggregated** in `web/public/data`, so the app runs immediately. The raw files aren't included; `--real` (below) rebuilds from them, and without that flag the pipeline writes a generated sample instead. The aggregated files are adapted from the Retailrocket dataset and shared under its licence, [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/).

## Stack

- **Frontend:** React 19, TypeScript 7, Vite 8, Tailwind CSS v4, Recharts 3, lucide icons
- **In-browser analytics:** DuckDB-WASM (SQL runs in the browser, no database server)
- **Data pipeline:** Python + DuckDB (sessionization with window functions), Arrow files, `uv` supported
- **Self-serve:** a question builder that writes SQL from dropdowns, a SQL playground, and a PM brief generated from computed metrics. No paid API; the app is a free static site.
- **Tests:** pytest for the SQL model, sessionization and every example query; TypeScript type-checking on build

## Run it

```bash
# 1. Data
cd pipeline
pip install -r requirements.txt        # or: uv sync
python build_data.py                   # generated sample (offline)
python build_data.py --real            # real Retailrocket data, see fetch_real.py for the 1-step download
pytest -q

# 2. App
cd ../web
npm install
npm run dev                            # http://localhost:5173
```

## Deploy (free)

Vercel → New Project → import the repo → **Root Directory = `web`** → Deploy. No API key, no server, no cost.
