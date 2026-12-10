import {
  API_BASE,
  periodInput,
  currentPeriod,
  currentYear,
  currentMonth,
  currentDay,
  formatRupiah,
  toDateInputValue,
  getBadgeClass,
  escapeHtml,
  normalizeKey,
  updatePeriodLabel,
} from "./shared.js";
import {
  fetchEnvelopes,
  resetEnvelopeForm,
  getEnvelopesCache,
  setEnvelopesChangedListener,
} from "./envelope.js";
import { renderCategoryBreakdown } from "./breakdown.js";
import { updateFinancialSummary } from "./summary.js";

// Transactions form & table DOM references
const transactionForm = document.querySelector(".expense-form");
const trxDateInput = document.getElementById("expense-date");
const trxCategorySelect = document.getElementById("expense-category");
const trxEnvelopeSelect = document.getElementById("expense-envelope");
const trxDescriptionInput = document.getElementById("expense-description");
const trxAmountInput = document.getElementById("expense-amount");
const trxSubmitBtn = transactionForm?.querySelector(".btn-submit");
const transactionsTbody = document.querySelector(".transactions-table tbody");

// null means create mode (POST); a string trxId means edit mode (PUT)
let editingTrxId = null;

// Latest transactions fetched for the active YYYY-MM period
let transactionsCache = [];

// Helper to check if a category is "Income"
function isIncomeCategory(category) {
  return normalizeKey(category) === "income";
}

// Recompute and render Financial Summary cards for the active period
async function refreshSummary(yearMonth = periodInput.value) {
  await updateFinancialSummary({
    yearMonth,
    currentEnvelopes: getEnvelopesCache(),
    currentTransactions: transactionsCache,
  });
}

