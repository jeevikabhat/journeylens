// Statistics for the Experiment Lab, written out so each step can be explained.

// Standard normal CDF (Abramowitz-Stegun approximation, error < 1e-7)
export function normCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - p : p;
}

// Inverse normal CDF (Acklam's algorithm)
export function normInv(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425, hi = 1 - lo;
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > hi) return -normInv(1 - p);
  const q = p - 0.5, r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
    (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/** Visitors needed per variant to detect a relative lift `mde` on baseline `p` (two-sided). */
export function sampleSizePerVariant(p: number, mde: number, alpha = 0.05, power = 0.8): number {
  const p2 = p * (1 + mde);
  const za = normInv(1 - alpha / 2), zb = normInv(power);
  const pbar = (p + p2) / 2;
  const n = (za * Math.sqrt(2 * pbar * (1 - pbar)) + zb * Math.sqrt(p * (1 - p) + p2 * (1 - p2))) ** 2 / (p2 - p) ** 2;
  return Math.ceil(n);
}

export interface TestResult {
  pControl: number;
  pTreatment: number;
  absLift: number; // percentage points as a fraction
  relLift: number;
  ciLow: number; // 95% CI of the absolute difference
  ciHigh: number;
  z: number;
  pValue: number;
  srmPValue: number; // sample ratio mismatch check (expected 50/50 split)
}

/** Two-proportion z-test with a 95% confidence interval and an SRM check. */
export function twoProportionTest(nC: number, xC: number, nT: number, xT: number): TestResult {
  const pC = xC / nC, pT = xT / nT;
  const pooled = (xC + xT) / (nC + nT);
  const sePooled = Math.sqrt(pooled * (1 - pooled) * (1 / nC + 1 / nT));
  const z = (pT - pC) / sePooled;
  const pValue = 2 * (1 - normCdf(Math.abs(z)));
  const se = Math.sqrt((pC * (1 - pC)) / nC + (pT * (1 - pT)) / nT);
  const diff = pT - pC;
  // SRM: chi-square (1 df) on the split vs 50/50; p from the normal approximation
  const expected = (nC + nT) / 2;
  const chi = ((nC - expected) ** 2 + (nT - expected) ** 2) / expected;
  const srmPValue = 2 * (1 - normCdf(Math.sqrt(chi)));
  return { pControl: pC, pTreatment: pT, absLift: diff, relLift: diff / pC, ciLow: diff - 1.96 * se, ciHigh: diff + 1.96 * se, z, pValue, srmPValue };
}

export type Decision = "Ship it" | "Don't ship" | "Keep testing" | "Check the split";

/** Plain decision rule a PM can defend. */
export function decide(r: TestResult, guardrailOk: boolean): { decision: Decision; why: string } {
  if (r.srmPValue < 0.01)
    return { decision: "Check the split", why: "Control and treatment sizes differ more than random chance allows, so the assignment may be broken. Fix that before reading the result." };
  if (r.pValue < 0.05 && r.absLift > 0 && guardrailOk)
    return { decision: "Ship it", why: "The lift is statistically significant, the whole confidence interval is above zero, and the guardrail metric held." };
  if (r.pValue < 0.05 && r.absLift > 0 && !guardrailOk)
    return { decision: "Don't ship", why: "Conversion improved, but the guardrail metric got worse. Investigate the trade-off before shipping." };
  if (r.pValue < 0.05 && r.absLift < 0)
    return { decision: "Don't ship", why: "The change made conversion significantly worse." };
  return { decision: "Keep testing", why: "The difference could still be random noise. Run until the planned sample size is reached before deciding." };
}
