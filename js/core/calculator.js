export function calculateMonthlyPayment(principal, annualRate, months) {
  if (!Number.isFinite(principal) || !Number.isFinite(annualRate) || !Number.isFinite(months)) {
    throw new Error('Nilai kalkulasi tidak valid');
  }
  if (principal < 0 || annualRate < 0 || months <= 0) {
    throw new Error('Pokok, bunga, dan tenor harus bernilai positif');
  }
  if (principal === 0) return 0;
  const r = annualRate / 100 / 12;
  if (r === 0) return principal / months;
  return principal * (r * (1 + r) ** months) / ((1 + r) ** months - 1);
}

export function calculateAnnuity({ principal, annualRate, months }) {
  if (principal <= 0 || months <= 0) throw new Error('Pokok pinjaman dan tenor harus lebih dari nol');
  if (annualRate < 0) throw new Error('Suku bunga tidak boleh negatif');
  const monthlyPayment = calculateMonthlyPayment(principal, annualRate, months);
  let balance = principal;
  const schedule = [];

  for (let period = 1; period <= months; period += 1) {
    const opening = balance;
    const interest = annualRate === 0 ? 0 : opening * (annualRate / 100 / 12);
    let principalPayment = monthlyPayment - interest;
    let payment = monthlyPayment;

    if (period === months || principalPayment > opening) {
      payment = opening + interest;
      principalPayment = opening;
      balance = 0;
    } else {
      balance = Math.max(0, opening - principalPayment);
    }

    schedule.push({
      period,
      opening,
      payment,
      principal: principalPayment,
      interest,
      closing: balance,
    });
  }

  const totalPrincipal = schedule.reduce((sum, row) => sum + row.principal, 0);
  const totalInterest = schedule.reduce((sum, row) => sum + row.interest, 0);
  const totalPayment = schedule.reduce((sum, row) => sum + row.payment, 0);
  return {
    monthlyPayment,
    schedule,
    totalPrincipal,
    totalInterest,
    totalPayment,
  };
}

export function validateInterestPeriods(periods, months) {
  if (!Array.isArray(periods) || periods.length === 0) return 'Tambahkan minimal satu periode bunga';
  const normalized = [...periods].sort((a, b) => a.startMonth - b.startMonth);
  let expected = 1;
  for (const period of normalized) {
    if (!Number.isFinite(period.rate) || period.rate < 0) return 'Suku bunga periode tidak valid';
    if (period.startMonth !== expected) return 'Periode bunga harus berurutan tanpa celah atau tumpang tindih';
    if (period.endMonth < period.startMonth) return 'Periode bunga tidak valid';
    if (period.endMonth > months) return 'Periode bunga melebihi tenor';
    expected = period.endMonth + 1;
  }
  if (normalized[normalized.length - 1].endMonth !== months) return 'Periode bunga belum mencakup seluruh tenor';
  return null;
}

export function calculateFixedFloating({ principal, months, periods }) {
  const error = validateInterestPeriods(periods, months);
  if (error) throw new Error(error);
  let balance = principal;
  const schedule = [];
  let totalInterest = 0;
  let totalPayment = 0;

  for (let periodIndex = 0; periodIndex < periods.length; periodIndex += 1) {
    const period = periods[periodIndex];
    const remainingAtStart = months - period.startMonth + 1;
    const monthlyRate = period.rate / 100 / 12;
    let payment = monthlyRate === 0
      ? balance / remainingAtStart
      : balance * (monthlyRate * (1 + monthlyRate) ** remainingAtStart) / ((1 + monthlyRate) ** remainingAtStart - 1);

    for (let periodNumber = period.startMonth; periodNumber <= period.endMonth; periodNumber += 1) {
      const opening = balance;
      const interest = opening * monthlyRate;
      let principalPayment = payment - interest;
      let actualPayment = payment;
      if (periodNumber === months || principalPayment > opening) {
        actualPayment = opening + interest;
        principalPayment = opening;
        balance = 0;
      } else {
        balance = Math.max(0, opening - principalPayment);
      }
      schedule.push({ period: periodNumber, opening, payment: actualPayment, principal: principalPayment, interest, closing: balance });
      totalInterest += interest;
      totalPayment += actualPayment;
    }
  }

  return {
    monthlyPayment: schedule[0]?.payment || 0,
    schedule,
    totalPrincipal: schedule.reduce((sum, row) => sum + row.principal, 0),
    totalInterest,
    totalPayment,
  };
}

