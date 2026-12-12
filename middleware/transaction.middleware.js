import Envelope from "../model/envelope.model.js";
import Transaction from "../model/transaction.model.js";
export { validateYearMonth } from "./envelope.middleware.js";

const TRX_ID_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])--[A-Z0-9-]+--[A-Z0-9-]+--\d{3}$/;
const ENV_ID_REGEX = /^\d{4}-(0[1-9]|1[0-2])--[A-Z0-9-]+--[A-Z0-9-]+$/;

const badRequest = (res, message) =>
  res.status(400).json({ success: false, message });

const toCode = (text) => {
  return String(text)
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
  };

const toYearMonth = (date) => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  };

const formatDateYMD = (dateValue) => {
  const d = dateValue instanceof Date && !Number.isNaN(dateValue) ? dateValue : new Date();
  const dd = String(d.getDate()).padStart(2, "0");

  return `${toYearMonth(d)}-${dd}`;
};

const buildNextTrxId = (existingTrxId, validatedTrxBody) => {
  const parts = String(existingTrxId).split("--");
  const shortId = parts[parts.length - 1] || "001";
  const ymd = formatDateYMD(validatedTrxBody.date);

  return `${ymd}--${toCode(validatedTrxBody.category)}--${toCode(validatedTrxBody.envelopeName)}--${shortId}`;
};

// PUT / DELETE -- Validates Trx Id --> req.validatedTrxId
export const validateTrxId = async (req, res, next) => {
  try {
    const trxId = req.params.trxId?.trim();

    if (!trxId || !TRX_ID_REGEX.test(trxId)) {
      return badRequest(res, "Invalid trxId format. Expected YYYY-MM-DD--CATEGORY--ENVELOPE--001.");
    }

    const trxData = await Transaction.findOne({ trxId });
    if (!trxData) {
      return res.status(404).json({ success: false, message: "Transaction not found" });
    }

    req.validatedTrxId = trxId;

    return next();
  } catch (error) {
    return next(error);
  }
};

// POST -- Validates Trx Body --> req.validatedTrxBody
const EXEMPT_CATEGORY_CONFIG = {
  INCOME: { category: "Income", defaultEnvelope: "Income" },
  SAVINGS: { category: "Savings", defaultEnvelope: "Savings" },
};

export const validateTrxBody = async (req, res, next) => {
  try {
    const yearMonth = req.yearMonth || req.params.yearMonth;
    const { envId, category, envelope, date, description, amount } = req.body;

    const cleanCategory = typeof category === "string" ? category.trim() : "";
    const cleanEnvelope = typeof envelope === "string" ? envelope.trim() : "";
    const cleanDescription = typeof description === "string" ? description.trim() : description;
    const numericAmount = Number(amount);

    if (!cleanCategory || !date || amount === "" || amount == null) {
      return badRequest(res, "category, date, and amount are required.");
    }
    if (!Number.isFinite(numericAmount) || numericAmount < 0) {
      return badRequest(res, "Transaction amount must be a valid non-negative number.");
    }

    const parsedDate = new Date(date);
    if (Number.isNaN(parsedDate.getTime())) {
      return badRequest(res, "Invalid transaction date.");
    }

    const dateYearMonth = toYearMonth(parsedDate);
    if (yearMonth && dateYearMonth !== yearMonth) {
      return badRequest(
        res,
        `Transaction date (${dateYearMonth}) must fall within period ${yearMonth}.`
      );
    }

    const activePeriod = yearMonth || dateYearMonth;
    const categoryCode = toCode(cleanCategory);
    const exemptConfig = EXEMPT_CATEGORY_CONFIG[categoryCode];

    // Consolidated path for INCOME and SAVINGS (no Envelope document needed)
    if (exemptConfig) {
      req.validatedTrxBody = {
        envId: `${activePeriod}--${categoryCode}--${categoryCode}`,
        envelope: null,
        category: exemptConfig.category,
        envelopeName: cleanEnvelope || exemptConfig.defaultEnvelope,
        date: parsedDate,
        description: cleanDescription,
        amount: numericAmount,
      };
      return next();
    }

    // Standard envelope-backed transaction
    const cleanEnvId = typeof envId === "string" ? envId.trim() : "";
    if (!cleanEnvId || !ENV_ID_REGEX.test(cleanEnvId)) {
      return badRequest(res, "Valid envId is required (YYYY-MM--CATEGORY--ENVELOPE).");
    }

    const [envYearMonth] = cleanEnvId.split("--");
    if (yearMonth && envYearMonth !== yearMonth) {
      return badRequest(res, `Envelope '${cleanEnvId}' does not match period '${yearMonth}'.`);
    }

    const targetEnvelope = await Envelope.findOne({ envId: cleanEnvId });
    if (!targetEnvelope) {
      return res.status(404).json({ success: false, message: `Envelope '${cleanEnvId}' not found.` });
    }

    if (categoryCode !== toCode(targetEnvelope.category)) {
      return badRequest(res, `Category '${cleanCategory}' does not match envelope '${cleanEnvId}'.`);
    }

    if (cleanEnvelope && toCode(cleanEnvelope) !== toCode(targetEnvelope.envelope)) {
      return badRequest(
        res,
        `Envelope '${cleanEnvelope}' does not match envId '${cleanEnvId}'.`
      );
    }

    req.validatedTrxBody = {
      envId: targetEnvelope.envId,
      envelope: targetEnvelope._id,
      category: cleanCategory || targetEnvelope.category,
      envelopeName: cleanEnvelope || targetEnvelope.envelope,
      date: parsedDate,
      description: cleanDescription,
      amount: numericAmount,
    };

    return next();
  } catch (error) {
    return next(error);
  }
};

