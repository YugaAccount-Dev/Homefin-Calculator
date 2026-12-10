import '../css/style.css';
import '../css/responsive.css';
import '../css/components.css';
import Chart from 'chart.js/auto';
import { createIcons, House, LayoutDashboard, Calculator, GitCompareArrows, WalletCards, History, Download, Moon, Sun, ChevronLeft, ChevronRight, Plus, Trash2, Save, RotateCcw } from 'lucide';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { calculateAnnuity, calculateFixedFloating, calculateEarlyRepayment } from './core/calculator.js';
import { calculateAffordability, calculateAdditionalCosts } from './core/financialUtils.js';
import { formatCurrency, formatPercent } from './utils/currency.js';
import { readJson, writeJson } from './utils/storage.js';

const app = document.querySelector('#app');

app.innerHTML = `
  <header class="topbar">
    <a class="brand" href="#top" aria-label="HomeFin beranda">
      <span class="brand-mark"><i data-lucide="house"></i></span>
      <span>Home<span>Fin</span></span>
    </a>
    <nav class="nav-links" aria-label="Navigasi utama">
      <a class="active" href="#top">Beranda</a>
      <a href="#calculator">Kalkulator</a>
      <a href="#comparison">Perbandingan</a>
      <a href="#costs">Biaya</a>
    </nav>
    <div class="header-actions">
      <button class="icon-button" id="historyButton" type="button" title="Riwayat simulasi"><i data-lucide="history"></i></button>
      <button class="icon-button" id="themeButton" type="button" title="Ganti tema"><i data-lucide="moon"></i></button>
    </div>
  </header>

  <main id="top">
    <section class="hero">
      <div>
        <p class="eyebrow">SIMULASI PEMBIAYAAN RUMAH</p>
        <h1>Rencanakan KPR<br/>Rumah Impianmu</h1>
        <p class="hero-copy">Hitung estimasi cicilan, pahami biaya pembiayaan, dan bandingkan berbagai skenario KPR dalam satu aplikasi.</p>
        <a class="primary-button" href="#calculator">Mulai Simulasi <span>→</span></a>
      </div>
      <div class="hero-visual" aria-hidden="true">
        <div class="hero-orbit orbit-one"></div>
        <div class="hero-orbit orbit-two"></div>
        <div class="house-card">
          <div class="house-icon"><i data-lucide="house"></i></div>
          <div><small>Estimasi cicilan</small><strong id="heroPayment">Rp0</strong></div>
        </div>
        <div class="mini-card mini-card-a"><small>Pokok pinjaman</small><strong id="heroPrincipal">Rp0</strong></div>
        <div class="mini-card mini-card-b"><small>Bunga tahunan</small><strong id="heroRate">0%</strong></div>
      </div>
    </section>

    <section class="calculator-section" id="calculator">
      <div class="section-heading">
        <div><p class="eyebrow">KALKULATOR UTAMA</p><h2>Simulasi KPR</h2></div>
        <button class="secondary-button" id="resetButton" type="button"><i data-lucide="rotate-ccw"></i> Reset</button>
      </div>

      <div class="calculator-grid">
        <form class="panel input-panel" id="mortgageForm" novalidate>
          <div class="form-section">
            <div class="form-section-title"><span>01</span><div><h3>Informasi Properti</h3><p>Masukkan harga dan uang muka</p></div></div>
            <label for="propertyPrice">Harga Properti</label>
            <div class="input-prefix"><span>Rp</span><input id="propertyPrice" type="text" inputmode="numeric" value="500.000.000" /></div>
            <p class="field-error" id="propertyPriceError"></p>

            <div class="dual-fields">
              <div><label for="dpPercent">Persentase DP</label><div class="input-suffix"><input id="dpPercent" type="number" min="0" max="100" step="0.1" value="20" /><span>%</span></div></div>
              <div><label for="downPayment">Uang Muka</label><div class="input-prefix"><span>Rp</span><input id="downPayment" type="text" inputmode="numeric" value="100.000.000" /></div></div>
            </div>
            <p class="field-error" id="dpError"></p>
            <div class="principal-box"><span>Pokok pinjaman</span><strong id="principalDisplay">Rp400.000.000</strong></div>
          </div>

          <div class="form-section">
            <div class="form-section-title"><span>02</span><div><h3>Suku Bunga &amp; Tenor</h3><p>Atur struktur pembiayaan</p></div></div>
            <div class="dual-fields">
              <div><label for="interestRate">Suku bunga tahunan</label><div class="input-suffix"><input id="interestRate" type="number" min="0" step="0.1" value="8.5" /><span>%</span></div></div>
              <div><label for="interestMode">Mode Bunga</label><select id="interestMode"><option value="annuity">Anuitas</option><option value="floating">Fixed to Floating</option></select></div>
            </div>
            <p class="field-error" id="interestError"></p>
            <div id="periodConfig" class="period-config hidden">
              <div class="period-header"><strong>Periode bunga</strong><button type="button" class="text-button" id="addPeriod"><i data-lucide="plus"></i> Tambah</button></div>
              <div id="periodRows"></div>
              <small class="helper">Contoh asumsi pengguna, bukan penawaran resmi bank.</small>
            </div>
            <label for="tenor">Tenor</label>
            <div class="tenor-options" id="tenorOptions">
              ${[5,10,15,20,25,30].map(years => `<button type="button" class="tenor-option ${years === 20 ? 'active' : ''}" data-years="${years}">${years} Tahun</button>`).join('')}
            </div>
            <input id="tenor" type="hidden" value="20" />
          </div>
        </form>

        <aside class="result-column">
          <div class="payment-card glass-card">
            <div class="payment-card-header"><span>ESTIMASI CICILAN</span><span class="status-badge">Anuitas</span></div>
            <strong class="payment-amount" id="monthlyPayment">Rp3.472.000</strong>
            <span class="payment-period">per bulan</span>
            <div class="payment-breakdown">
              <div><span>Pokok Pinjaman</span><strong id="summaryPrincipal">Rp400.000.000</strong></div>
              <div><span>Total Bunga</span><strong id="summaryInterest">Rp433.280.000</strong></div>
              <div><span>Total Pembayaran</span><strong id="summaryTotal">Rp833.280.000</strong></div>
            </div>
          </div>

          <div class="action-row">
            <button class="primary-button" id="saveSimulation" type="button"><i data-lucide="save"></i> Simpan</button>
            <button class="secondary-button" id="downloadPdf" type="button"><i data-lucide="download"></i> Unduh PDF</button>
          </div>

          <div class="chart-grid">
            <div class="panel chart-card"><h3>Pokok vs Bunga</h3><div class="chart-wrap"><canvas id="principalChart"></canvas></div></div>
            <div class="panel chart-card"><h3>Sisa Pinjaman</h3><div class="chart-wrap"><canvas id="balanceChart"></canvas></div></div>
          </div>
        </aside>
      </div>
    </section>

    <section class="panel annual-section">
      <div class="panel-heading"><div><p class="eyebrow">RINCIAN TAHUNAN</p><h2>Pembayaran Tahunan</h2></div></div>
      <div class="annual-chart-wrap"><canvas id="annualChart"></canvas></div>
    </section>

    <section class="panel schedule-section">
      <div class="panel-heading schedule-heading">
        <div><p class="eyebrow">JADWAL PEMBAYARAN</p><h2>Amortisasi Pinjaman</h2></div>
        <div class="table-actions"><button class="view-toggle active" type="button" data-view="monthly">Bulanan</button><button class="view-toggle" type="button" data-view="yearly">Tahunan</button></div>
      </div>
      <div class="schedule-filter">
        <label for="scheduleSearch">Cari periode</label>
        <input id="scheduleSearch" type="search" placeholder="Contoh: 12 atau Tahun 3" />
        <button class="secondary-button" id="clearScheduleFilter" type="button">Reset filter</button>
      </div>
      <div class="table-scroll"><table><thead><tr><th>Periode</th><th>Cicilan</th><th>Pokok</th><th>Bunga</th><th>Sisa Pinjaman</th></tr></thead><tbody id="scheduleBody"></tbody></table></div>
      <div class="pagination"><button class="icon-button" id="prevPage" type="button"><i data-lucide="chevron-left"></i></button><span id="pageLabel">Halaman 1</span><button class="icon-button" id="nextPage" type="button"><i data-lucide="chevron-right"></i></button></div>
    </section>

    <section class="feature-grid" id="comparison">
      <div class="panel feature-panel">
        <div class="panel-heading"><div><p class="eyebrow">SKENARIO</p><h2>Bandingkan Skenario</h2></div><button class="text-button" id="addScenario" type="button"><i data-lucide="plus"></i> Tambah</button></div>
        <div id="scenarioCards" class="scenario-cards"></div>
      </div>

      <div class="panel feature-panel" id="costs">
        <div class="panel-heading"><div><p class="eyebrow">BIAYA AKUISISI</p><h2>Rincian Biaya</h2></div><button class="text-button" id="addCost" type="button"><i data-lucide="plus"></i> Tambah</button></div>
        <div id="costRows" class="cost-rows"></div>
        <div class="cost-summary"><div><span>Total biaya estimasi</span><strong id="costTotal">Rp0</strong></div><div><span>Uang awal yang dibutuhkan</span><strong id="upfrontTotal">Rp0</strong></div></div>
      </div>
    </section>

    <section class="feature-grid">
      <div class="panel feature-panel">
        <div class="panel-heading"><div><p class="eyebrow">AFFORDABILITY</p><h2>Kemampuan Membayar</h2></div></div>
        <div class="dual-fields">
          <div><label for="grossIncome">Pendapatan kotor/bulan</label><input id="grossIncome" type="text" value="15.000.000" /></div>
          <div><label for="netIncome">Pendapatan bersih/bulan</label><input id="netIncome" type="text" value="12.000.000" /></div>
          <div><label for="livingExpenses">Pengeluaran bulanan</label><input id="livingExpenses" type="text" value="5.000.000" /></div>
          <div><label for="existingDebt">Cicilan utang lain</label><input id="existingDebt" type="text" value="1.000.000" /></div>
        </div>
        <div class="affordability-result">
          <div><span>Rasio DTI</span><strong id="dtiValue">0%</strong></div>
          <div><span>Sisa penghasilan</span><strong id="remainingIncome">Rp0</strong></div>
          <div class="dti-bar"><span id="dtiBar"></span></div>
          <p id="affordabilityWarning" class="helper"></p>
        </div>
      </div>

      <div class="panel feature-panel">
        <div class="panel-heading"><div><p class="eyebrow">PELUNASAN DINI</p><h2>Simulasi Pelunasan</h2></div></div>
        <div class="dual-fields">
          <div><label for="extraPayment">Jumlah pelunasan tambahan</label><input id="extraPayment" type="text" value="50.000.000" /></div>
          <div><label for="repaymentMonth">Pada bulan ke</label><input id="repaymentMonth" type="number" min="1" value="24" /></div>
          <div><label for="penaltyRate">Biaya penalti</label><div class="input-suffix"><input id="penaltyRate" type="number" min="0" step="0.1" value="0" /><span>%</span></div></div>
          <div><label for="earlyStrategy">Strategi</label><select id="earlyStrategy"><option value="tenor">Kurangi tenor</option><option value="installment">Kurangi cicilan</option></select></div>
        </div>
        <button class="primary-button full-button" id="calculateEarly" type="button">Hitung Pelunasan Dini</button>
        <div id="earlyResult" class="early-result"></div>
      </div>
    </section>
  </main>

  <aside class="drawer" id="historyDrawer" aria-hidden="true">
    <div class="drawer-header"><div><p class="eyebrow">LOCAL STORAGE</p><h2>Riwayat Simulasi</h2></div><button class="icon-button" id="closeHistory" type="button" aria-label="Tutup">×</button></div>
    <div class="history-toolbar">
      <button class="secondary-button" id="clearHistory" type="button">Hapus Semua</button>
      <button class="primary-button" id="compareHistory" type="button">Bandingkan</button>
    </div>
    <div id="historyComparison" class="history-comparison"></div>
    <div id="historyList" class="history-list"></div>
  </aside>
  <div class="drawer-backdrop" id="drawerBackdrop"></div>
  <div class="toast" id="toast" role="status"></div>
`;

