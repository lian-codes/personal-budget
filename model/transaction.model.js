import mongoose from "mongoose";

// Normalizes text into an uppercase code without spaces or double dashes for ID segments
function toCode(text) {
  return String(text || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/--+/g, "-");
}

// Formats a Date or "YYYY-MM-DD" string into local YYYY-MM-DD for trxId
function formatDateYMD(dateValue) {
  if (typeof dateValue === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateValue.trim())) {
    return dateValue.trim();
  }
  const d = dateValue instanceof Date && !Number.isNaN(dateValue.getTime())
    ? dateValue
    : dateValue
      ? new Date(dateValue)
      : new Date();

  const safeDate = Number.isNaN(d.getTime()) ? new Date() : d;
  const yyyy = safeDate.getFullYear();
  const mm = String(safeDate.getMonth() + 1).padStart(2, "0");
  const dd = String(safeDate.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// Extracts CATEGORY and ENVELOPE from envId ("YYYY-MM--CATEGORY--ENVELOPE" or "YYYY-MM-CATEGORY-ENVELOPE")
function parseEnvIdSegments(envId) {
  const raw = String(envId || "").trim();

  if (raw.includes("--")) {
    // Index 0 = YYYY-MM, Index 1 = CATEGORY, Index 2 = ENVELOPE
    const [, categoryCode = "", envelopeCode = ""] = raw.split("--");
    return {
      categoryCode: toCode(categoryCode),
      envelopeCode: toCode(envelopeCode),
    };
  }

  // Fallback for single-dash format: YYYY-MM-CATEGORY-ENVELOPE
  const [, , categoryCode = "", envelopeCode = ""] = raw.split("-");
  return {
    categoryCode: toCode(categoryCode),
    envelopeCode: toCode(envelopeCode),
  };
}

// Builds trxId in format YYYY-MM-DD--CATEGORY--ENVELOPE--001
export function buildTrxId({ date, envId, category, envelope, shortId }) {
  const ymd = formatDateYMD(date);
  const parsed = parseEnvIdSegments(envId);

  const finalCategory = toCode(category) || parsed.categoryCode;
  const finalEnvelope = toCode(envelope) || parsed.envelopeCode;
  const seq = String(shortId || "001").padStart(3, "0");

  return `${ymd}--${finalCategory}--${finalEnvelope}--${seq}`;
}

// Computes next 3-digit daily sequence for a given YYYY-MM-DD day
async function getNextDailySeq(TransactionModel, ymd) {
  const dayPrefixRegex = new RegExp(`^${ymd}--`);
  const existingForDay = await TransactionModel.find(
    { trxId: dayPrefixRegex },
    { trxId: 1, _id: 0 }
  );

  let maxSeq = 0;
  for (const doc of existingForDay) {
    const parts = String(doc.trxId || "").split("--");
    const lastPart = parts[parts.length - 1];
    const num = Number(lastPart);
    if (Number.isInteger(num) && num > maxSeq) {
      maxSeq = num;
    }
  }

  return String(maxSeq + 1).padStart(3, "0");
}

const transactionSchema = new mongoose.Schema(
  {
    // Unique transaction ID in format YYYY-MM-DD--CATEGORY--ENVELOPE--001
    trxId: {
      type: String,
      required: [true, "Transaction ID is required"],
      unique: true,
      trim: true,
    },
    // Links transaction directly to envelope's envId (YYYY-MM--CATEGORY--ENVELOPE)
    envId: {
      type: String,
      required: [true, "Envelope ID (envId) is required"],
      trim: true,
      index: true,
    },
    envelope: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Envelope",
      required: [
        function () {
          return String(this.category || "").trim().toUpperCase() !== "INCOME";
        },
        "Envelope reference is required",
      ],
      validate: {
        validator: async function (value) {
          if (!value) {
            return String(this.category || "").trim().toUpperCase() === "INCOME";
          }
          if (!mongoose.Types.ObjectId.isValid(value)) {
            return false;
          }
          const EnvelopeModel = mongoose.model("Envelope");
          const exists = await EnvelopeModel.exists({ _id: value });
          return Boolean(exists);
        },
        message: "Invalid or non-existent envelope",
      },
    },
    category: {
      type: String,
      trim: true,
    },
    envelopeName: {
      type: String,
      trim: true,
    },
    date: {
      type: Date,
      default: Date.now,
      required: [true, "Transaction date is required"],
    },
    description: {
      type: String,
      required: [true, "Transaction description is required"],
      trim: true,
      maxlength: [200, "Transaction description cannot exceed 200 characters"],
    },
    amount: {
      type: Number,
      required: [true, "Transaction amount is required"],
      min: [0, "Transaction amount must be a positive number"],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Auto-generates trxId from date + envId/category/envelope + daily sequence before validation
transactionSchema.pre("validate", async function () {
  if (!this.trxId) {
    const ymd = formatDateYMD(this.date);
    const nextSeq = await getNextDailySeq(this.constructor, ymd);
    this.trxId = buildTrxId({
      date: ymd,
      envId: this.envId,
      category: this.category,
      envelope: this.envelopeName,
      shortId: nextSeq,
    });
  }
});

const Transaction = mongoose.model("Transaction", transactionSchema);

export default Transaction;