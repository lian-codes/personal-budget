import Envelope from "../model/envelope.model.js";
import Transaction from "../model/transaction.model.js";
export { validateYearMonth } from "./envelope.middleware.js";

const TRX_ID_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])--[A-Z0-9-]+--[A-Z0-9-]+--\d{3}$/;
const ENV_ID_REGEX = /^\d{4}-(0[1-9]|1[0-2])--[A-Z0-9-]+--[A-Z0-9-]+$/;

const badRequest = (res, message) =>
  res.status(400).json({ success: false, message });

const toCode = (text) =>
  String(text || "").trim().toUpperCase().replace(/\s+/g, "");

const toYearMonth = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

function formatDateYMD(dateValue) {
  const d = dateValue instanceof Date && !Number.isNaN(dateValue) ? dateValue : new Date();
  const dd = String(d.getDate()).padStart(2, "0");
  return `${toYearMonth(d)}-${dd}`;
}

function buildNextTrxId(existingTrxId, validated) {
  const parts = String(existingTrxId).split("--");
  const shortId = parts[parts.length - 1] || "001";
  const ymd = formatDateYMD(validated.date);
  return `${ymd}--${toCode(validated.category)}--${toCode(validated.envelopeName)}--${shortId}`;
}

// Validates :trxId format, period match, and loads existing transaction onto req.trxData
export const validateTrxId = async (req, res, next) => {
  try {
    const yearMonth = req.yearMonth || req.params.yearMonth;
    const trxId = req.params.trxId?.trim();

    if (!trxId || !TRX_ID_REGEX.test(trxId)) {
      return badRequest(res, "Invalid trxId format. Expected YYYY-MM-DD--CATEGORY--ENVELOPE--001.");
    }

    if (yearMonth && !trxId.startsWith(`${yearMonth}-`)) {
      return badRequest(res, `Transaction ${trxId} does not belong to period ${yearMonth}.`);
    }

    const trxData = await Transaction.findOne({ trxId });
    if (!trxData) {
      return res.status(404).json({ success: false, message: "Transaction not found" });
    }

    req.trxId = trxId;
    req.trxData = trxData;
    return next();
  } catch (error) {
    return next(error);
  }
};

// Validates and normalizes POST / PUT / PATCH transaction body onto req.transactionInput
export const validateTrxBody = async (req, res, next) => {
  try {
    const yearMonth = req.yearMonth || req.params.yearMonth;
    const { envId, category, envelope, date, description, amount } = req.body;


    // 2. Validate amount
    const numericAmount = Number(amount);
    if (
      amount === undefined ||
      amount === null ||
      amount === "" ||
      !Number.isFinite(numericAmount) ||
      numericAmount < 0
    ) {
      return badRequest(res, "Transaction amount must be a valid non-negative number.");
    }

    // 3. Validate date and period alignment
    const parsedDate = date ? new Date(date) : new Date();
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
    const cleanCategory = category !== undefined ? String(category).trim() : "";

    // 4. Income transactions belong to the Income bucket and do not require an Envelope document
    if (toCode(cleanCategory) === "INCOME") {
      req.transactionInput = {
        envId: `${activePeriod}--INCOME--INCOME`,
        envelope: null,
        category: "Income",
        envelopeName: envelope ? String(envelope).trim() : "Income",
        date: parsedDate,
        description,
        amount: numericAmount,
      };
      return next();
    }

    // 5. Non-income transactions require a valid envId and existing Envelope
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

    if (cleanCategory && toCode(cleanCategory) !== toCode(targetEnvelope.category)) {
      return badRequest(res, `Category '${cleanCategory}' does not match envelope '${cleanEnvId}'.`);
    }

    const cleanEnvelopeName = envelope !== undefined ? String(envelope).trim() : "";
    if (cleanEnvelopeName && toCode(cleanEnvelopeName) !== toCode(targetEnvelope.envelope)) {
      return badRequest(
        res,
        `Envelope '${cleanEnvelopeName}' does not match envId '${cleanEnvId}'.`
      );
    };

    req.transactionInput = {
      envId: targetEnvelope.envId,
      envelope: targetEnvelope._id,
      category: cleanCategory || targetEnvelope.category,
      envelopeName: cleanEnvelopeName || targetEnvelope.envelope,
      date: parsedDate,
      description,
      amount: numericAmount,
    };

    return next();
  } catch (error) {
    return next(error);
  }
};

// Validates transaction updates, syncs envId if envelope changed, and rebuilds trxId
export const validateTrxUpdate = async (req, res, next) => {
  try {
    const yearMonth = req.yearMonth || req.params.yearMonth;
    const validated = req.transactionInput;

    if (!validated) {
      return badRequest(res, "Missing validated transaction payload.");
    }

    const existingTx = req.trxData || (await Transaction.findOne({ trxId: req.params.trxId?.trim() }));
    if (!existingTx) {
      return res.status(404).json({ success: false, message: "Transaction not found" });
    }

    // Sync envId & envelope ref if category or envelopeName changed
    const period = yearMonth || toYearMonth(validated.date);
    const targetEnvId = `${period}--${toCode(validated.category)}--${toCode(validated.envelopeName)}`;

    if (targetEnvId !== validated.envId) {
      const nextEnvelope = await Envelope.findOne({ envId: targetEnvId });
      if (!nextEnvelope) {
        return res.status(404).json({ success: false, message: `Envelope '${targetEnvId}' not found.` });
      }
      validated.envId = nextEnvelope.envId;
      validated.envelope = nextEnvelope._id;
    }

    const nextTrxId = buildNextTrxId(existingTx.trxId, validated);

    if (!TRX_ID_REGEX.test(nextTrxId)) {
      return badRequest(res, "Updated transaction data produced an invalid trxId format.");
    }

    if (yearMonth && !nextTrxId.startsWith(`${yearMonth}-`)) {
      return badRequest(res, `Updated trxId '${nextTrxId}' does not belong to period '${yearMonth}'.`);
    }

    req.existingTx = existingTx;
    req.transactionInput.trxId = nextTrxId;

    return next();
  } catch (error) {
    return next(error);
  }
};