createIcons({ icons: { House, LayoutDashboard, Calculator, GitCompareArrows, WalletCards, History, Download, Moon, Sun, ChevronLeft, ChevronRight, Plus, Trash2, Save, RotateCcw } });

const els = Object.fromEntries([...document.querySelectorAll('[id]')].map((element) => [element.id, element]));
const state = {
  result: null,
  view: 'monthly',
  page: 1,
  pageSize: 12,
  scheduleFilter: '',
  periods: [
    { startMonth: 1, endMonth: 36, rate: 5 },
    { startMonth: 37, endMonth: 60, rate: 8 },
  ],
  costs: [
    { name: 'BPHTB', mode: 'percent', value: 5 },
    { name: 'Notaris / PPAT', mode: 'fixed', value: 5000000 },
  ],
  scenarios: [],
};

const chartInstances = {};

function parseNumber(value) {
  if (typeof value === 'number') return value;
  let text = String(value ?? '').trim();
  if (!text) return 0;
  text = text.replace(/[^\d.,-]/g, '');
  if (text.includes(',') && text.includes('.')) {
    text = text.replace(/\./g, '').replace(',', '.');
  } else if (text.includes(',')) {
    text = text.replace(/\./g, '').replace(',', '.');
  } else if ((text.match(/\./g) || []).length === 1) {
    const [, fraction = ''] = text.split('.');
    if (fraction.length <= 2) {
      text = text;
    } else {
      text = text.replace(/\./g, '');
    }
  } else if (text.includes('.')) {
    text = text.replace(/\./g, '');
  }
  return Number(text) || 0;
}

