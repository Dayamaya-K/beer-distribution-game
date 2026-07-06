/* ---------------------------------------------------------------------------
 * test.mjs — correctness checks for the Beer Distribution Game simulation.
 *
 * The live engine is embedded in index.html (a single, zero-dependency file).
 * This is a faithful reference model of that engine, used to lock the core
 * invariants the game relies on:
 *   1. the chain sits in perfect equilibrium from every seat,
 *   2. the classic demand step reproduces the bullwhip (amplifying upstream),
 *   3. each bullwhip remedy provably reduces the amplification,
 *   4. the simulation never produces NaN or negative inventory.
 *
 * Run:  node test.mjs        (exit code 0 = all pass, 1 = a failure)
 * ------------------------------------------------------------------------- */

const CFG = { SHIP_DELAY: 2, ORDER_DELAY: 2, HOLDING: 0.5, BACKORDER: 1.0, INIT_INV: 12, INIT_FLOW: 4 };
const N = 4;

function buildDemand(pattern, weeks) {
  const d = [];
  for (let w = 1; w <= weeks; w++) {
    if (pattern === "stable") d.push(4);
    else d.push(w < 5 ? 4 : 8);              // "classic" step
  }
  return d;
}

function makeGame(opts) {
  const adv = Object.assign({ enabled: false, infoShare: false, fastLogistics: false, smoothing: false }, opts.adv);
  const shipDelay = adv.fastLogistics ? 1 : CFG.SHIP_DELAY;
  const orderDelay = adv.fastLogistics ? 1 : CFG.ORDER_DELAY;
  return {
    week: 0, weeks: opts.weeks, over: false, adv, shipDelay, orderDelay,
    sharedDemand: CFG.INIT_FLOW,
    demand: buildDemand(opts.demand, opts.weeks),
    inventory: Array(N).fill(CFG.INIT_INV),
    backlog: Array(N).fill(0),
    onOrder: Array(N).fill(CFG.INIT_FLOW * (shipDelay + orderDelay)),
    cost: Array(N).fill(0),
    shipQ: Array.from({ length: N }, () => Array(shipDelay).fill(CFG.INIT_FLOW)),
    orderQ: Array.from({ length: N }, () => Array(orderDelay).fill(CFG.INIT_FLOW)),
    expDemand: Array(N).fill(CFG.INIT_FLOW),
    history: { demand: [], orders: Array.from({ length: N }, () => []) },
  };
}

const isPlayer = (opts, i) => opts.role === "all" || opts.role === i;

function aiOrder(S, i) {
  const d = S.adv.infoShare ? S.sharedDemand : S.expDemand[i];
  const targetInv = CFG.INIT_INV;
  const targetSL = d * (S.shipDelay + S.orderDelay - 1);
  const invGap = targetInv - (S.inventory[i] - S.backlog[i]);
  const slGap = targetSL - S.onOrder[i];
  const aInv = S.adv.smoothing ? 0.18 : 0.30;
  const aSL = S.adv.smoothing ? 0.18 : 0.25;
  return Math.max(0, Math.round(d + aInv * invGap + aSL * slGap));
}

function step(S, opts, orders) {
  S.week++;
  const custDemand = S.demand[S.week - 1];
  const orderIn = Array(N).fill(0);
  for (let i = 0; i < N; i++) {
    const arrived = S.shipQ[i].shift();
    S.inventory[i] += arrived;
    S.onOrder[i] = Math.max(0, S.onOrder[i] - arrived);
    orderIn[i] = i === 0 ? custDemand : S.orderQ[i].shift();
  }
  for (let i = 0; i < N; i++) {
    const need = orderIn[i] + S.backlog[i];
    const ship = Math.min(S.inventory[i], need);
    S.inventory[i] -= ship;
    S.backlog[i] = need - ship;
    if (i > 0) S.shipQ[i - 1].push(ship);
  }
  for (let i = 0; i < N; i++) S.cost[i] += CFG.HOLDING * S.inventory[i] + CFG.BACKORDER * S.backlog[i];
  for (let i = 0; i < N; i++) if (!isPlayer(opts, i)) S.expDemand[i] = 0.75 * S.expDemand[i] + 0.25 * orderIn[i];
  S.sharedDemand = 0.7 * S.sharedDemand + 0.3 * custDemand;
  for (let i = 0; i < N; i++) {
    let o = isPlayer(opts, i) ? orders[i] : aiOrder(S, i);
    o = Math.max(0, Math.round(o || 0));
    S.onOrder[i] += o;
    if (i < N - 1) S.orderQ[i + 1].push(o); else S.shipQ[i].push(o);
    S.history.orders[i].push(o);
  }
  S.history.demand.push(custDemand);
  if (S.week >= S.weeks) S.over = true;
}

function run(opts, orderFn = () => [0, 0, 0, 0]) {
  const S = makeGame(opts);
  while (!S.over) step(S, opts, orderFn(S, opts));
  return S;
}

