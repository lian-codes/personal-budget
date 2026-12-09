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

// Store the envId being edited; null means the form is in "create" mode
let editingEnvId = null;


const now = new Date(); // Get the current date and time from the user's device
const year = now.getFullYear(); // Extract the 4-digit year (e.g., 2026)
const month = String(now.getMonth() + 1).padStart(2, "0");
periodInput.value = `${year}-${month}`; // Initialize the month input to current "YYYY-MM"

// Format a number using Indonesian locale ("id-ID") so thousands use dots (e.g., 2000000 -> "2.000.000")
function formatRupiah(amount) {
  return Number(amount || 0).toLocaleString("id-ID");
}

// Build a CSS class name for category badges from the category string
function getBadgeClass(category) {
  const key = String(category || "").toLowerCase();
  return `badge badge--${key}`;
}

// Reset form state back to creating a new envelope
function resetEnvelopeForm() {
  editingEnvId = null; // Clear active edit ID so submitting sends POST instead of PUT
  submitBtn.textContent = "+ Save Envelope";  // Restore default submit button text
  envelopeForm.reset(); // Clear input values back to HTML defaults
  categoryInput.value = "Expenses";  // Explicitly set default category selection to "Bills"
}

// Convert periodInput value ("YYYY-MM") into a readable label like "December 2026"
function updateLabel() {
  const [selectedYear, selectedMonth] = periodInput.value.split("-"); // Split "2026-12" into ["2026", "12"]
  if (!selectedYear || !selectedMonth) return;

  // Build a Date on day 1 of that year/month (month - 1 because JS months start at 0)
  currentPeriod.textContent = new Date(
    Number(selectedYear),
    Number(selectedMonth) - 1,
    1
  // Format as full month name + 4-digit year in English
  ).toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });
}

// Fetch all envelopes for a given "YYYY-MM" period from the backend
async function fetchEnvelopes(yearMonth) {
  if (!yearMonth) return;

  try {
    // Send HTTP GET request to /envelope/:yearMonth (URL-encoded for safety)
    const response = await fetch(`${API_BASE}/envelope/${encodeURIComponent(yearMonth)}`);
    const result = await response.json();

    // Throw an error if HTTP status isn't 2xx or API returned success: false
    if (!response.ok || !result.success) {
      throw new Error(result.message || "Failed to fetch envelopes");
    }

    // Render returned envelopes array (or empty array if data is missing)
    renderEnvelopes(result.data || []);
  } catch (error) {
    console.error("Error fetching envelopes:", error);

    // Display an error message row spanning all 6 table columns
    envelopesTbody.innerHTML = `
      <tr>
        <td colspan="6">Could not load envelopes: ${error.message}</td>
      </tr>
    `;
  }
}