// Rebuild #expense-category options dynamically from submitted envelopes + "Income"
function syncTransactionCategoryOptions(envelopes, preferredCategory = "") {
  if (!trxCategorySelect) return;

  const previousValue = preferredCategory || trxCategorySelect.value;
  const uniqueCategories = [];
  const seen = new Set();

  // Collect unique categories from current envelopes
  for (const env of envelopes) {
    const rawCat = String(env.category || "").trim();
    const key = normalizeKey(rawCat);
    if (rawCat && !seen.has(key)) {
      seen.add(key);
      uniqueCategories.push(rawCat);
    }
  }

  // Always include "Income" so income transactions can be recorded directly
  if (!seen.has("income")) {
    seen.add("income");
    uniqueCategories.push("Income");
  }

  trxCategorySelect.innerHTML = [
    `<option value="" disabled>Select category</option>`,
    ...uniqueCategories.map(
      (cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`
    ),
  ].join("");

  // Restore previous or preferred category if still present
  const matchedOption = Array.from(trxCategorySelect.options).find(
    (opt) => normalizeKey(opt.value) === normalizeKey(previousValue)
  );

  trxCategorySelect.value = matchedOption ? matchedOption.value : uniqueCategories[0];
}

// Rebuild #expense-envelope options from submitted envelopes matching selectedCategory
function syncTransactionEnvelopeOptions(
  envelopes,
  selectedCategory = trxCategorySelect?.value || "",
  preferredEnvId = ""
) {
  if (!trxEnvelopeSelect) return;

  // Income transactions do not deduct from a budget envelope
  if (isIncomeCategory(selectedCategory)) {
    trxEnvelopeSelect.innerHTML = `<option value="">Not required for Income</option>`;
    trxEnvelopeSelect.value = "";
    trxEnvelopeSelect.disabled = true;
    return;
  }

  trxEnvelopeSelect.disabled = false;
  const previousEnvId = preferredEnvId || trxEnvelopeSelect.value;
  const catKey = normalizeKey(selectedCategory);

  const filteredEnvelopes = catKey
    ? envelopes.filter((env) => normalizeKey(env.category) === catKey)
    : envelopes;

  if (!filteredEnvelopes.length) {
    trxEnvelopeSelect.innerHTML = `<option value="">No envelopes available</option>`;
    return;
  }

  trxEnvelopeSelect.innerHTML = [
    `<option value="" disabled>Select envelope</option>`,
    ...filteredEnvelopes.map(
      (env) =>
        `<option value="${escapeHtml(env.envId)}">${escapeHtml(env.envelope)}</option>`
    ),
  ].join("");

  trxEnvelopeSelect.value =
    previousEnvId && filteredEnvelopes.some((env) => env.envId === previousEnvId)
      ? previousEnvId
      : filteredEnvelopes[0].envId;
}

// Sync both category and envelope selects together
function syncTransactionDropdowns(preferredCategory = "", preferredEnvId = "") {
  const envelopes = getEnvelopesCache();
  syncTransactionCategoryOptions(envelopes, preferredCategory);
  syncTransactionEnvelopeOptions(
    envelopes,
    trxCategorySelect?.value || preferredCategory,
    preferredEnvId
  );
}

// Reset transaction form back to create mode and apply default date & dropdown options
function resetTransactionForm() {
  if (!transactionForm) return;
  editingTrxId = null;
  if (trxSubmitBtn) {
    trxSubmitBtn.textContent = "+ Add Spending";
  }
  transactionForm.reset();

  if (trxDateInput) {
    const defaultDay =
      periodInput.value === `${currentYear}-${currentMonth}` ? currentDay : "01";
    trxDateInput.value = `${periodInput.value}-${defaultDay}`;
  }

  syncTransactionDropdowns();
}

// Fetch all transactions for a given "YYYY-MM" period and re-render table + breakdown
export async function fetchTransactions(yearMonth) {
  if (!yearMonth || !transactionsTbody) return;

  try {
    const response = await fetch(
      `${API_BASE}/transaction/${encodeURIComponent(yearMonth)}`
    );
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Failed to fetch transactions");
    }

    transactionsCache = result.data || [];
    renderTransactions(transactionsCache);
    renderCategoryBreakdown(transactionsCache);
  } catch (error) {
    console.error("Error fetching transactions:", error);
    transactionsCache = [];
    renderCategoryBreakdown([]);
    transactionsTbody.innerHTML = `
      <tr>
        <td colspan="6">Could not load transactions: ${escapeHtml(error.message)}</td>
      </tr>
    `;
  }
}

// Render transaction rows into .transactions-table tbody
function renderTransactions(transactions) {
  if (!transactionsTbody) return;

  if (!transactions.length) {
    transactionsTbody.innerHTML = `
      <tr>
        <td colspan="6">No transactions found for ${escapeHtml(currentPeriod.textContent)}.</td>
      </tr>
    `;
    return;
  }

  transactionsTbody.innerHTML = transactions
    .map((tx) => {
      const displayDate = toDateInputValue(tx.date);
      const categoryLabel = tx.category || "-";
      const envelopeLabel = isIncomeCategory(tx.category)
        ? "-"
        : tx.envelopeName || tx.envelope || tx.envId || "-";

      return `
        <tr data-trx-id="${escapeHtml(tx.trxId)}">
          <td class="cell-date">${escapeHtml(displayDate)}</td>
          <td><span class="${getBadgeClass(categoryLabel)}">${escapeHtml(categoryLabel)}</span></td>
          <td>${escapeHtml(envelopeLabel)}</td>
          <td class="cell-description">${escapeHtml(tx.description)}</td>
          <td class="cell-amount"><span class="currency">Rp</span> ${formatRupiah(tx.amount)}</td>
          <td class="cell-actions">
            <button type="button" class="btn-action btn-edit" data-trx-action="edit" data-trx-id="${escapeHtml(tx.trxId)}">Edit</button>
            <button type="button" class="btn-action btn-delete" data-trx-action="delete" data-trx-id="${escapeHtml(tx.trxId)}">Delete</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

// Re-filter envelope options whenever the selected category changes
if (trxCategorySelect) {
  trxCategorySelect.addEventListener("change", () => {
    syncTransactionEnvelopeOptions(getEnvelopesCache(), trxCategorySelect.value);
  });
}

// Handle transaction form submission for both creating (POST) and updating (PUT)
if (transactionForm) {
  transactionForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const yearMonth = periodInput.value;
    const selectedCategory = trxCategorySelect?.value || "";
    const isIncome = isIncomeCategory(selectedCategory);
    const selectedEnvId = trxEnvelopeSelect?.value || "";

    // Non-income transactions require a valid envelope for the selected period
    const matchedEnvelope = isIncome
      ? null
      : getEnvelopesCache().find((e) => e.envId === selectedEnvId) || null;

    if (!isIncome && !matchedEnvelope) {
      alert("Please select a valid envelope for this period.");
      return;
    }

    const cleanDescription = trxDescriptionInput?.value.trim() || "";
    const payload = isIncome
      ? {
          category: "Income",
          envelope: "Income",
          envId: `${yearMonth}--INCOME--INCOME`,
          date: trxDateInput?.value || `${yearMonth}-01`,
          description: cleanDescription || "Income",
          amount: Number(trxAmountInput?.value),
        }
      : {
          envId: matchedEnvelope.envId,
          envelope: matchedEnvelope.envelope,
          category: matchedEnvelope.category,
          date: trxDateInput?.value || `${yearMonth}-01`,
          description: cleanDescription,
          amount: Number(trxAmountInput?.value),
        };

    try {
      const isEditing = Boolean(editingTrxId);
      const url = isEditing
        ? `${API_BASE}/transaction/${encodeURIComponent(yearMonth)}/${encodeURIComponent(editingTrxId)}`
        : `${API_BASE}/transaction/${encodeURIComponent(yearMonth)}`;
      const method = isEditing ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to save transaction");
      }

      resetTransactionForm();

      // Refresh transactions, envelopes, and financial summary together
      await Promise.all([
        fetchTransactions(yearMonth),
        fetchEnvelopes(yearMonth),
      ]);
      await refreshSummary(yearMonth);
    } catch (error) {
      console.error("Error saving transaction:", error);
      alert(error.message);
    }
  });
}

// Handle Edit and Delete clicks on transaction rows via event delegation
if (transactionsTbody) {
  transactionsTbody.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-trx-action]");
    if (!button) return;

    const { trxAction, trxId } = button.dataset;
    const yearMonth = periodInput.value;

    if (trxAction === "edit") {
      const tx = transactionsCache.find((item) => item.trxId === trxId);
      if (!tx) return;

      editingTrxId = tx.trxId;
      if (trxDateInput) trxDateInput.value = toDateInputValue(tx.date);
      syncTransactionDropdowns(tx.category || "", tx.envId || "");
      if (trxDescriptionInput) trxDescriptionInput.value = tx.description || "";
      if (trxAmountInput) trxAmountInput.value = Number(tx.amount ?? 0);
      if (trxSubmitBtn) trxSubmitBtn.textContent = "Update Spending";
      trxDescriptionInput?.focus();
      return;
    }

    if (trxAction === "delete") {
      try {
        const response = await fetch(
          `${API_BASE}/transaction/${encodeURIComponent(yearMonth)}/${encodeURIComponent(trxId)}`,
          { method: "DELETE" }
        );

        if (response.status !== 204) {
          const errBody = await response.json().catch(() => ({}));
          throw new Error(errBody.message || "Failed to delete transaction");
        }

        if (editingTrxId === trxId) {
          resetTransactionForm();
        }

        // Refresh transactions, envelopes, and financial summary after deletion
        await Promise.all([
          fetchTransactions(yearMonth),
          fetchEnvelopes(yearMonth),
        ]);
        await refreshSummary(yearMonth);
      } catch (error) {
        console.error("Error deleting transaction:", error);
        alert(error.message);
      }
    }
  });
}

// Keep transaction dropdowns and financial summary in sync when envelopes change
setEnvelopesChangedListener(() => {
  syncTransactionDropdowns();
  refreshSummary(periodInput.value);
});

// Reload period label, reset forms, and fetch envelopes, transactions, and summary
async function handlePeriodChange() {
  updatePeriodLabel();
  resetEnvelopeForm();
  resetTransactionForm();
  await Promise.all([
    fetchEnvelopes(periodInput.value),
    fetchTransactions(periodInput.value),
  ]);
  await refreshSummary(periodInput.value);
}

periodInput.addEventListener("change", handlePeriodChange);

// Initial load on page startup
handlePeriodChange();