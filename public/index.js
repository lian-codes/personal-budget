const API_BASE = "http://localhost:3000";

const periodBtn = document.getElementById("period-btn");
const periodInput = document.getElementById("period-input");
const currentPeriod = document.getElementById("current-period");

const envelopeForm = document.querySelector(".envelope-form");
const categoryInput = document.getElementById("envelope-category");
const nameInput = document.getElementById("envelope-name");
const limitInput = document.getElementById("envelope-limit");
const submitBtn = envelopeForm.querySelector(".btn-submit");
const envelopesTbody = document.querySelector(".envelopes-table tbody");

const transactionForm = document.querySelector(".expense-form");
const trxDateInput = document.getElementById("expense-date");
const trxCategorySelect = document.getElementById("expense-category");
const trxEnvelopeSelect = document.getElementById("expense-envelope");
const trxDescriptionInput = document.getElementById("expense-description");
const trxAmountInput = document.getElementById("expense-amount");
const trxSubmitBtn = transactionForm?.querySelector(".btn-submit");
const transactionsTbody = document.querySelector(".transactions-table tbody");

let editingEnvId = null;
let editingTrxId = null;

let envelopesCache = [];
let transactionsCache = [];

const now = new Date();
const year = now.getFullYear();
const month = String(now.getMonth() + 1).padStart(2, "0");
periodInput.value = `${year}-${month}`;

function formatRupiah(amount) {
  return Number(amount || 0).toLocaleString("id-ID");
}

