import Transaction from "../model/transaction.model.js";
import { recalculateEnvelopeUsed } from "../utils/envelopeSync.js";

// Converts text into an uppercase code without spaces or double dashes
function toCode(text) {
  return String(text || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/--+/g, "-");
}

// GET /transaction/:yearMonth - fetches transactions matching the YYYY-MM period
export const getTrxByYearMonth = async (req, res, next) => {
  try {
    const yearMonth = req.yearMonth || req.params.yearMonth;
    const prefixRegex = new RegExp(`^${yearMonth}`);
    const transactionsByYearMonth = await Transaction.find({ trxId: prefixRegex }).sort({
      date: -1,
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      data: transactionsByYearMonth,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /transaction/:yearMonth - creates a transaction and recalculates envelope used
export const createTransaction = async (req, res, next) => {
  try {
    const { date, category, envId, envelope, envelopeName, description, amount } =
      req.transactionInput;

    // Create transaction; model pre-validate hook generates trxId
    const newTransaction = await Transaction.create({
      date,
      category: toCode(category),
      envId,
      envelope,
      envelopeName,
      description,
      amount,
    });

    // Recompute Envelope.used after adding the new transaction
    await recalculateEnvelopeUsed(newTransaction.envId);

    return res.status(201).json({
      success: true,
      data: newTransaction,
    });
  } catch (err) {
    return next(err);
  }
};

// PUT /transaction/:yearMonth/:trxId - updates a transaction and recalculates affected envelopes
export const updateTransaction = async (req, res, next) => {
  try {
    const trxData = req.existingTx || req.trxData;
    if (!trxData) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Capture old envId before mutating so we can recalculate it if the envelope changes
    const previousEnvId = trxData.envId;

    const { date, category, envId, envelope, envelopeName, description, amount, trxId } =
      req.transactionInput;
    const nextTrxId = req.trxBody?.trxId || trxId;

    // Apply validated fields to the existing transaction document
    trxData.date = date;
    trxData.category = toCode(category);
    trxData.envId = envId;
    trxData.envelope = envelope;
    trxData.envelopeName = envelopeName;
    trxData.description = description;
    trxData.amount = amount;

    // Apply rebuilt trxId if validateTrxUpdate generated one
    if (nextTrxId) {
      trxData.trxId = nextTrxId;
    }

    const updatedTransaction = await trxData.save();

    // Always recalculate the current envelope's used amount
    await recalculateEnvelopeUsed(updatedTransaction.envId);

    // If the transaction moved to a different envelope, recalculate the old envelope too
    if (previousEnvId && previousEnvId !== updatedTransaction.envId) {
      await recalculateEnvelopeUsed(previousEnvId);
    }

    return res.status(200).json({
      success: true,
      data: updatedTransaction,
    });
  } catch (err) {
    return next(err);
  }
};

// DELETE /transaction/:yearMonth/:trxId - deletes a transaction and recalculates envelope used
export const deleteTransaction = async (req, res, next) => {
  try {
    const trxData = req.trxData || req.existingTx;
    if (!trxData) {
      return res.status(404).json({
        success: false,
        message: "Transaction not found",
      });
    }

    // Save envId before deleting the document
    const targetEnvId = trxData.envId;

    await trxData.deleteOne();

    // Recompute Envelope.used after removing the transaction
    await recalculateEnvelopeUsed(targetEnvId);

    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
};