import Envelope from "../model/envelope.model.js";
import Transaction from "../model/transaction.model.js";

// Converts category or envelope text into an uppercase code without spaces for IDs
function toCode(text) {
  return String(text || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

// Recomputes and saves Envelope.used from all transactions linked to envelopeDoc
export async function syncEnvelopeUsed(envelopeDoc) {
  if (!envelopeDoc) return null;

  const [summary] = await Transaction.aggregate([
    // Match by ObjectId reference or envId string
    {
      $match: {
        $or: [{ envelope: envelopeDoc._id }, { envId: envelopeDoc.envId }],
      },
    },
    // Sum transaction amounts into totalUsed
    {
      $group: {
        _id: null,
        totalUsed: { $sum: "$amount" },
      },
    },
  ]);

  envelopeDoc.used = summary ? summary.totalUsed : 0;
  return envelopeDoc.save();
}

// Rebuilds a transaction's trxId with new category/envelope codes while keeping date and sequence
function rebuildTrxIdForEnvelope(existingTrxId, nextCategory, nextEnvelope) {
  const parts = String(existingTrxId || "").split("--");
  const datePart = parts[0] || "";
  // Preserve daily sequence suffix (e.g., "001"), defaulting to "001"
  const seqPart = parts[3] || "001";
  return `${datePart}--${toCode(nextCategory)}--${toCode(nextEnvelope)}--${seqPart}`;
}

// GET /envelope/:yearMonth - fetches all envelopes matching the YYYY-MM prefix
export const getEnvByYearMonth = async (req, res, next) => {
  try {
    const yearMonth = req.yearMonth;
    const prefixRegex = new RegExp(`^${yearMonth}`);
    const envelopesByYearMonth = await Envelope.find({ envId: prefixRegex });

    return res.status(200).json({
      success: true,
      data: envelopesByYearMonth,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /envelope/:yearMonth - creates a new envelope with generated envId and initial used
export const createEnvelope = async (req, res, next) => {
  try {
    const yearMonth = req.yearMonth;
    const { category, envelope, limit, used } = req.validatedEnvBody;

    const envId = `${yearMonth}--${toCode(category)}--${toCode(envelope)}`;

    const newEnvelope = await Envelope.create({
      envId,
      envelope,
      category,
      limit,
      used: used ?? 0,
    });

    return res.status(201).json({
      success: true,
      data: newEnvelope,
    });
  } catch (error) {
    return next(error);
  }
};

// PUT /envelope/:yearMonth/:envId - updates envelope fields, syncs linked transactions, and updates used
export const updateEnvelope = async (req, res, next) => {
  try {
    const envDoc = await Envelope.findOne({ envId: req.validatedEnvId });
    const { category, envelope, limit } = req.validatedEnvUpdate;

    const previousEnvId = envDoc.envId;
    const nextCategory = category ?? envDoc.category;
    const nextEnvelope = envelope ?? envDoc.envelope;
    const nextLimit = limit ?? envDoc.limit;

    // Keep the existing YYYY-MM period and recompute envId from updated category/envelope
    const yearMonth = previousEnvId.slice(0, 7);
    const nextEnvId = `${yearMonth}--${toCode(nextCategory)}--${toCode(nextEnvelope)}`;

    envDoc.category = nextCategory;
    envDoc.envelope = nextEnvelope;
    envDoc.limit = nextLimit;
    envDoc.envId = nextEnvId;

    const updatedEnvelope = await envDoc.save();

    // If envId changed, update linked transactions so their envId, codes, and trxId stay consistent
    if (nextEnvId !== previousEnvId) {
      const linkedTransactions = await Transaction.find({
        $or: [{ envelope: updatedEnvelope._id }, { envId: previousEnvId }],
      });

      for (const tx of linkedTransactions) {
        tx.envId = updatedEnvelope.envId;
        tx.category = toCode(updatedEnvelope.category);
        tx.envelopeName = updatedEnvelope.envelope;
        tx.trxId = rebuildTrxIdForEnvelope(
          tx.trxId,
          updatedEnvelope.category,
          updatedEnvelope.envelope
        );
        await tx.save();
      }
    }

    // Recompute and persist `used` from linked transactions
    await syncEnvelopeUsed(updatedEnvelope);

    return res.status(200).json({
      success: true,
      data: updatedEnvelope,
    });
  } catch (error) {
    return next(error);
  }
};

// DELETE /envelope/:yearMonth/:envId - deletes the envelope matching validatedEnvId
export const deleteEnvelope = async (req, res, next) => {
  try {
    const deletedEnvelope = await Envelope.findOneAndDelete({
      envId: req.validatedEnvId,
    });

    if (!deletedEnvelope) {
      return res.status(404).json({
        success: false,
        message: "Envelope not found",
      });
    }

    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
};