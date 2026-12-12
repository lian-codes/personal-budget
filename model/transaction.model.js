import mongoose from "mongoose";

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

// Builds trxId in format YYYY-MM-DD--CATEGORY--ENVELOPE--001
export function buildTrxId({ date, envId, shortId }) {
  const ymd = String(date || "").trim().slice(0, 10);
  let [, categoryCode = "", envelopeCode = ""] = String(envId || "").trim().split("--");

  categoryCode = categoryCode.toUpperCase().replace(/\s+/g, "").replace(/--+/g, "-");
  envelopeCode = envelopeCode.toUpperCase().replace(/\s+/g, "").replace(/--+/g, "-");
  const seq = String(shortId || "001").padStart(3, "0");

  return `${ymd}--${categoryCode}--${envelopeCode}--${seq}`;
}

const transactionSchema = new mongoose.Schema(
  {
    // Unique transaction ID in format YYYY-MM-DD--CATEGORY--ENVELOPE--001
    trxId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    // Links transaction directly to envelope's envId (YYYY-MM--CATEGORY--ENVELOPE)
    envId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },

    envelope: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Envelope",
      required: [
        function () {
          const normalized = String(this.category || "").trim().toUpperCase();
          return normalized !== "INCOME" && normalized !== "SAVINGS";
        },
        "Envelope reference is required",
      ],
      validate: {
        validator: async function (value) {
          if (!value) {
            const normalized = String(this.category || "").trim().toUpperCase();
            return normalized === "INCOME" || normalized === "SAVINGS";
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
      required: true,
    },

    description: {
      type: String,
      trim: true,
      maxlength: [200, "Transaction description cannot exceed 200 characters"],
    },

    amount: {
      type: Number,
      required: true,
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
    const ymd =
      this.date instanceof Date && !Number.isNaN(this.date.getTime())
        ? this.date.toISOString().slice(0, 10)
        : String(this.date || "").trim().slice(0, 10);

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