// PUT -- Validates Trx Update --> req.validatedTrxUpdate
export const validateTrxUpdate = async (req, res, next) => {
  try {
    const currentTrxData = await Transaction.findOne({ trxId: req.validatedTrxId });

    if (!currentTrxData) {
      return res.status(404).json({ success: false, message: "Transaction not found." });
    }

    const { date, category, envelope, description, amount } = req.body;

    // 1. Amount: use req.body if provided, otherwise keep currentTrxData.amount
    let nextAmount = currentTrxData.amount;
    if (amount !== undefined && amount !== null && amount !== "") {
      const numericAmount = Number(amount);
      if (!Number.isFinite(numericAmount) || numericAmount < 0) {
        return badRequest(res, "Transaction amount must be a valid non-negative number.");
      }
      nextAmount = numericAmount;
    }

    // 2. Date: use req.body if provided, otherwise keep currentTrxData.date
    let nextDate = currentTrxData.date;
    if (date !== undefined && date !== null && date !== "") {
      const parsedDate = new Date(date);
      if (Number.isNaN(parsedDate.getTime())) {
        return badRequest(res, "Invalid transaction date.");
      }
      nextDate = parsedDate;
    }

    // Target period always follows nextDate so cross-month edits move to the new month
    const targetPeriod = toYearMonth(nextDate);

    // 3. Description: use req.body if provided, otherwise keep currentTrxData.description
    const nextDescription =
      description !== undefined
        ? typeof description === "string"
          ? description.trim()
          : ""
        : currentTrxData.description;

    // 4. Category & envelope: use req.body if provided, otherwise keep currentTrxData values
    const cleanCategory = typeof category === "string" ? category.trim() : "";
    const cleanEnvelope = typeof envelope === "string" ? envelope.trim() : "";

    const nextCategory = cleanCategory || currentTrxData.category;
    const categoryCode = toCode(nextCategory);

    let nextEnvId;
    let nextEnvelopeRef;
    let nextEnvelopeName;

    const exemptConfig = EXEMPT_CATEGORY_CONFIG[categoryCode];

    if (exemptConfig) {
      nextEnvId = `${targetPeriod}--${categoryCode}--${categoryCode}`;
      nextEnvelopeRef = null;
      nextEnvelopeName = cleanEnvelope || exemptConfig.defaultEnvelope;
    } else {
      const candidateEnvelope =
        cleanEnvelope ||
        (toCode(currentTrxData.category) === categoryCode ? currentTrxData.envelopeName : "");

      if (!candidateEnvelope) {
        return badRequest(res, "Envelope is required for non-exempt transaction categories.");
      }

      const candidateEnvId = `${targetPeriod}--${categoryCode}--${toCode(candidateEnvelope)}`;
      const targetEnvelope = await Envelope.findOne({ envId: candidateEnvId });

      if (!targetEnvelope) {
        return res.status(404).json({
          success: false,
          message: `Envelope '${candidateEnvId}' not found for period ${targetPeriod}.`,
        });
      }

      nextEnvId = targetEnvelope.envId;
      nextEnvelopeRef = targetEnvelope._id;
      nextEnvelopeName = cleanEnvelope || targetEnvelope.envelope;
    }

    const nextTrxId = buildNextTrxId(currentTrxData.trxId, {
      date: nextDate,
      category: nextCategory,
      envelopeName: nextEnvelopeName,
    });

    req.existingTx = currentTrxData;
    req.validatedTrxUpdate = {
      trxId: nextTrxId,
      envId: nextEnvId,
      envelope: nextEnvelopeRef,
      category: nextCategory,
      envelopeName: nextEnvelopeName,
      date: nextDate,
      description: nextDescription,
      amount: nextAmount,
    };

    return next();
  } catch (error) {
    return next(error);
  }
};