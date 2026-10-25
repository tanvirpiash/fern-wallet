import { describe, expect, it } from 'vitest';
import { savingsGoalProgress } from './savingsGoal';

describe('savings goal (buffer) battery', () => {
  it('fill = buffer / balance, left to spend = balance − buffer', () => {
    expect(savingsGoalProgress(1000, 250, 'USD')).toEqual({ usedPercent: 0.25, exceeded: false, leftToSpend: 750 });
    expect(savingsGoalProgress(1000, 0, 'USD')).toEqual({ usedPercent: 0, exceeded: false, leftToSpend: 1000 });
    expect(savingsGoalProgress(100, 150, 'USD')).toEqual({ usedPercent: 1, exceeded: true, leftToSpend: -50 });
  });

  it('a zero or negative balance below the goal is a full (exceeded) battery, not an empty one', () => {
    expect(savingsGoalProgress(0, 100, 'USD')).toEqual({ usedPercent: 1, exceeded: true, leftToSpend: -100 });
    expect(savingsGoalProgress(-50, 100, 'USD')).toEqual({ usedPercent: 1, exceeded: true, leftToSpend: -150 });
    expect(savingsGoalProgress(-50, 0, 'USD')).toEqual({ usedPercent: 1, exceeded: true, leftToSpend: -50 });
  });

  it('no goal and no money: an empty battery, nothing exceeded', () => {
    expect(savingsGoalProgress(0, 0, 'USD')).toEqual({ usedPercent: 0, exceeded: false, leftToSpend: 0 });
  });

  it('exceeded only by at least a displayed cent; no floating-point residue', () => {
    expect(savingsGoalProgress(0.3, 0.30000000000000004, 'USD').exceeded).toBe(false);
    expect(savingsGoalProgress(3.3, 1.1, 'USD').leftToSpend).toBe(2.2);
    expect(savingsGoalProgress(99.999, 100, 'USD').exceeded).toBe(false);
  });
});
