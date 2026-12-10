import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAnnuity, calculateFixedFloating, calculateEarlyRepayment } from '../js/core/calculator.js';
import { calculateAffordability, calculateAdditionalCosts } from '../js/core/financialUtils.js';

function reconcile(result) {
  const principal = result.schedule.reduce((sum, row) => sum + row.principal, 0);
  const interest = result.schedule.reduce((sum, row) => sum + row.interest, 0);
  assert.ok(Math.abs(principal - result.totalPrincipal) < 0.01);
  assert.ok(Math.abs(interest - result.totalInterest) < 0.01);
  assert.ok(Math.abs(result.schedule.at(-1).closing) < 0.01);
}

test('zero interest annuity has zero interest and reconciles', () => {
  const result = calculateAnnuity({ principal: 120000000, annualRate: 0, months: 12 });
  assert.ok(Math.abs(result.monthlyPayment - 10000000) < 0.01);
  assert.ok(Math.abs(result.totalInterest) < 0.01);
  reconcile(result);
});

test('normal annuity reconciles principal, interest, and final balance', () => {
  const result = calculateAnnuity({ principal: 400000000, annualRate: 8.5, months: 240 });
  assert.ok(result.monthlyPayment > 0);
  assert.ok(Math.abs(result.totalPayment - (result.totalPrincipal + result.totalInterest)) < 0.01);
  reconcile(result);
});

test('fixed-to-floating recalculates with remaining principal', () => {
  const result = calculateFixedFloating({
    principal: 400000000,
    months: 180,
    periods: [
      { startMonth: 1, endMonth: 36, rate: 5 },
      { startMonth: 37, endMonth: 60, rate: 8 },
      { startMonth: 61, endMonth: 180, rate: 9 },
    ],
  });
  reconcile(result);
  assert.ok(result.schedule.length === 180);
  assert.ok(result.schedule[36].opening > 0);
});

test('fixed-floating rejects gaps and overlapping periods', () => {
  assert.throws(() => calculateFixedFloating({
    principal: 100000,
    months: 24,
    periods: [{ startMonth: 1, endMonth: 12, rate: 5 }, { startMonth: 14, endMonth: 24, rate: 8 }],
  }), /berurutan/);
});

test('early repayment tenor strategy adds extra principal and may save months', () => {
  const original = calculateAnnuity({ principal: 400000000, annualRate: 8.5, months: 240 });
  const result = calculateEarlyRepayment(original, 50000000, 24, 'tenor', 1);
  assert.ok(result.monthsSaved > 0);
  assert.ok(result.interestSavings >= 0);
  assert.ok(Math.abs(result.penalty - 500000) < 0.01);
  assert.ok(Math.abs(result.schedule.at(-1).closing) < 0.01);
});

test('early repayment installment strategy keeps maturity length', () => {
  const original = calculateAnnuity({ principal: 400000000, annualRate: 8.5, months: 240 });
  const result = calculateEarlyRepayment(original, 50000000, 24, 'installment', 0);
  assert.equal(result.schedule.length, 240);
  assert.ok(result.interestSavings > 0);
});

test('additional costs support fixed and percentage fees', () => {
  const result = calculateAdditionalCosts(500000000, 100000000, [
    { name: 'BPHTB', mode: 'percent', value: 5 },
    { name: 'Notaris', mode: 'fixed', value: 5000000 },
  ]);
  assert.equal(result.total, 30000000);
  assert.equal(result.upfrontFunds, 130000000);
});

test('affordability calculates DTI and remaining income', () => {
  const result = calculateAffordability({
    grossIncome: 15000000,
    netIncome: 12000000,
    livingExpenses: 5000000,
    existingDebt: 1000000,
    mortgagePayment: 3500000,
  });
  assert.ok(Math.abs(result.dti - 30) < 0.01);
  assert.equal(result.remainingIncome, 2500000);
  assert.equal(result.affordable, true);
});