// Render envelope records into table rows inside envelopesTbody
function renderEnvelopes(envelopes) {
  // Show a friendly empty-state message when no envelopes exist for the selected month
  if (!envelopes.length) {
    envelopesTbody.innerHTML = `
      <tr>
        <td colspan="6">No envelopes found for ${currentPeriod.textContent}.</td>
      </tr>
    `;
    // Exit early after rendering empty row
    return;
  }

  // Map each envelope object into an HTML <tr> string, then join into one HTML string
  envelopesTbody.innerHTML = envelopes
    .map((env) => {
      
      const limit = Number(env.limit ?? 0); // Read numeric limit safely
      const used = Number(env.used ?? 0); // Read numeric used amount safely
      const remaining = env.remaining !== undefined ? Number(env.remaining) : limit - used; // Use backend virtual `remaining` if present, otherwise calculate limit minus used

      // Return markup for one envelope row, storing env.envId in data-env-id
      return `
        <tr data-env-id="${env.envId}">
          <td>${env.envelope}</td>
          <td><span class="${getBadgeClass(env.category)}">${env.category}</span></td>
          <td class="cell-amount"><span class="currency">Rp</span> ${formatRupiah(limit)}</td>
          <td class="cell-amount"><span class="currency">Rp</span> ${formatRupiah(used)}</td>
          <td class="cell-amount"><span class="currency">Rp</span> ${formatRupiah(remaining)}</td>
          <td class="cell-actions">
            <button type="button" class="btn-action btn-edit" data-action="edit" data-env-id="${env.envId}">Edit</button>
            <button type="button" class="btn-action btn-delete" data-action="delete" data-env-id="${env.envId}">Delete</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

// Handle form submission for both creating (POST) and updating (PUT) an envelope
envelopeForm.addEventListener("submit", async (event) => {
  
  event.preventDefault(); // Prevent default browser page reload on form submit

  // Read currently selected month period ("YYYY-MM")
  const yearMonth = periodInput.value;

  // Build JSON payload matching backend expected fields
  const payload = {
    category: categoryInput.value,
    envelope: nameInput.value.trim(),
    limit: Number(limitInput.value),
  };

  try {
    // Check whether we're editing an existing envelope or creating a new one
    const isEditing = Boolean(editingEnvId);
    // Pick PUT URL with editingEnvId when editing, or POST URL when creating
    const url = isEditing
      ? `${API_BASE}/envelope/${encodeURIComponent(yearMonth)}/${encodeURIComponent(editingEnvId)}`
      : `${API_BASE}/envelope/${encodeURIComponent(yearMonth)}`;
    // Pick HTTP method based on edit mode
    const method = isEditing ? "PUT" : "POST";

    // Send request with JSON body
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    // Parse JSON response from backend
    const result = await response.json();

    // Throw error if save failed on the server
    if (!response.ok || !result.success) {
      throw new Error(result.message || "Failed to save envelope");
    }

    // Reset form back to create mode
    resetEnvelopeForm();
    // Refresh table so changes (including any recomputed envId) appear immediately
    await fetchEnvelopes(yearMonth);
  } catch (error) {
    console.error("Error saving envelope:", error);
    alert(error.message);
  }
});

// Handle clicks on Edit and Delete buttons inside the table using event delegation
envelopesTbody.addEventListener("click", async (event) => {
  // Find nearest ancestor/self button that has a data-action attribute
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  // Extract action ("edit" or "delete") and envId from data-* attributes
  const { action, envId } = button.dataset;
  const yearMonth = periodInput.value;

  // Handle Edit button click
  if (action === "edit") {
    const row = button.closest("tr"); // Locate the parent table row for this button
    const cells = row.querySelectorAll("td"); // Get all <td> cells in that row
    const envelopeName = cells[0]?.textContent.trim() || ""; // Read envelope name from column 0
    const categoryValue = cells[1]?.textContent.trim() || "Expenses"; // Read category text from column 1
    const rawLimitDigits = (cells[2]?.textContent || "").replace(/[^\d]/g, ""); // Strip non-digits (like "Rp", spaces, dots) from column 2 to get raw numeric limit

    // Enter edit mode for this envelope ID
    editingEnvId = envId;
    categoryInput.value = categoryValue; // Populate category dropdown
    nameInput.value = envelopeName; // Populate envelope name input
    limitInput.value = rawLimitDigits ? Number(rawLimitDigits) : 0; // Populate limit input with numeric value
    submitBtn.textContent = "Update Envelope";  // Change button label to signal update mode
    nameInput.focus(); // Move cursor focus to envelope name input
    return;
  }

  // Handle Delete button click
  if (action === "delete") {
    try {
      // Send HTTP DELETE request for this envelope
      const response = await fetch(
        `${API_BASE}/envelope/${encodeURIComponent(yearMonth)}/${encodeURIComponent(envId)}`,
        { method: "DELETE" }
      );

      // Backend returns 204 No Content on successful delete
      if (response.status !== 204) {
        // Attempt to parse error JSON if available
        const errBody = await response.json().catch(() => ({}));
        throw new Error(errBody.message || "Failed to delete envelope");
      }

      // If the user was editing the deleted envelope, reset the form
      if (editingEnvId === envId) {
        resetEnvelopeForm();
      }

      // Refresh table rows after deletion
      await fetchEnvelopes(yearMonth);
    } catch (error) {
      console.error("Error deleting envelope:", error);
      alert(error.message);
    }
  }
});

// Open the native browser month picker when the custom header button is clicked
periodBtn.addEventListener("click", () => {
  try {
    // Modern browsers support showPicker() on <input type="month">
    periodInput.showPicker();
  } catch {
    // Fallback for browsers that don't support showPicker()
    periodInput.click();
  }
});

// Run label update, form reset, and envelope fetch whenever the period changes
async function handlePeriodChange() {
  updateLabel(); // Update visible month heading
  resetEnvelopeForm(); // Reset any in-progress edit form
  await fetchEnvelopes(periodInput.value); // Load envelopes for the newly selected month
}

// Listen for month changes on periodInput
periodInput.addEventListener("change", handlePeriodChange);

// Trigger initial UI sync and data load when the script first runs
handlePeriodChange();