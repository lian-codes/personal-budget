import {
  API_BASE,
  periodInput,
  currentPeriod,
  formatRupiah,
  getBadgeClass,
  escapeHtml,
} from "./shared.js";

// Envelopes form & table DOM references
const envelopeForm = document.querySelector(".envelope-form");
const categoryInput = document.getElementById("envelope-category");
const nameInput = document.getElementById("envelope-name");
const limitInput = document.getElementById("envelope-limit");
const submitBtn = envelopeForm.querySelector(".btn-submit");
const envelopesTbody = document.querySelector(".envelopes-table tbody");

// null means create mode (POST); a string envId means edit mode (PUT)
let editingEnvId = null;

// Latest envelopes fetched for the active YYYY-MM period
let envelopesCache = [];

// Optional callback registered by transactions.js so envelope changes refresh transactions too
let onEnvelopesChangedCallback = null;

// Allow transactions.js to register a sync hook when envelopes are fetched or mutated
export function setEnvelopesChangedListener(callback) {
  onEnvelopesChangedCallback = callback;
}

// Read-only accessor for currently cached envelopes of the active period
export function getEnvelopesCache() {
  return envelopesCache;
}

// Reset envelope form back to create mode
export function resetEnvelopeForm() {
  editingEnvId = null;
  submitBtn.textContent = "+ Save Envelope";
  envelopeForm.reset();
  categoryInput.value = "Expenses";
}

// Fetch all envelopes for a given "YYYY-MM" period and re-render the table
export async function fetchEnvelopes(yearMonth) {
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

    // Notify listeners (such as transaction dropdowns) that envelope data updated
    if (typeof onEnvelopesChangedCallback === "function") {
      onEnvelopesChangedCallback(envelopesCache);
    }
  } catch (error) {
    console.error("Error fetching envelopes:", error);
    envelopesCache = [];

    if (typeof onEnvelopesChangedCallback === "function") {
      onEnvelopesChangedCallback([]);
    }

    envelopesTbody.innerHTML = `
      <tr>
        <td colspan="6">Could not load envelopes: ${escapeHtml(error.message)}</td>
      </tr>
    `;
  }
}

// Render envelope rows into .envelopes-table tbody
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

// Handle envelope form submission for both creating (POST) and updating (PUT)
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
    await fetchEnvelopes(yearMonth);
  } catch (error) {
    console.error("Error saving envelope:", error);
    alert(error.message);
  }
});

// Handle Edit and Delete clicks on envelope rows via event delegation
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

      await fetchEnvelopes(yearMonth);
    } catch (error) {
      console.error("Error deleting envelope:", error);
      alert(error.message);
    }
  }
});