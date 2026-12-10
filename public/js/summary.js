import { API_BASE, periodInput, formatRupiah, normalizeKey } from "./shared.js";

// Summary card & alert DOM references matching HTML classes
const savingValueEl = document.querySelector(".summary-box--saving .box-value");
const incomeValueEl = document.querySelector(".summary-box--income .box-value");
const creditValueEl = document.querySelector(".summary-box--credit .box-value");
const assignValueEl = document.querySelector(".summary-box--highlight .box-value");
const planningAlertEl = document.querySelector(".planning-alert");

// Check whether a category matches one of the target names
function hasCategory(category, targets) {
  const key = normalizeKey(category);
  return targets.some((target) => normalizeKey(target) === key);
}

// Compute previous "YYYY-MM" string (e.g., "2026-12" -> "2026-11", "2026-01" -> "2025-12")
function getPreviousYearMonth(yearMonth) {
  const [yStr, mStr] = String(yearMonth || "").split("-");
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month) return "";

  const prevDate = new Date(year, month - 2, 1);
  const prevYear = prevDate.getFullYear();
  const prevMonth = String(prevDate.getMonth() + 1).padStart(2, "0");
  return `${prevYear}-${prevMonth}`;
}

// Format Rupiah amount as "Rp 150.000"
function setBoxAmount(element, amount) {
  if (!element) return;
  const numeric = Number(amount || 0);
  const sign = numeric < 0 ? "-" : "";
  element.innerHTML = `<span class="currency">Rp</span> ${sign}${formatRupiah(Math.abs(numeric))}`;
}

// Update the planning alert banner per budgeting rules:
// - Overlimit budgeting alert when total envelope budgets exceed Money to Assign
// - Alert when no money is assigned to envelopes yet
// - Alert when Money to Assign still has unassigned funds
function updatePlanningAlert({ totalEnvelopeBudget, moneyToAssign }) {
  if (!planningAlertEl) return;

  if (totalEnvelopeBudget > moneyToAssign) {
    const overAmount = totalEnvelopeBudget - moneyToAssign;
    planningAlertEl.style.display = "";
    planningAlertEl.innerHTML = `<p><strong>Overlimit budgeting alert:</strong> Total envelope budgets (Rp ${formatRupiah(totalEnvelopeBudget)}) exceed Money to Assign by Rp ${formatRupiah(overAmount)}</p>`;
    return;
  }

  if (totalEnvelopeBudget <= 0 && moneyToAssign > 0) {
    planningAlertEl.style.display = "";
    planningAlertEl.innerHTML = `<p><strong>Planning alert:</strong> You have not assigned any money to your budget (Rp ${formatRupiah(moneyToAssign)} available to assign)</p>`;
    return;
  }

  if (moneyToAssign > totalEnvelopeBudget) {
    const remainingToAssign = moneyToAssign - totalEnvelopeBudget;
    planningAlertEl.style.display = "";
    planningAlertEl.innerHTML = `<p><strong>Planning alert:</strong> You still have Rp ${formatRupiah(remainingToAssign)} left to assign</p>`;
    return;
  }

  // Hide alert when envelope budgets match Money to Assign
  planningAlertEl.style.display = "none";
}

// Safe JSON fetch helper that returns fallback if an endpoint is unavailable
async function fetchArrayOrFallback(url, fallback = []) {
  try {
    const response = await fetch(url);
    if (!response.ok) return fallback;
    const result = await response.json();
    return result.success && Array.isArray(result.data) ? result.data : fallback;
  } catch {
    return fallback;
  }
}

// Calculate and render Financial Summary cards & overlimit budgeting alert
export async function updateFinancialSummary({
  yearMonth = periodInput.value,
  currentEnvelopes = [],
  currentTransactions = [],
} = {}) {
  const prevYearMonth = getPreviousYearMonth(yearMonth);

  // Fetch all-time transactions (if GET /transaction exists) + previous month's envelopes & transactions
  const [allTransactions, prevEnvelopes, prevTransactions] = await Promise.all([
    fetchArrayOrFallback(`${API_BASE}/transaction`, currentTransactions),
    prevYearMonth
      ? fetchArrayOrFallback(`${API_BASE}/envelope/${encodeURIComponent(prevYearMonth)}`, [])
      : Promise.resolve([]),
    prevYearMonth
      ? fetchArrayOrFallback(`${API_BASE}/transaction/${encodeURIComponent(prevYearMonth)}`, [])
      : Promise.resolve([]),
  ]);

  // 1. Saving (all-time): accumulated savings across all periods regardless of month
  const savingAllTime = allTransactions
    .filter((tx) => hasCategory(tx.category, ["saving", "savings"]))
    .reduce((sum, tx) => sum + Number(tx.amount ?? 0), 0);

  // 2. Income (current month): income from the active month
  const incomeCurrentMonth = currentTransactions
    .filter((tx) => hasCategory(tx.category, ["income"]))
    .reduce((sum, tx) => sum + Number(tx.amount ?? 0), 0);

  // 3. Credit (from previous month): leftover unassigned funds from the previous month
  const prevIncome = prevTransactions
    .filter((tx) => hasCategory(tx.category, ["income"]))
    .reduce((sum, tx) => sum + Number(tx.amount ?? 0), 0);

  const prevAssigned = prevEnvelopes
    .filter((env) => !hasCategory(env.category, ["income"]))
    .reduce((sum, env) => sum + Number(env.limit ?? 0), 0);

  const creditFromPrevMonth = Math.max(0, prevIncome - prevAssigned);

  // 4. Money to Assign: Current Month Income + Credit (from previous month)
  const moneyToAssign = incomeCurrentMonth + creditFromPrevMonth;

  // Sum of all envelope budgets (limits) for the current month (used for overlimit budgeting alert)
  const totalEnvelopeBudget = currentEnvelopes
    .filter((env) => !hasCategory(env.category, ["income"]))
    .reduce((sum, env) => sum + Number(env.limit ?? 0), 0);

  // Render summary cards
  setBoxAmount(savingValueEl, savingAllTime);
  setBoxAmount(incomeValueEl, incomeCurrentMonth);
  setBoxAmount(creditValueEl, creditFromPrevMonth);
  setBoxAmount(assignValueEl, moneyToAssign);

  // Evaluate overlimit budgeting alert and assignment status
  updatePlanningAlert({ totalEnvelopeBudget, moneyToAssign });
}