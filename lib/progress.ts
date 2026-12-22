/**
 * Progress is always calculated from milestones, never typed in.
 * Weighted when every milestone has a weight, otherwise equal shares.
 */

export type Milestone = {
  title: string;
  done: boolean;
  /** Relative size of this step. Used only when every milestone has one. */
  weight?: number | null;
  /** When the step was finished (shown in the explanation). */
  doneOn?: Date | string | null;
};

export type Progress = {
  /** Whole percent, 0 to 100. Never 100 unless all done, never 0 if any is done. */
  percent: number;
  done: number;
  total: number;
  weighted: boolean;
  /** Each milestone's share of the bar, in percent, in order (sums to 100). */
  shares: number[];
};

export function isWeighted(milestones: readonly Milestone[]): boolean {
  return (
    milestones.length > 0 &&
    milestones.every(
      (m) => typeof m.weight === "number" && Number.isFinite(m.weight) && m.weight > 0,
    )
  );
}

export function computeProgress(milestones: readonly Milestone[]): Progress {
  const total = milestones.length;
  const done = milestones.filter((m) => m.done).length;
  if (total === 0) return { percent: 0, done: 0, total: 0, weighted: false, shares: [] };

  const weighted = isWeighted(milestones);
  const weights = milestones.map((m) => (weighted ? (m.weight as number) : 1));
  const sum = weights.reduce((a, b) => a + b, 0);
  const doneWeight = milestones.reduce((a, m, i) => a + (m.done ? weights[i] : 0), 0);
  const exact = (doneWeight / sum) * 100;

  let percent = Math.round(exact);
  // Rounding must never claim a finish that hasn't happened, or hide a start that has.
  if (done < total && percent >= 100) percent = 99;
  if (done > 0 && percent <= 0) percent = 1;

  return { percent, done, total, weighted, shares: weights.map((w) => (w / sum) * 100) };
}

/** "3 of 5 milestones done" (plus "weighted by size" when it applies). */
export function summariseProgress(p: Progress): string {
  if (p.total === 0) return "No milestones set yet";
  const noun = p.total === 1 ? "milestone" : "milestones";
  const base = `${p.done} of ${p.total} ${noun} done`;
  return p.weighted ? `${base}, weighted by size of each step` : base;
}

/**
 * The bar explained in one line, naming every step in order:
 * "3 of 5 milestones done: Fencing ✓, Floor ✓, Hoops ✓, Lights (not yet), Opening (not yet)".
 * Weighted bars add each step's share: "Fencing ✓ (30%)". For tooltips, link previews
 * and screen readers.
 */
export function explainProgress(milestones: readonly Milestone[]): string {
  const p = computeProgress(milestones);
  if (p.total === 0) return summariseProgress(p);
  const steps = milestones.map((m, i) => {
    const mark = m.done ? `${m.title} \u2713` : `${m.title} (not yet)`;
    return p.weighted ? `${mark} (${Math.round(p.shares[i])}%)` : mark;
  });
  const head = `${p.done} of ${p.total} ${p.total === 1 ? "milestone" : "milestones"} done`;
  return `${head}: ${steps.join(", ")}`;
}