function formatInputNumber(input) {
  input.value = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(parseNumber(input.value));
}

function setCurrencyInput(input) {
  input.addEventListener('blur', () => formatInputNumber(input));
  input.addEventListener('focus', () => {
    input.value = String(parseNumber(input.value));
  });
}

['propertyPrice', 'downPayment', 'grossIncome', 'netIncome', 'livingExpenses', 'existingDebt', 'extraPayment'].forEach((id) => setCurrencyInput(els[id]));

function syncDownPayment(source) {
  const price = parseNumber(els.propertyPrice.value);
  if (source === 'percent') {
    const percent = Math.min(100, Math.max(0, parseNumber(els.dpPercent.value)));
    els.downPayment.value = new Intl.NumberFormat('id-ID').format(price * percent / 100);
  } else {
    const dp = Math.min(price, Math.max(0, parseNumber(els.downPayment.value)));
    els.downPayment.value = new Intl.NumberFormat('id-ID').format(dp);
    els.dpPercent.value = price > 0 ? (dp / price * 100).toFixed(1) : 0;
  }
}

function getInputState() {
  return {
    propertyPrice: parseNumber(els.propertyPrice.value),
    downPayment: parseNumber(els.downPayment.value),
    principal: parseNumber(els.propertyPrice.value) - parseNumber(els.downPayment.value),
    annualRate: parseNumber(els.interestRate.value),
    tenor: parseNumber(els.tenor.value),
    months: parseNumber(els.tenor.value) * 12,
  };
}

function validateInputs() {
  const input = getInputState();
  let valid = true;
  els.propertyPriceError.textContent = '';
  els.dpError.textContent = '';
  els.interestError.textContent = '';

  if (input.propertyPrice <= 0) {
    els.propertyPriceError.textContent = 'Harga properti harus lebih dari nol';
    valid = false;
  }
  if (input.downPayment < 0 || input.downPayment > input.propertyPrice) {
    els.dpError.textContent = 'Uang muka harus berada antara Rp0 dan harga properti';
    valid = false;
  }
  if (input.principal <= 0) {
    els.dpError.textContent = 'Pokok pinjaman harus lebih dari nol';
    valid = false;
  }
  if (input.annualRate < 0 || input.annualRate > 100) {
    els.interestError.textContent = 'Suku bunga tahunan tidak valid';
    valid = false;
  }
  if (input.tenor < 1 || input.tenor > 50) {
    els.interestError.textContent = 'Tenor harus antara 1 hingga 50 tahun';
    valid = false;
  }
  if (els.interestMode.value === 'floating') {
    const periods = state.periods.map((period) => ({
      startMonth: period.startMonth,
      endMonth: period.endMonth,
      rate: period.rate,
    }));
    try {
      const result = calculateFixedFloating({ principal: input.principal, months: input.months, periods });
      return { valid, input, result };
    } catch (error) {
      els.interestError.textContent = error.message;
      return { valid: false, input, result: null };
    }
  }
  return {
    valid,
    input,
    result: valid ? calculateAnnuity({ principal: input.principal, annualRate: input.annualRate, months: input.months }) : null,
  };
}

function calculateAll() {
  syncDownPayment('percent');
  const { valid, input, result } = validateInputs();
  if (!valid || !result) return;
  state.result = { ...result, ...input };
  els.principalDisplay.textContent = formatCurrency(input.principal);
  els.monthlyPayment.textContent = formatCurrency(result.monthlyPayment);
  els.summaryPrincipal.textContent = formatCurrency(input.principal);
  els.summaryInterest.textContent = formatCurrency(result.totalInterest);
  els.summaryTotal.textContent = formatCurrency(result.totalPayment);
  els.heroPayment.textContent = formatCurrency(result.monthlyPayment);
  els.heroPrincipal.textContent = formatCurrency(input.principal);
  els.heroRate.textContent = `${formatPercent(input.annualRate)}%`;
  updateCharts();
  renderSchedule();
  updateCosts();
  updateAffordability();
  updateScenarios();
}

