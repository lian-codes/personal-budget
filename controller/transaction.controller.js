import { SERVER_URL } from "../config/env.js";
import Transaction from "../model/transaction.model.js";


export const getTransactions = async (req, res) => {
  try {
    const { month } = req.query; // e.g., "2026-12"
    if (!month) {
      return res.status(400).json({ message: "month query parameter is required" });
    }

    const startDate = new Date(`${month}-01T00:00:00.000Z`);
    const endDate = new Date(startDate);
    endDate.setUTCMonth(endDate.getUTCMonth() + 1); // first day of next month

    const transactions = await Transaction.find({
      date: { $gte: startDate, $lt: endDate },
    });

    res.json(transactions);
  } catch (error) {
    console.error("Error fetching transactions:", error);
    res.status(500).json({ message: "Error fetching transactions" });
  }
};