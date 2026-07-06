# 🍺 The Beer Distribution Game (single player)

![The Beer Distribution Game](og-image.jpg)

A self-contained browser version of MIT's classic **Beer Game** — the
simulation that reveals the **bullwhip effect**: how a tiny change in customer
demand turns into wild swings in orders as it travels up a supply chain.

**▶ [Play it in your browser](https://dayamaya-k.github.io/beer-distribution-game/)**

You run one link in a four-stage chain:

```
Customers → Retailer → Wholesaler → Distributor → Factory → Brewery
            └──────── orders flow upstream (→) ──────────┘
            └──────── beer flows downstream (←), with delays ┘
```

The links you don't play are run by the computer, using the classic
**anchor-and-adjust** ordering rule — the same behavior that produces the bullwhip
in real chains.

## How to play

Each week, in order:

1. 📥 **Shipments arrive** from upstream into your inventory (2-week shipping delay).
2. 🧾 **You receive an order** from downstream — fill it from stock; whatever you
   can't fill becomes **backlog** (you still owe it).
3. 💸 **Costs are charged:** **$0.50**/unit in inventory, **$1.00**/unit of backlog, per week.
4. 📤 **You place an order** to your supplier (2-week order delay before they see it).

**Goal:** keep your total cost as low as possible over the season.

**The catch — the supply line.** Beer you've already ordered is still in the
pipeline (shown as *Pipeline* on each station). The single biggest mistake
players make is forgetting it: they panic over backlog, over-order, get flooded
weeks later, then slam the brakes — and that over-reaction, amplified at every
stage, *is* the bullwhip. Order to demand and trust your pipeline.

## Options

- **Role:** Retailer, Wholesaler, Distributor, Factory, or play **all four** at once.
- **Demand pattern:** Classic step (4 → 8), Stable (always 4), or Random.
- **Length:** 20, 30, or 52 weeks.
- **Advanced mode:** roll out the classic bullwhip remedies (see below).

## Advanced mode — bullwhip remedies

Flip on **Advanced** at the welcome screen to apply the classic, well-studied
cures for the bullwhip, then watch it shrink:

- 📡 **Information sharing** — the whole chain sees real point-of-sale demand, so
  upstream stages stop forecasting off distorted orders. (Strongest single lever.)
- 🚚 **Shorter lead times** — halve ordering & shipping delays, so there's less in
  the pipeline to overshoot.
- 📉 **Order smoothing** — the chain orders to demand and trusts its supply line
  instead of over-reacting (you also get a 💡 *suggested order* coach).

The end-of-season screen runs a hands-off chain on your exact demand and reports
the bullwhip **with vs. without** your chosen remedies (e.g. *6.0× → 1.3×*), so
the lessons are quantified, not just asserted.

## Score history

Every completed season is saved in your browser (`localStorage`), so you can
compare how different settings do. Open **📊 Scores** (header, welcome screen, or
the end-of-season screen) to see every run — role, demand, length, any remedies,
your cost, chain cost, and bullwhip — with ⭐ marking your best (lowest cost per
week). Clear the history anytime. Nothing leaves the browser; each device keeps
its own list.

## Fog of war (it's how the real game works)

You only see **your own station** and the orders your direct customer places.
Other stations' stock, costs, and orders — and the true end-customer demand
(unless you're the Retailer) — stay hidden, shown as `?` / 🔒, until the season
ends. Then **everything is revealed at once**: all four order lines and real
demand snap onto the chart, and you finally see the whole bullwhip. Being in the
dark is exactly *why* upstream players over-react — that's the lesson.
(Playing **All four** shows everything live, since you control the whole chain.)

## What you'll see

- An animated **3D supply-chain diorama**: warehouses in perspective, trucks
  driving deliveries downstream, customers walking up to the store, and order
  tickets flying back upstream. Each week plays out as a ~2-second sequence —
  receive → fill → order. (Numbers on stations/trucks you can't see read `?`.)
- Your station's stock, backlog, incoming demand, pipeline, and cost — plus the
  shipments/orders in transit on the links that touch you.
- **Orders chart** — during play, your orders vs. the demand you receive; at the
  end, the full chain's bullwhip.
- **Net-inventory chart** — stock above zero, backlog below.
- An end-of-season summary with your cost, the whole chain's cost, and the
  bullwhip amplification factor.

## How it works (design decisions)

A few choices worth calling out:

- **Single file, zero dependencies, no build step.** The whole game — engine, 3D
  scene, charts, UI — lives in one `index.html` (vanilla HTML/CSS/JS). It runs by
  double-clicking the file or from any static host, works offline, and has nothing
  to install or break. The "3D" is pure CSS transforms; charts are hand-rolled SVG;
  animations use the Web Animations API. The trade-off — a larger single file
  instead of modules — is deliberate: maximum portability and longevity for a toy
  that should still run in ten years.
- **A real discrete-event simulation, not scripted numbers.** Each week runs the
  classic Beer Game sequence — receive shipments → fill demand (shortfalls become
  backlog) → charge holding/backorder costs → place orders — across order and
  shipping pipelines. The model starts in **exact equilibrium** (12 in stock, a
  steady 4 flowing through every pipeline slot), so it's provably stable until the
  demand shock; everything after is real dynamics, not animation.
- **Equilibrium proof caught a real bug.** The ordering rule's order-up-to target read the
  supply line *after* the weekly delivery had landed, so it perpetually ordered one
  unit too many and drifted upward. Targeting the pipeline level *as measured at
  ordering time* (`d·(leadTime − 1)`) fixed it — now every seat holds dead-flat
  equilibrium and pays the theoretical minimum cost. ([test.mjs](test.mjs) locks
  this in.)
- **Fog of war = the actual lesson.** You only see your own station and the orders
  your direct customer places; everyone else's numbers (and true end-customer
  demand, unless you're the Retailer) are hidden until the season-end reveal. Being
  blind to real demand is *why* upstream players over-react — so the game enforces
  it rather than narrating it.
- **The "remedies" baseline reuses the live engine.** Advanced mode's before/after
  ("bullwhip 6.0× → 1.3×") runs a hands-off chain on your exact demand by swapping
  the global state and stepping the *same* simulation functions — so the comparison
  can never drift from real play. Random demand uses a seeded generator so a run is
  reproducible within a game.