let calculationTimer;
function debounceCalculate() {
  window.clearTimeout(calculationTimer);
  calculationTimer = window.setTimeout(calculateAll, 180);
}

els.propertyPrice.addEventListener('input', () => { syncDownPayment('percent'); debounceCalculate(); });
els.dpPercent.addEventListener('input', () => { syncDownPayment('percent'); debounceCalculate(); });
els.downPayment.addEventListener('input', () => { syncDownPayment('amount'); debounceCalculate(); });
els.interestRate.addEventListener('input', debounceCalculate);
els.tenor.addEventListener('input', debounceCalculate);

document.querySelectorAll('.tenor-option').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.tenor-option').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    els.tenor.value = button.dataset.years;
    calculateAll();
  });
});

els.interestMode.addEventListener('change', () => {
  els.periodConfig.classList.toggle('hidden', els.interestMode.value !== 'floating');
  calculateAll();
});

function renderPeriodRows() {
  els.periodRows.innerHTML = state.periods.map((period, index) => `
    <div class="period-row" data-index="${index}">
      <label>Bulan <input type="number" class="period-start" min="1" value="${period.startMonth}" /></label>
      <span>—</span>
      <label>Bulan <input type="number" class="period-end" min="1" value="${period.endMonth}" /></label>
      <div class="input-suffix period-rate"><input type="number" class="period-rate-input" min="0" step="0.1" value="${period.rate}" /><span>%</span></div>
      <button type="button" class="icon-button remove-period" title="Hapus periode"><i data-lucide="trash-2"></i></button>
    </div>
  `).join('');
  createIcons({ icons: { Trash2 } });
  els.periodRows.querySelectorAll('.period-row').forEach((row) => {
    const index = Number(row.dataset.index);
    ['start', 'end'].forEach((field) => {
      row.querySelector(`.period-${field}`).addEventListener('input', (event) => {
        state.periods[index][field === 'start' ? 'startMonth' : 'endMonth'] = parseNumber(event.target.value);
        debounceCalculate();
      });
    });
    row.querySelector('.period-rate-input').addEventListener('input', (event) => {
      state.periods[index].rate = parseNumber(event.target.value);
      debounceCalculate();
    });
    row.querySelector('.remove-period').addEventListener('click', () => {
      state.periods.splice(index, 1);
      renderPeriodRows();
      calculateAll();
    });
  });
}

els.addPeriod.addEventListener('click', () => {
  const previousEnd = state.periods.at(-1)?.endMonth || 0;
  const input = getInputState();
  if (previousEnd >= input.months) return showToast('Periode tidak dapat melebihi tenor');
  state.periods.push({ startMonth: previousEnd + 1, endMonth: input.months, rate: 9 });
  renderPeriodRows();
  calculateAll();
});
renderPeriodRows();

function chartDefaults() {
  Chart.defaults.font.family = 'Inter, Plus Jakarta Sans, sans-serif';
  Chart.defaults.color = '#64748b';
}

chartDefaults();

function destroyAndCreate(id, config) {
  chartInstances[id]?.destroy();
  chartInstances[id] = new Chart(document.getElementById(id), config);
}

function updateCharts() {
  if (!state.result) return;
  const result = state.result;
  destroyAndCreate('principalChart', {
    type: 'doughnut',
    data: {
      labels: ['Pokok Pinjaman', 'Total Bunga'],
      datasets: [{ data: [result.principal, result.totalInterest], backgroundColor: ['#3b82f6', '#dbeafe'], borderWidth: 0, hoverOffset: 5 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: { position: 'bottom', labels: { usePointStyle: true, padding: 14 } },
        tooltip: { callbacks: { label: (context) => `${context.label}: ${formatCurrency(context.raw)}` } },
      },
    },
  });

  const balanceRows = result.schedule.filter((_, index) => index % 12 === 11 || index === result.schedule.length - 1);
  destroyAndCreate('balanceChart', {
    type: 'line',
    data: {
      labels: balanceRows.map((row) => `T${Math.ceil(row.period / 12)}`),
      datasets: [{ label: 'Sisa Pinjaman', data: balanceRows.map((row) => row.closing), borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,.1)', fill: true, tension: 0.35, pointRadius: 2 }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (context) => formatCurrency(context.raw) } } },
      scales: { x: { grid: { display: false } }, y: { ticks: { callback: (value) => `Rp${Math.round(value / 1000000)} jt` } } },
    },
  });

  const annual = {};
  result.schedule.forEach((row) => {
    const year = Math.ceil(row.period / 12);
    annual[year] ||= { principal: 0, interest: 0 };
    annual[year].principal += row.principal;
    annual[year].interest += row.interest;
  });
  destroyAndCreate('annualChart', {
    type: 'bar',
    data: {
      labels: Object.keys(annual).map((year) => `Tahun ${year}`),
      datasets: [
        { label: 'Pokok', data: Object.values(annual).map((item) => item.principal), backgroundColor: '#3b82f6', borderRadius: 6 },
        { label: 'Bunga', data: Object.values(annual).map((item) => item.interest), backgroundColor: '#93c5fd', borderRadius: 6 },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { tooltip: { callbacks: { label: (context) => `${context.dataset.label}: ${formatCurrency(context.raw)}` } } },
      scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { callback: (value) => `Rp${Math.round(value / 1000000)} jt` } } },
    },
  });
}

function getScheduleRows() {
  if (!state.result) return [];
  if (state.view === 'monthly') return state.result.schedule;
  const yearly = [];
  state.result.schedule.forEach((row) => {
    const year = Math.ceil(row.period / 12);
    yearly[year - 1] ||= { period: year, payment: 0, principal: 0, interest: 0, opening: row.opening, closing: row.closing };
    yearly[year - 1].payment += row.payment;
    yearly[year - 1].principal += row.principal;
    yearly[year - 1].interest += row.interest;
    yearly[year - 1].closing = row.closing;
  });
  return yearly;
}

function renderSchedule() {
  let rows = getScheduleRows();
  if (state.scheduleFilter) {
    const query = state.scheduleFilter.toLowerCase();
    rows = rows.filter((row) => {
      const label = state.view === 'yearly' ? `tahun ${row.period}` : `bulan ${row.period}`;
      return label.includes(query);
    });
  }
  const totalPages = Math.max(1, Math.ceil(rows.length / state.pageSize));
  state.page = Math.min(state.page, totalPages);
  const start = (state.page - 1) * state.pageSize;
  els.scheduleBody.innerHTML = rows.slice(start, start + state.pageSize).map((row) => `
    <tr>
      <td>${state.view === 'yearly' ? `Tahun ${row.period}` : `Bulan ${row.period}`}</td>
      <td>${formatCurrency(row.payment)}</td>
      <td>${formatCurrency(row.principal)}</td>
      <td>${formatCurrency(row.interest)}</td>
      <td>${formatCurrency(row.closing)}</td>
    </tr>
  `).join('');
  els.pageLabel.textContent = `Halaman ${state.page} dari ${totalPages}`;
  els.prevPage.disabled = state.page <= 1;
  els.nextPage.disabled = state.page >= totalPages;
}

document.querySelectorAll('.view-toggle').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.view-toggle').forEach((item) => item.classList.remove('active'));
    button.classList.add('active');
    state.view = button.dataset.view;
    state.page = 1;
    renderSchedule();
  });
});
els.prevPage.addEventListener('click', () => { state.page -= 1; renderSchedule(); });
els.nextPage.addEventListener('click', () => { state.page += 1; renderSchedule(); });
els.scheduleSearch.addEventListener('input', (event) => {
  state.scheduleFilter = event.target.value.trim();
  state.page = 1;
  renderSchedule();
});
els.clearScheduleFilter.addEventListener('click', () => {
  els.scheduleSearch.value = '';
  state.scheduleFilter = '';
  state.page = 1;
  renderSchedule();
});