export function calculateEarlyRepayment(original, extraPayment, repaymentMonth, strategy = 'tenor', penaltyRate = 0) {
  if (extraPayment <= 0) throw new Error('Jumlah pelunasan tambahan harus lebih dari nol');
  if (repaymentMonth < 1 || repaymentMonth > original.schedule.length) throw new Error('Bulan pelunasan tidak valid');
  const target = original.schedule[repaymentMonth - 1];
  const opening = target.opening;
  if (extraPayment > opening) throw new Error('Pelunasan tambahan melebihi sisa pokok');
  const penalty = extraPayment * (penaltyRate / 100);
  const remainingOriginalMonths = original.schedule.length - repaymentMonth + 1;
  const firstOriginal = original.schedule[repaymentMonth - 1];
  const openingAnnualRate = original.schedule[repaymentMonth]?.annualRate ?? original.annualRate ?? 0;
  const reducedPrincipal = opening - extraPayment;
  let newSchedule = [];

  if (strategy === 'installment') {
    const r = openingAnnualRate / 100 / 12;
    const payment = r === 0
      ? reducedPrincipal / remainingOriginalMonths
      : reducedPrincipal * (r * (1 + r) ** remainingOriginalMonths) / ((1 + r) ** remainingOriginalMonths - 1);
    let balance = reducedPrincipal;
    for (let i = 0; i < repaymentMonth - 1; i += 1) newSchedule.push(original.schedule[i]);
    for (let i = 1; i <= remainingOriginalMonths && balance > 0.005; i += 1) {
      const period = repaymentMonth + i - 1;
      const interest = balance * r;
      let principalPayment = payment - interest;
      let actualPayment = payment;
      if (i === remainingOriginalMonths || principalPayment > balance) {
        actualPayment = balance + interest;
        principalPayment = balance;
        balance = 0;
      } else balance = Math.max(0, balance - principalPayment);
      newSchedule.push({ period, opening: period === repaymentMonth ? reducedPrincipal : newSchedule.at(-1).closing, payment: actualPayment, principal: principalPayment, interest, closing: balance });
    }
  } else {
    for (let i = 0; i < repaymentMonth - 1; i += 1) newSchedule.push(original.schedule[i]);
    let balance = reducedPrincipal;
    const r = openingAnnualRate / 100 / 12;
    let period = repaymentMonth;
    while (balance > 0.005) {
      const originalPayment = original.schedule[period - 1]?.payment || firstOriginal.payment;
      const interest = balance * r;
      let principalPayment = originalPayment - interest;
      if (principalPayment <= 0) principalPayment = balance;
      if (principalPayment > balance) principalPayment = balance;
      const payment = principalPayment + interest;
      const openingBalance = balance;
      balance = Math.max(0, balance - principalPayment);
      newSchedule.push({ period, opening: openingBalance, payment, principal: principalPayment, interest, closing: balance });
      period += 1;
    }
  }

  const totalInterest = newSchedule.reduce((sum, row) => sum + row.interest, 0);
  const totalPayment = newSchedule.reduce((sum, row) => sum + row.payment, 0);
  return {
    schedule: newSchedule,
    extraPayment,
    penalty,
    totalInterest,
    totalPayment,
    interestSavings: original.totalInterest - totalInterest,
    monthsSaved: original.schedule.length - newSchedule.length,
  };
}