function toDateInputValue(dateValue) {
  if (!dateValue) return `${periodInput.value}-01`;
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return `${periodInput.value}-01`;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getBadgeClass(category) {
  const key = String(category || "").toLowerCase();
  return `badge badge--${key}`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizeKey(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
}

// [CHANGED] Rebuild #expense-category options dynamically from submitted envelopesCache
function syncTransactionCategoryOptions(envelopes, preferredCategory = "") {
  if (!trxCategorySelect) return;

  const previousValue = preferredCategory || trxCategorySelect.value;
  const uniqueCategories = [];
  const seen = new Set();

  for (const env of envelopes) {
    const rawCat = String(env.category || "").trim();
    const key = normalizeKey(rawCat);
    if (rawCat && !seen.has(key)) {
      seen.add(key);
      uniqueCategories.push(rawCat);
    }
  }

  if (!uniqueCategories.length) {
    trxCategorySelect.innerHTML = `<option value="">None</option>`;
    return;
  }

  trxCategorySelect.innerHTML = [
    `<option value="" disabled>Choose one</option>`,
    ...uniqueCategories.map(
      (cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(cat)}</option>`
    ),
  ].join("");

  const matchedOption = Array.from(trxCategorySelect.options).find(
    (opt) => normalizeKey(opt.value) === normalizeKey(previousValue)
  );

  if (matchedOption) {
    trxCategorySelect.value = matchedOption.value;
  } else {
    trxCategorySelect.value = uniqueCategories[0];
  }
}

// [CHANGED] Rebuild #expense-envelope options from submitted envelopesCache (optionally filtered by category)
function syncTransactionEnvelopeOptions(
  envelopes,
  selectedCategory = trxCategorySelect?.value || "",
  preferredEnvId = ""
) {
  if (!trxEnvelopeSelect) return;

  const previousEnvId = preferredEnvId || trxEnvelopeSelect.value;
  const catKey = normalizeKey(selectedCategory);

  const filteredEnvelopes = catKey
    ? envelopes.filter((env) => normalizeKey(env.category) === catKey)
    : envelopes;

  if (!filteredEnvelopes.length) {
    trxEnvelopeSelect.innerHTML = `<option value="">None</option>`;
    return;
  }

  trxEnvelopeSelect.innerHTML = [
    `<option value="" disabled>Select envelope</option>`,
    ...filteredEnvelopes.map(
      (env) =>
        `<option value="${escapeHtml(env.envId)}">${escapeHtml(env.envelope)}</option>`
    ),
  ].join("");

  if (
    previousEnvId &&
    filteredEnvelopes.some((env) => env.envId === previousEnvId)
  ) {
    trxEnvelopeSelect.value = previousEnvId;
  } else {
    trxEnvelopeSelect.value = filteredEnvelopes[0].envId;
  }
}

// [ADDED] Keep both transaction dropdowns synced with latest envelopesCache
function syncTransactionDropdowns(preferredCategory = "", preferredEnvId = "") {
  syncTransactionCategoryOptions(envelopesCache, preferredCategory);
  syncTransactionEnvelopeOptions(
    envelopesCache,
    trxCategorySelect?.value || preferredCategory,
    preferredEnvId
  );
}

function resetEnvelopeForm() {
  editingEnvId = null;
  submitBtn.textContent = "+ Save Envelope";
  envelopeForm.reset();
  categoryInput.value = "Expenses";
}

function resetTransactionForm() {
  if (!transactionForm) return;
  editingTrxId = null;
  if (trxSubmitBtn) {
    trxSubmitBtn.textContent = "+ Add Spending";
  }
  transactionForm.reset();
  if (trxDateInput) {
    const defaultDay =
      periodInput.value === `${year}-${month}`
        ? String(now.getDate()).padStart(2, "0")
        : "01";
    trxDateInput.value = `${periodInput.value}-${defaultDay}`;
  }
  // [ADDED] Re-apply dynamic options after form.reset() clears <select> elements
  syncTransactionDropdowns();
}

function updateLabel() {
  const [selectedYear, selectedMonth] = periodInput.value.split("-");
  if (!selectedYear || !selectedMonth) return;

  currentPeriod.textContent = new Date(
    Number(selectedYear),
    Number(selectedMonth) - 1,
    1
  ).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });
}

async function fetchEnvelopes(yearMonth) {
  if (!yearMonth) return;

  try {
    const response = await fetch(
      `${API_BASE}/envelope/${encodeURIComponent(yearMonth)}`
    );
    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Failed to fetch envelopes");
    }

    envelopesCache = result.data || [];
    renderEnvelopes(envelopesCache);
    // [ADDED] Update transaction category & envelope dropdowns from submitted envelopes
    syncTransactionDropdowns();
  } catch (error) {
    console.error("Error fetching envelopes:", error);
    envelopesCache = [];
    // [ADDED] Clear transaction dropdowns when envelope fetch fails
    syncTransactionDropdowns();

    envelopesTbody.innerHTML = `
      <tr>
        <td colspan="6">Could not load envelopes: ${escapeHtml(error.message)}</td>
      </tr>
    `;
  }
}

function renderEnvelopes(envelopes) {
  if (!envelopes.length) {
    envelopesTbody.innerHTML = `
      <tr>
        <td colspan="6">No envelopes found for ${escapeHtml(currentPeriod.textContent)}.</td>
      </tr>
    `;
    return;
  }

  envelopesTbody.innerHTML = envelopes
    .map((env) => {
      const limit = Number(env.limit ?? 0);
      const used = Number(env.used ?? 0);
      const remaining =
        env.remaining !== undefined ? Number(env.remaining) : limit - used;

      return `
        <tr data-env-id="${escapeHtml(env.envId)}">
          <td>${escapeHtml(env.envelope)}</td>
          <td><span class="${getBadgeClass(env.category)}">${escapeHtml(env.category)}</span></td>
          <td class="cell-amount"><span class="currency">Rp</span> ${formatRupiah(limit)}</td>
          <td class="cell-amount"><span class="currency">Rp</span> ${formatRupiah(used)}</td>
          <td class="cell-amount"><span class="currency">Rp</span> ${formatRupiah(remaining)}</td>
          <td class="cell-actions">
            <button type="button" class="btn-action btn-edit" data-action="edit" data-env-id="${escapeHtml(env.envId)}">Edit</button>
            <button type="button" class="btn-action btn-delete" data-action="delete" data-env-id="${escapeHtml(env.envId)}">Delete</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

async function fetchTransactions(yearMonth) {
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
  } catch (error) {
    console.error("Error fetching transactions:", error);
    transactionsCache = [];
    transactionsTbody.innerHTML = `
      <tr>
        <td colspan="6">Could not load transactions: ${escapeHtml(error.message)}</td>
      </tr>
    `;
  }
}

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
      const envelopeLabel = tx.envelopeName || tx.envelope || tx.envId || "-";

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

// [ADDED] Filter #expense-envelope options whenever #expense-category changes
if (trxCategorySelect) {
  trxCategorySelect.addEventListener("change", () => {
    syncTransactionEnvelopeOptions(envelopesCache, trxCategorySelect.value);
  });
}

envelopeForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const yearMonth = periodInput.value;
  const payload = {
    category: categoryInput.value,
    envelope: nameInput.value.trim(),
    limit: Number(limitInput.value),
  };

  try {
    const isEditing = Boolean(editingEnvId);
    const url = isEditing
      ? `${API_BASE}/envelope/${encodeURIComponent(yearMonth)}/${encodeURIComponent(editingEnvId)}`
      : `${API_BASE}/envelope/${encodeURIComponent(yearMonth)}`;
    const method = isEditing ? "PUT" : "POST";

    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Failed to save envelope");
    }

    resetEnvelopeForm();
    await Promise.all([fetchEnvelopes(yearMonth), fetchTransactions(yearMonth)]);
  } catch (error) {
    console.error("Error saving envelope:", error);
    alert(error.message);
  }
});

envelopesTbody.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const { action, envId } = button.dataset;
  const yearMonth = periodInput.value;

  if (action === "edit") {
    const row = button.closest("tr");
    const cells = row.querySelectorAll("td");
    const envelopeName = cells[0]?.textContent.trim() || "";
    const categoryValue = cells[1]?.textContent.trim() || "Expenses";
    const rawLimitDigits = (cells[2]?.textContent || "").replace(/[^\d]/g, "");

    editingEnvId = envId;
    categoryInput.value = categoryValue;
    nameInput.value = envelopeName;
    limitInput.value = rawLimitDigits ? Number(rawLimitDigits) : 0;
    submitBtn.textContent = "Update Envelope";
    nameInput.focus();
    return;
  }

  if (action === "delete") {
    try {
      const response = await fetch(
        `${API_BASE}/envelope/${encodeURIComponent(yearMonth)}/${encodeURIComponent(envId)}`,
        { method: "DELETE" }
      );

      if (response.status !== 204) {
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.message || "Failed to delete envelope");
      }

      if (editingEnvId === envId) {
        resetEnvelopeForm();
      }

      await Promise.all([fetchEnvelopes(yearMonth), fetchTransactions(yearMonth)]);
    } catch (error) {
      console.error("Error deleting envelope:", error);
      alert(error.message);
    }
  }
});