function renderCosts() {
  els.costRows.innerHTML = state.costs.map((cost, index) => `
    <div class="cost-row" data-index="${index}">
      <input class="cost-name" type="text" value="${cost.name}" aria-label="Nama biaya" />
      <select class="cost-mode" aria-label="Jenis biaya">
        <option value="fixed" ${cost.mode === 'fixed' ? 'selected' : ''}>Nominal</option>
        <option value="percent" ${cost.mode === 'percent' ? 'selected' : ''}>Persentase</option>
      </select>
      <div class="cost-value-wrap ${cost.mode === 'percent' ? 'percent' : ''}">
        <input class="cost-value" type="number" min="0" step="0.1" value="${cost.value}" />
        ${cost.mode === 'percent' ? '<span>%</span>' : ''}
      </div>
      <button type="button" class="icon-button remove-cost" title="Hapus biaya"><i data-lucide="trash-2"></i></button>
    </div>
  `).join('');
  createIcons({ icons: { Trash2 } });
  els.costRows.querySelectorAll('.cost-row').forEach((row) => {
    const index = Number(row.dataset.index);
    row.querySelector('.cost-name').addEventListener('input', (event) => { state.costs[index].name = event.target.value; });
    row.querySelector('.cost-mode').addEventListener('change', (event) => { state.costs[index].mode = event.target.value; renderCosts(); updateCosts(); });
    row.querySelector('.cost-value').addEventListener('input', (event) => { state.costs[index].value = parseNumber(event.target.value); updateCosts(); });
    row.querySelector('.remove-cost').addEventListener('click', () => { state.costs.splice(index, 1); renderCosts(); updateCosts(); });
  });
}

function updateCosts() {
  const input = getInputState();
  const result = calculateAdditionalCosts(input.propertyPrice, input.downPayment, state.costs);
  els.costTotal.textContent = formatCurrency(result.total);
  els.upfrontTotal.textContent = formatCurrency(result.upfrontFunds);
}

els.addCost.addEventListener('click', () => {
  state.costs.push({ name: 'Biaya tambahan', mode: 'fixed', value: 0 });
  renderCosts();
  updateCosts();
});
renderCosts();

['grossIncome', 'netIncome', 'livingExpenses', 'existingDebt'].forEach((id) => els[id].addEventListener('input', updateAffordability));

function updateAffordability() {
  if (!state.result) return;
  const result = calculateAffordability({
    grossIncome: parseNumber(els.grossIncome.value),
    netIncome: parseNumber(els.netIncome.value),
    livingExpenses: parseNumber(els.livingExpenses.value),
    existingDebt: parseNumber(els.existingDebt.value),
    mortgagePayment: state.result.monthlyPayment,
  });
  els.dtiValue.textContent = `${formatPercent(result.dti)}%`;
  els.remainingIncome.textContent = formatCurrency(result.remainingIncome);
  els.dtiBar.style.width = `${Math.min(100, result.dti)}%`;
  els.dtiBar.className = result.affordable ? '' : 'danger';
  els.affordabilityWarning.textContent = result.affordable
    ? 'Estimasi pembayaran berada dalam ambang referensi yang Anda masukkan.'
    : 'Perhatian: estimasi cicilan dapat memberikan tekanan besar pada keuangan bulanan.';
}