const variance = (a) => { if (!a.length) return 0; const m = a.reduce((x, y) => x + y, 0) / a.length; return a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length; };
function amplification(S) {
  const dv = variance(S.history.demand) || 1e-9;
  let amp = 1;
  for (let i = 0; i < N; i++) amp = Math.max(amp, Math.sqrt(variance(S.history.orders[i]) / dv));
  return amp;
}

/* --- tiny test harness --- */
let passed = 0, failed = 0;
function check(name, cond, detail = "") {
  if (cond) { passed++; console.log("  ✓ " + name); }
  else { failed++; console.log("  ✗ " + name + (detail ? "  — " + detail : "")); }
}

console.log("\nBeer Distribution Game — simulation checks\n");

/* 1. Equilibrium from every single seat: order 4, stable demand -> nothing moves */
console.log("Equilibrium (stable demand, order 4):");
for (const role of [0, 1, 2, 3]) {
  const S = run({ role, demand: "stable", weeks: 15 }, () => [4, 4, 4, 4]);
  const flat = S.inventory.every(v => v === 12) && S.backlog.every(v => v === 0);
  check(`seat ${role}: inventory pinned at 12, no backlog`, flat, `inv=${S.inventory} back=${S.backlog}`);
  check(`seat ${role}: cost = theoretical minimum ($90)`, Math.round(S.cost[role]) === 90, `cost=${Math.round(S.cost[role])}`);
}
{
  const S = run({ role: "all", demand: "stable", weeks: 12 }, () => [4, 4, 4, 4]);
  check("all-four: inventory pinned at 12", S.inventory.every(v => v === 12), `inv=${S.inventory}`);
}

/* 2. Classic step reproduces the bullwhip (amplifies upstream) */
console.log("\nBullwhip (classic step, hands-off chain):");
{
  const S = run({ role: "none", demand: "classic", weeks: 40 });
  const peaks = S.history.orders.map(o => Math.max(...o));
  const custPeak = Math.max(...S.history.demand);
  check("orders amplify upstream (Retailer < Factory)", peaks[0] < peaks[3], `peaks=${peaks}`);
  check("factory peak exceeds customer peak", peaks[3] > custPeak, `factory=${peaks[3]} cust=${custPeak}`);
  check("amplification > 2x", amplification(S) > 2, `amp=${amplification(S).toFixed(2)}`);
}

/* 3. Each remedy reduces the bullwhip; all three nearly eliminate it */
console.log("\nRemedies reduce the bullwhip (classic step):");
const ampFor = (adv) => amplification(run({ role: "none", demand: "classic", weeks: 40, adv: Object.assign({ enabled: true }, adv) }));
const base = ampFor({});
const info = ampFor({ infoShare: true });
const fast = ampFor({ fastLogistics: true });
const smooth = ampFor({ smoothing: true });
const all = ampFor({ infoShare: true, fastLogistics: true, smoothing: true });
check("information sharing lowers it", info < base, `${base.toFixed(2)} -> ${info.toFixed(2)}`);
check("shorter lead times lowers it", fast < base, `${base.toFixed(2)} -> ${fast.toFixed(2)}`);
check("order smoothing lowers it", smooth < base, `${base.toFixed(2)} -> ${smooth.toFixed(2)}`);
check("all three nearly eliminate it (< 1.6x)", all < 1.6, `all=${all.toFixed(2)}`);
check("info sharing is the strongest single lever", info <= fast && info <= smooth, `info=${info.toFixed(2)} fast=${fast.toFixed(2)} smooth=${smooth.toFixed(2)}`);

/* 4. Fast logistics: shorter pipeline, equilibrium still holds */
console.log("\nFast logistics (shorter lead times):");
{
  const S = run({ role: 2, demand: "stable", weeks: 15, adv: { enabled: true, fastLogistics: true } }, () => [4, 4, 4, 4]);
  check("pipelines are length 1", S.shipQ[0].length === 1 && S.orderQ[1].length === 1);
  check("supply line initialised to 8", S.onOrder[0] === 8, `onOrder=${S.onOrder[0]}`);
  check("equilibrium still holds", S.inventory.every(v => v === 12) && S.backlog.every(v => v === 0), `inv=${S.inventory}`);
}

/* 5. No NaN / no negative inventory under a reactive (bullwhip-inducing) player */
console.log("\nRobustness (reactive player, classic step):");
{
  const opts = { role: 0, demand: "classic", weeks: 52 };
  const S = makeGame(opts);
  let bad = false;
  while (!S.over) {
    const want = S.demand[S.week] !== undefined ? Math.round((S.backlog[0]) * 0.6 + (S.inventory[0] < 8 ? 5 : 0) + 4) : 4;
    step(S, opts, [want, 0, 0, 0]);
    if (S.inventory.some(v => v < 0 || Number.isNaN(v)) || S.cost.some(c => Number.isNaN(c))) bad = true;
  }
  check("no negative inventory, no NaN over 52 weeks", !bad);
}

console.log(`\n${passed} passed, ${failed} failed.\n`);
process.exit(failed ? 1 : 0);
