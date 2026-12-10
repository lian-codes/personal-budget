// Base URL for the Express backend API
export const API_BASE = "http://localhost:3000";

// Shared period DOM references
export const periodBtn = document.getElementById("period-btn");
export const periodInput = document.getElementById("period-input");
export const currentPeriod = document.getElementById("current-period");

// Current device date parts used for default month/day initialization
const now = new Date();
export const currentYear = now.getFullYear();
export const currentMonth = String(now.getMonth() + 1).padStart(2, "0");
export const currentDay = String(now.getDate()).padStart(2, "0");

// Initialize period input to current "YYYY-MM" on first load
periodInput.value = `${currentYear}-${currentMonth}`;

// Format numbers using Indonesian locale ("id-ID") with dot thousand separators
export function formatRupiah(amount) {
  return Number(amount || 0).toLocaleString("id-ID");
}

// Convert a Date or ISO date string into "YYYY-MM-DD" for date inputs and display
export function toDateInputValue(dateValue) {
  if (!dateValue) return `${periodInput.value}-01`;
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return `${periodInput.value}-01`;
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// Build CSS class name for category badges
export function getBadgeClass(category) {
  const key = String(category || "").toLowerCase();
  return `badge badge--${key}`;
}

// Escape HTML characters before injecting dynamic strings into innerHTML
export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Normalize text for case-insensitive, space-insensitive matching
export function normalizeKey(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");
}

// Update the visible period heading (e.g., "December 2026") from periodInput ("YYYY-MM")
export function updatePeriodLabel() {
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

// Open native month picker when clicking the custom period button
periodBtn.addEventListener("click", () => {
  try {
    periodInput.showPicker();
  } catch {
    periodInput.click();
  }
});