function calculateEarly() {
  if (!state.result) return showToast('Hitung simulasi utama terlebih dahulu');
  try {
    const extra = parseNumber(els.extraPayment.value);
    const month = parseNumber(els.repaymentMonth.value);
    const result = calculateEarlyRepayment(
      state.result,
      extra,
      month,
      els.earlyStrategy.value,
      parseNumber(els.penaltyRate.value),
    );
    els.earlyResult.innerHTML = `
      <div><span>Estimasi bunga baru</span><strong>${formatCurrency(result.totalInterest)}</strong></div>
      <div><span>Penghematan bunga</span><strong class="success-text">${formatCurrency(result.interestSavings)}</strong></div>
      <div><span>Waktu tersimpan</span><strong>${Math.max(0, result.monthsSaved)} bulan</strong></div>
      <div><span>Penalti</span><strong>${formatCurrency(result.penalty)}</strong></div>
    `;
  } catch (error) {
    showToast(error.message);
  }
}
els.calculateEarly.addEventListener('click', calculateEarly);

function getScenarioInput(name) {
  const input = getInputState();
  const result = els.interestMode.value === 'floating'
    ? calculateFixedFloating({ principal: input.principal, months: input.months, periods: state.periods })
    : calculateAnnuity({ principal: input.principal, annualRate: input.annualRate, months: input.months });
  return { name, propertyPrice: input.propertyPrice, downPayment: input.downPayment, principal: input.principal, annualRate: input.annualRate, tenor: input.tenor, ...result };
}

function updateScenarios() {
  if (state.scenarios.length === 0) {
    const base = getInputState();
    state.scenarios = [
      { ...getScenarioInput('Skenario A'), downPaymentPercent: base.propertyPrice ? base.downPayment / base.propertyPrice * 100 : 20 },
      { ...getScenarioInput('Skenario B'), name: 'Skenario B', downPaymentPercent: base.propertyPrice ? base.downPayment / base.propertyPrice * 100 : 20 },
      { ...getScenarioInput('Skenario C'), name: 'Skenario C', downPaymentPercent: base.propertyPrice ? base.downPayment / base.propertyPrice * 100 : 20 },
    ];
  }
  els.scenarioCards.innerHTML = state.scenarios.map((scenario, index) => `
    <article class="scenario-card ${index === 0 ? 'highlight' : ''}" data-index="${index}">
      <div class="scenario-name">
        <input class="scenario-name-input" type="text" value="${scenario.name}" aria-label="Nama skenario" />
        <button type="button" class="icon-button remove-scenario" data-index="${index}" title="Hapus">×</button>
      </div>
      <label>Harga properti <input class="scenario-property" type="text" inputmode="numeric" value="${formatCurrency(scenario.propertyPrice).replace('Rp', '').trim()}" /></label>
      <label>DP (%) <input class="scenario-dp" type="number" min="0" max="100" step="1" value="${Number(scenario.downPaymentPercent || 20).toFixed(1)}" /></label>
      <label>Suku bunga (%) <input class="scenario-rate" type="number" min="0" max="100" step="0.1" value="${scenario.annualRate}" /></label>
      <label>Tenor <select class="scenario-tenor">${[5,10,15,20,25,30].map((year) => `<option value="${year}" ${scenario.tenor === year ? 'selected' : ''}>${year} tahun</option>`).join('')}</select></label>
      <div class="scenario-result"><small>Cicilan / bulan</small><strong>${formatCurrency(scenario.monthlyPayment)}</strong></div>
      <div class="scenario-result"><small>Total bunga</small><strong>${formatCurrency(scenario.totalInterest)}</strong></div>
      <div class="scenario-result"><small>Total pembayaran</small><strong>${formatCurrency(scenario.totalPayment)}</strong></div>
    </article>
  `).join('');
  els.scenarioCards.querySelectorAll('.scenario-card').forEach((card) => {
    const index = Number(card.dataset.index);
    const recalculate = () => {
      const scenario = state.scenarios[index];
      const dpPercent = Math.min(100, Math.max(0, parseNumber(card.querySelector('.scenario-dp').value)));
      const rate = Math.max(0, parseNumber(card.querySelector('.scenario-rate').value));
      const tenor = parseNumber(card.querySelector('.scenario-tenor').value);
      const propertyPrice = parseNumber(card.querySelector('.scenario-property').value) || scenario.propertyPrice || getInputState().propertyPrice;
      const downPayment = propertyPrice * dpPercent / 100;
      const principal = propertyPrice - downPayment;
      if (principal <= 0) return showToast('DP skenario harus kurang dari harga properti');
      const result = calculateAnnuity({ principal, annualRate: rate, months: tenor * 12 });
      state.scenarios[index] = {
        ...scenario,
        name: card.querySelector('.scenario-name-input').value.trim() || `Skenario ${index + 1}`,
        propertyPrice,
        downPayment,
        downPaymentPercent: dpPercent,
        principal,
        annualRate: rate,
        tenor,
        ...result,
      };
      updateScenarios();
    };
    card.querySelector('.scenario-name-input').addEventListener('input', (event) => { state.scenarios[index].name = event.target.value; });
    card.querySelector('.scenario-property').addEventListener('change', recalculate);
    card.querySelector('.scenario-dp').addEventListener('change', recalculate);
    card.querySelector('.scenario-rate').addEventListener('change', recalculate);
    card.querySelector('.scenario-tenor').addEventListener('change', recalculate);
  });
  els.scenarioCards.querySelectorAll('.remove-scenario').forEach((button) => {
    button.addEventListener('click', () => {
      if (state.scenarios.length <= 1) return showToast('Minimal satu skenario harus tersisa');
      state.scenarios.splice(Number(button.dataset.index), 1);
      updateScenarios();
    });
  });
}

els.addScenario.addEventListener('click', () => {
  if (state.scenarios.length >= 3) return showToast('Maksimal 3 skenario');
  const scenario = getScenarioInput(`Skenario ${String.fromCharCode(65 + state.scenarios.length)}`);
  scenario.downPaymentPercent = scenario.propertyPrice ? scenario.downPayment / scenario.propertyPrice * 100 : 20;
  state.scenarios.push(scenario);
  updateScenarios();
});

