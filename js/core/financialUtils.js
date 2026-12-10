export function calculateAffordability({ grossIncome, netIncome, livingExpenses, existingDebt, mortgagePayment, dtiThreshold = 40 }) {
  const monthlyIncome = Math.max(0, grossIncome || 0);
  const totalDebt = Math.max(0, existingDebt || 0) + Math.max(0, mortgagePayment || 0);
  const dti = monthlyIncome > 0 ? (totalDebt / monthlyIncome) * 100 : 0;
  const remainingIncome = Math.max(0, netIncome || 0) - Math.max(0, livingExpenses || 0) - totalDebt;
  return {
    dti,
    remainingIncome,
    monthlyObligations: totalDebt,
    affordable: dti <= dtiThreshold && remainingIncome >= 0,
  };
}

export function calculateAdditionalCosts(propertyPrice, downPayment, items = []) {
  const itemTotals = items.map((item) => ({
    ...item,
    amount: item.mode === 'percent' ? propertyPrice * (Number(item.value) || 0) / 100 : Number(item.value) || 0,
  }));
  const total = itemTotals.reduce((sum, item) => sum + item.amount, 0);
  return { items: itemTotals, total, upfrontFunds: downPayment + total };
}
