import mongoose from "mongoose";

// Normalizes text into an uppercase code without spaces for ID segments
function toCode(text) {
  return String(text || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

// Formats a Date into local YYYY-MM-DD (used for the date prefix of trxId)
function formatDateYMD(dateValue) {
  const d = dateValue instanceof Date && !Number.isNaN(dateValue) ? dateValue : new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

// Derives category and envelope codes directly from envId (YYYY-MM-CATEGORY-ENVELOPE)
export function buildTrxId({ date, envId, shortId }) {
  const ymd = formatDateYMD(date);

  // Extract CATEGORY and ENVELOPE segments directly from envId instead of separate inputs
  const [, , categoryCode = "", envelopeCode = ""] = String(envId || "").split("-");
  const splicedEnvId = `${toCode(categoryCode)}--${toCode(envelopeCode)}`;
  
  // Zero-pad daily transaction sequence (001, 002, ...) for shortId
  const seq = String(shortId || "001").padStart(3, "0");

  return `${ymd}--${splicedEnvId}--${seq}`;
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
    // Links transaction directly to envelope's envId (YYYY-MM-CATEGORY-ENVELOPE)
    envId: {
      type: String,
      required: [true, "Envelope ID (envId) is required"],
      trim: true,
      index: true,
    },
    envelope: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Envelope",
      required: [true, "Envelope reference is required"],
      validate: {
        validator: async function (value) {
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

// Auto-generates trxId from date + envId + daily sequence before validation
transactionSchema.pre("validate", async function () {
  if (!this.trxId) {
    const ymd = formatDateYMD(this.date);
    const nextSeq = await getNextDailySeq(this.constructor, ymd);
    this.trxId = buildTrxId({
      date: ymd,
      envId: this.envId,
      shortId: nextSeq,
    });
  }
});

const Transaction = mongoose.model("Transaction", transactionSchema);

export default Transaction;