function getHistory() {
  const stored = readJson('homefin-history', []);
  return Array.isArray(stored) ? stored : [];
}

function renderHistory() {
  const history = getHistory();
  if (history.length === 0) {
    els.historyList.innerHTML = '<div class="empty-state"><p>Belum ada simulasi tersimpan.</p></div>';
    els.historyComparison.innerHTML = '';
    return;
  }
  els.historyList.innerHTML = history.map((item, index) => `
    <article class="history-item">
      <div class="history-title-row">
        <label class="history-select"><input type="checkbox" class="history-checkbox" data-index="${index}" aria-label="Pilih ${item.name}" /> <strong>${item.name}</strong></label>
        <button type="button" class="icon-button rename-history" data-index="${index}" title="Ubah nama">✎</button>
      </div>
      <small>${new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.createdAt))}</small>
      <p>${formatCurrency(item.monthlyPayment)} / bulan</p>
      <div class="history-actions">
        <button type="button" class="text-button load-history" data-index="${index}">Buka</button>
        <button type="button" class="icon-button delete-history" data-index="${index}" title="Hapus">×</button>
      </div>
    </article>
  `).join('');
  els.historyList.querySelectorAll('.load-history').forEach((button) => {
    button.addEventListener('click', () => loadHistory(Number(button.dataset.index)));
  });
  els.historyList.querySelectorAll('.delete-history').forEach((button) => {
    button.addEventListener('click', () => deleteHistory(Number(button.dataset.index)));
  });
  els.historyList.querySelectorAll('.rename-history').forEach((button) => {
    button.addEventListener('click', () => renameHistory(Number(button.dataset.index)));
  });
}

function saveSimulation() {
  if (!state.result) return showToast('Belum ada hasil simulasi');
  const history = getHistory();
  const name = `Simulasi ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}`;
  history.unshift({
    name,
    createdAt: new Date().toISOString(),
    propertyPrice: state.result.propertyPrice,
    downPayment: state.result.downPayment,
    principal: state.result.principal,
    annualRate: state.result.annualRate,
    tenor: state.result.tenor,
    monthlyPayment: state.result.monthlyPayment,
    totalInterest: state.result.totalInterest,
    totalPayment: state.result.totalPayment,
  });
  if (!writeJson('homefin-history', history.slice(0, 20))) return showToast('Riwayat gagal disimpan');
  renderHistory();
  showToast('Simulasi berhasil disimpan');
}

function loadHistory(index) {
  const item = getHistory()[index];
  if (!item) return;
  els.propertyPrice.value = new Intl.NumberFormat('id-ID').format(item.propertyPrice);
  els.downPayment.value = new Intl.NumberFormat('id-ID').format(item.downPayment);
  els.dpPercent.value = item.propertyPrice ? (item.downPayment / item.propertyPrice * 100).toFixed(1) : 0;
  els.interestRate.value = item.annualRate;
  els.tenor.value = item.tenor;
  document.querySelectorAll('.tenor-option').forEach((button) => button.classList.toggle('active', Number(button.dataset.years) === item.tenor));
  els.interestMode.value = 'annuity';
  els.periodConfig.classList.add('hidden');
  closeHistory();
  calculateAll();
  showToast('Simulasi riwayat dibuka');
}

function deleteHistory(index) {
  const history = getHistory();
  history.splice(index, 1);
  writeJson('homefin-history', history);
  renderHistory();
  showToast('Simulasi dihapus');
}

function renameHistory(index) {
  const history = getHistory();
  const newName = window.prompt('Nama simulasi baru', history[index]?.name || '');
  if (!newName?.trim()) return;
  history[index].name = newName.trim();
  writeJson('homefin-history', history);
  renderHistory();
  showToast('Nama simulasi diperbarui');
}

function clearHistory() {
  if (getHistory().length === 0) return showToast('Riwayat sudah kosong');
  if (!window.confirm('Hapus semua riwayat simulasi?')) return;
  writeJson('homefin-history', []);
  els.historyComparison.innerHTML = '';
  renderHistory();
  showToast('Semua riwayat dihapus');
}

function compareHistory() {
  const history = getHistory();
  const selected = [...els.historyList.querySelectorAll('.history-checkbox:checked')].map((input) => history[Number(input.dataset.index)]);
  if (selected.length < 2) return showToast('Pilih minimal 2 riwayat');
  if (selected.length > 3) return showToast('Maksimal 3 riwayat');
  els.historyComparison.innerHTML = `
    <div class="history-compare-grid">
      ${selected.map((item) => `
        <article>
          <strong>${item.name}</strong>
          <span>Cicilan: ${formatCurrency(item.monthlyPayment)}</span>
          <span>Total bunga: ${formatCurrency(item.totalInterest)}</span>
          <span>Tenor: ${item.tenor} tahun</span>
        </article>
      `).join('')}
    </div>
  `;
}

function openHistory() {
  renderHistory();
  els.historyDrawer.classList.add('open');
  els.historyDrawer.setAttribute('aria-hidden', 'false');
  els.drawerBackdrop.classList.add('open');
}
function closeHistory() {
  els.historyDrawer.classList.remove('open');
  els.historyDrawer.setAttribute('aria-hidden', 'true');
  els.drawerBackdrop.classList.remove('open');
}

els.saveSimulation.addEventListener('click', saveSimulation);
els.historyButton.addEventListener('click', openHistory);
els.closeHistory.addEventListener('click', closeHistory);
els.drawerBackdrop.addEventListener('click', closeHistory);
els.clearHistory.addEventListener('click', clearHistory);
els.compareHistory.addEventListener('click', compareHistory);

let toastTimer;
function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => els.toast.classList.remove('show'), 3200);
}

