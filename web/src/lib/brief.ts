// PM brief: a one-page product brief generated from numbers the app computes.
// No AI and no API key: the wording comes from a template, the numbers from SQL.
/** Facts the PM brief is allowed to use, all computed by the app. */
export interface BriefFacts {
  period: string;
  sessions: number;
  conversionRate: number;
  cartAbandonment: number;
  biggestDrop: { step: string; lossRate: number };
  opportunities: { segment: string; step: string; currentRate: number; siteRate: number; monthlyOrdersGained: number }[];
  proposedTest: { change: string; primaryMetric: string; baseline: number; mde: number; shoppersPerVariant: number; days: number };
  experiment: { name: string; relLift: number; pValue: number; ciLow: number; ciHigh: number; decision: string; simulated: true };
}

/** A concrete change to test, chosen by which step the top opportunity is at. */
export function proposeChange(segment: string, step: string): string {
  return step.startsWith("Cart")
    ? `Simplify checkout for ${segment} shoppers (one-tap checkout from the cart, saved payment and delivery details)`
    : `Make adding to cart easier for ${segment} shoppers (sticky add-to-cart button, price and delivery date shown next to it)`;
}

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

export function templateBrief(f: BriefFacts): string {
  const top = f.opportunities[0];
  return `## Problem
Only ${pct(f.conversionRate)} of ${f.sessions.toLocaleString()} sessions (${f.period}) end in a purchase. The biggest loss is at **${f.biggestDrop.step}**, where ${pct(f.biggestDrop.lossRate)} of shoppers drop out, and ${pct(f.cartAbandonment)} of carts are abandoned.

## Evidence
${f.opportunities.map((o) => `- **${o.segment}** at *${o.step}*: ${pct(o.currentRate)} vs ${pct(o.siteRate)} site average. Matching the average would add about **${Math.round(o.monthlyOrdersGained).toLocaleString()} orders per month**.`).join("\n")}

## Hypothesis
If we reduce friction for **${top?.segment ?? "the weakest segment"}** at *${top?.step ?? "the weakest step"}*, its conversion will move toward the site average without hurting order size.

## Proposed test
- **Change:** ${f.proposedTest.change}
- **Primary metric:** ${f.proposedTest.primaryMetric} (baseline ${pct(f.proposedTest.baseline)})
- **Guardrail:** items per order
- **Size:** ${f.proposedTest.shoppersPerVariant.toLocaleString()} shoppers per variant to detect a ${pct(f.proposedTest.mde)} relative lift, about ${f.proposedTest.days} days at current traffic
- **Decision rule:** ship only if the lift is significant (p < 0.05) and the guardrail holds

## Related test already run (simulated)
${f.experiment.name}: ${f.experiment.relLift >= 0 ? "+" : ""}${pct(f.experiment.relLift)} relative lift on cart-to-purchase, p = ${f.experiment.pValue.toFixed(4)}, 95% CI ${pct(f.experiment.ciLow)} to ${pct(f.experiment.ciHigh)} (absolute). Decision: **${f.experiment.decision}**.

## Next step
Validate the top opportunity with a real experiment sized in the Experiment Lab, then size the next segment on the list.`;
}
