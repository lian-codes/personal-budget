import { formatRupiah, escapeHtml, normalizeKey } from "./shared.js";

// Category card configuration matching HTML classes and CSS palette variables
const CATEGORY_CONFIGS = [
  {
    key: "bills",
    label: "Bills",
    aliases: ["bills", "bill"],
    cardSelector: ".pie-card--bills",
    swatches: [
      "var(--bills-e1)",
      "var(--bills-e2)",
      "var(--bills-e3)",
    ],
  },
  {
    key: "expense",
    label: "Expense",
    aliases: ["expense", "expenses"],
    cardSelector: ".pie-card--expense",
    swatches: [
      "var(--expense-e1)",
      "var(--expense-e2)",
      "var(--expense-e3)",
    ],
  },
  {
    key: "savings",
    label: "Savings",
    aliases: ["savings", "saving"],
    cardSelector: ".pie-card--savings",
    swatches: [
      "var(--savings-e1)",
      "var(--savings-e2)",
      "var(--savings-e3)",
    ],
  },
];

// Match a transaction's category string to one of the configured breakdown categories
function matchesCategory(txCategory, aliases) {
  const normalized = normalizeKey(txCategory);
  return aliases.some((alias) => normalizeKey(alias) === normalized);
}

// Compute integer percentages that sum cleanly to 100 when total > 0
function computePercentages(values, total) {
  if (!values.length || total <= 0) {
    return values.map(() => 0);
  }

  const rawShares = values.map((val) => (val / total) * 100);
  const floored = rawShares.map((pct) => Math.floor(pct));
  let remainder = 100 - floored.reduce((acc, n) => acc + n, 0);

  const rankedIndices = rawShares
    .map((pct, idx) => ({ idx, frac: pct - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < remainder && i < rankedIndices.length; i += 1) {
    floored[rankedIndices[i].idx] += 1;
  }

  return floored;
}

// Build conic-gradient CSS string from slice percentages and swatch colors
function buildConicGradient(slices) {
  if (!slices.length) {
    return "conic-gradient(var(--border-color, #e5e7eb) 0% 100%)";
  }

  let cursor = 0;
  const stops = slices.map((slice, index) => {
    const start = cursor;
    const isLast = index === slices.length - 1;
    const end = isLast ? 100 : Math.min(100, cursor + slice.pct);
    cursor = end;
    return `${slice.swatch} ${start}% ${end}%`;
  });

  return `conic-gradient(${stops.join(", ")})`;
}

// Aggregate transactions within a category by envelope so each envelope is one slice
function groupTransactionsByEnvelope(transactions) {
  const groupedMap = new Map();

  for (const tx of transactions) {
    const amount = Math.max(0, Number(tx.amount ?? 0));
    const rawLabel = String(tx.envelopeName || tx.envelope || tx.envId || "Other").trim();
    const key = normalizeKey(rawLabel) || "other";

    if (!groupedMap.has(key)) {
      groupedMap.set(key, {
        name: rawLabel || "Other",
        amount: 0,
      });
    }

    groupedMap.get(key).amount += amount;
  }

  return Array.from(groupedMap.values());
}

// Render a single category card (Bills, Expense, or Savings) from transaction data
function renderCategoryCard(config, transactions) {
  const card = document.querySelector(config.cardSelector);
  if (!card) return;

  const totalEl = card.querySelector(".pie-card__total");
  const chartEl = card.querySelector(".pie-chart");
  const legendEl = card.querySelector(".pie-legend");

  const matchingTx = (transactions || []).filter((tx) =>
    matchesCategory(tx.category, config.aliases)
  );

  const groupedEnvelopes = groupTransactionsByEnvelope(matchingTx);
  const categoryTotal = groupedEnvelopes.reduce((sum, item) => sum + item.amount, 0);

  if (totalEl) {
    totalEl.innerHTML = `<span class="currency">Rp</span> ${formatRupiah(categoryTotal)}`;
  }

  if (!groupedEnvelopes.length || categoryTotal <= 0) {
    if (chartEl) {
      chartEl.style.setProperty(
        "--chart-gradient",
        "conic-gradient(var(--border-color, #e5e7eb) 0% 100%)"
      );
      chartEl.setAttribute(
        "aria-label",
        `${config.label} transaction breakdown: no data`
      );
    }

    if (legendEl) {
      legendEl.innerHTML = `
        <li class="legend-item">
          <span class="legend-name">No transactions</span>
          <span class="legend-pct">0%</span>
        </li>
      `;
    }
    return;
  }

  const amounts = groupedEnvelopes.map((item) => item.amount);
  const percentages = computePercentages(amounts, categoryTotal);

  const slices = groupedEnvelopes.map((item, idx) => ({
    name: item.name,
    amount: item.amount,
    pct: percentages[idx],
    swatch: config.swatches[idx % config.swatches.length],
  }));

  if (chartEl) {
    chartEl.style.setProperty("--chart-gradient", buildConicGradient(slices));
    const summaryText = slices
      .map((s) => `${s.name} ${s.pct}%`)
      .join(", ");
    chartEl.setAttribute(
      "aria-label",
      `${config.label} transaction breakdown: ${summaryText}`
    );
  }

  if (legendEl) {
    legendEl.innerHTML = slices
      .map(
        (slice) => `
          <li class="legend-item">
            <span class="legend-swatch" style="background: ${escapeHtml(slice.swatch)};"></span>
            <span class="legend-name">${escapeHtml(slice.name)}</span>
            <span class="legend-pct">${slice.pct}%</span>
          </li>
        `
      )
      .join("");
  }
}

// Render all category breakdown cards from the latest transactions array
export function renderCategoryBreakdown(transactions = []) {
  for (const config of CATEGORY_CONFIGS) {
    renderCategoryCard(config, transactions);
  }
}