els.resetButton.addEventListener('click', () => {
  els.propertyPrice.value = '500.000.000';
  els.downPayment.value = '100.000.000';
  els.dpPercent.value = '20';
  els.interestRate.value = '8.5';
  els.tenor.value = '20';
  els.interestMode.value = 'annuity';
  els.periodConfig.classList.add('hidden');
  document.querySelectorAll('.tenor-option').forEach((button) => button.classList.toggle('active', button.dataset.years === '20'));
  calculateAll();
  showToast('Simulasi dikembalikan ke nilai awal');
});

els.themeButton.addEventListener('click', () => {
  document.body.classList.toggle('dark-theme');
  els.themeButton.innerHTML = document.body.classList.contains('dark-theme') ? '<i data-lucide="sun"></i>' : '<i data-lucide="moon"></i>';
  createIcons({ icons: { Sun, Moon } });
});

async function downloadPdf() {
  if (!state.result) return showToast('Belum ada hasil simulasi');
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const input = getInputState();
  const costs = calculateAdditionalCosts(input.propertyPrice, input.downPayment, state.costs);
  const affordability = calculateAffordability({
    grossIncome: parseNumber(els.grossIncome.value),
    netIncome: parseNumber(els.netIncome.value),
    livingExpenses: parseNumber(els.livingExpenses.value),
    existingDebt: parseNumber(els.existingDebt.value),
    mortgagePayment: state.result.monthlyPayment,
  });

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 595, 82, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('HomeFin', 40, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Laporan Simulasi KPR', 40, 62);

  doc.setTextColor(30, 58, 95);
  doc.setFontSize(11);
  doc.text(`Tanggal simulasi: ${new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short' }).format(new Date())}`, 40, 110);
  doc.text('Ringkasan Pembiayaan', 40, 138);
  doc.setDrawColor(226, 232, 240);
  doc.line(40, 146, 555, 146);

  autoTable(doc, {
    startY: 160,
    head: [['Konfigurasi', 'Nilai']],
    body: [
      ['Harga Properti', formatCurrency(input.propertyPrice)],
      ['Uang Muka', formatCurrency(input.downPayment)],
      ['Pokok Pinjaman', formatCurrency(input.principal)],
      ['Suku Bunga', `${formatPercent(input.annualRate)}% per tahun`],
      ['Tenor', `${input.tenor} tahun`],
      ['Estimasi Cicilan Bulanan', formatCurrency(state.result.monthlyPayment)],
      ['Total Bunga', formatCurrency(state.result.totalInterest)],
      ['Total Pembayaran', formatCurrency(state.result.totalPayment)],
    ],
    styles: { fontSize: 9, cellPadding: 7 },
    headStyles: { fillColor: [59, 130, 246] },
  });

  const afterSummary = doc.lastAutoTable.finalY + 24;
  doc.setFontSize(11);
  doc.setTextColor(30, 58, 95);
  doc.text('Biaya Akuisisi Estimasi', 40, afterSummary);
  autoTable(doc, {
    startY: afterSummary + 10,
    head: [['Komponen', 'Estimasi']],
    body: [
      ...costs.items.map((item) => [item.name, formatCurrency(item.amount)]),
      ['Total biaya', formatCurrency(costs.total)],
      ['Dana awal diperlukan', formatCurrency(costs.upfrontFunds)],
    ],
    styles: { fontSize: 9, cellPadding: 7 },
    headStyles: { fillColor: [59, 130, 246] },
  });

  const afterCosts = doc.lastAutoTable.finalY + 24;
  doc.text('Ringkasan Kemampuan Membayar', 40, afterCosts);
  autoTable(doc, {
    startY: afterCosts + 10,
    body: [
      ['Rasio DTI', `${formatPercent(affordability.dti)}%`],
      ['Sisa penghasilan bulanan', formatCurrency(affordability.remainingIncome)],
      ['Status estimasi', affordability.affordable ? 'Dalam ambang referensi' : 'Tekanan keuangan tinggi'],
    ],
    styles: { fontSize: 9, cellPadding: 7 },
  });

  doc.addPage();
  doc.setTextColor(30, 58, 95);
  doc.setFontSize(14);
  doc.text('Visualisasi Keuangan', 40, 40);
  const principalImage = document.getElementById('principalChart')?.toDataURL('image/png', 1);
  const balanceImage = document.getElementById('balanceChart')?.toDataURL('image/png', 1);
  if (principalImage) doc.addImage(principalImage, 'PNG', 40, 65, 250, 175);
  if (balanceImage) doc.addImage(balanceImage, 'PNG', 305, 65, 250, 175);
  const annualImage = document.getElementById('annualChart')?.toDataURL('image/png', 1);
  if (annualImage) doc.addImage(annualImage, 'PNG', 40, 260, 515, 240);

  doc.addPage();
  doc.setTextColor(30, 58, 95);
  doc.setFontSize(14);
  doc.text('Jadwal Amortisasi', 40, 40);
  autoTable(doc, {
    startY: 55,
    head: [['Bulan', 'Cicilan', 'Pokok', 'Bunga', 'Sisa']],
    body: state.result.schedule.map((row) => [
      row.period,
      formatCurrency(row.payment),
      formatCurrency(row.principal),
      formatCurrency(row.interest),
      formatCurrency(row.closing),
    ]),
    styles: { fontSize: 7, cellPadding: 4, overflow: 'linebreak' },
    headStyles: { fillColor: [30, 58, 95] },
  });

  const disclaimer = 'Simulasi ini bersifat edukatif. Hasil bukan penawaran resmi, persetujuan kredit, penilaian pajak, atau jaminan suku bunga dari lembaga keuangan.';
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(disclaimer, 40, 815, { maxWidth: 515 });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setFontSize(8);
    doc.text(`HomeFin - Halaman ${page} dari ${pages}`, 40, 830);
  }
  doc.save('HomeFin-Simulasi-KPR.pdf');
  showToast('Laporan PDF berhasil dibuat');
}

els.downloadPdf.addEventListener('click', downloadPdf);

calculateAll();