if (transactionForm) {
  transactionForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const yearMonth = periodInput.value;
    // [CHANGED] #expense-envelope option value is now env.envId directly
    const selectedEnvId = trxEnvelopeSelect?.value || "";
    const matchedEnvelope =
      envelopesCache.find((e) => e.envId === selectedEnvId) || null;

    if (!matchedEnvelope) {
      alert("Please select a valid envelope for this period.");
      return;
    }

    const payload = {
      envId: matchedEnvelope.envId,
      envelope: matchedEnvelope.envelope,
      category: matchedEnvelope.category,
      date: trxDateInput?.value || `${yearMonth}-01`,
      description: trxDescriptionInput?.value.trim() || "",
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
      await Promise.all([fetchTransactions(yearMonth), fetchEnvelopes(yearMonth)]);
    } catch (error) {
      console.error("Error saving transaction:", error);
      alert(error.message);
    }
  });
}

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
      // [CHANGED] Sync category and envelope dropdowns to the transaction's category and envId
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

        await Promise.all([fetchTransactions(yearMonth), fetchEnvelopes(yearMonth)]);
      } catch (error) {
        console.error("Error deleting transaction:", error);
        alert(error.message);
      }
    }
  });
}

periodBtn.addEventListener("click", () => {
  try {
    periodInput.showPicker();
  } catch {
    periodInput.click();
  }
});

async function handlePeriodChange() {
  updateLabel();
  resetEnvelopeForm();
  resetTransactionForm();
  await Promise.all([
    fetchEnvelopes(periodInput.value),
    fetchTransactions(periodInput.value),
  ]);
}

periodInput.addEventListener("change", handlePeriodChange);

handlePeriodChange();