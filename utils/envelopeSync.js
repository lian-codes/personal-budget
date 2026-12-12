import Envelope from "../model/envelope.model.js";
import Transaction from "../model/transaction.model.js";

// Sums all transactions for a given envId and persists the total to Envelope.used
export async function recalculateEnvelopeUsed(envId) {
  if (!envId || String(envId).endsWith("--INCOME--INCOME") || String(envId).endsWith("--SAVINGS--SAVINGS")) {
    return null;
  }
  // existing recalculation logic...


  const [summary] = await Transaction.aggregate([
    // Match transactions belonging to the target envelope ID
    { $match: { envId } },
    // Group all matching transactions and sum their amounts
    {
      $group: {
        _id: "$envId",
        totalUsed: { $sum: "$amount" },
      },
    },
  ]);

  // Default to 0 when no transactions exist for this envelope
  const totalUsed = summary ? summary.totalUsed : 0;

  return Envelope.findOneAndUpdate(
    { envId },
    { $set: { used: totalUsed } },
    { new: true }
  );
}