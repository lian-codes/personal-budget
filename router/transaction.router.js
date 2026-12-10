import { Router } from "express";
import {
  validateYearMonth,
  validateTrxId,
  validateTrxBody,
  validateTrxUpdate,
} from "../middleware/transaction.middleware.js";
import {
  getTrxByYearMonth,
  createTransaction,
  updateTransaction,
  deleteTransaction,
} from "../controller/transaction.controller.js";

const trxRouter = Router();


// GET /:yearMonth - fetch transactions for a YYYY-MM period
trxRouter.get("/:yearMonth", validateYearMonth, getTrxByYearMonth);

// POST /:yearMonth - validate period and payload, then create transaction
trxRouter.post(
  "/:yearMonth",
  validateYearMonth,
  validateTrxBody,
  createTransaction
);

// PUT /:yearMonth/:trxId - validate period, trxId, body, and update/rebuilt trxId
trxRouter.put(
  "/:yearMonth/:trxId",
  validateYearMonth,
  validateTrxId,
  validateTrxBody,
  validateTrxUpdate,
  updateTransaction
);

// DELETE /:yearMonth/:trxId - validate period and trxId, then delete transaction
trxRouter.delete(
  "/:yearMonth/:trxId",
  validateYearMonth,
  validateTrxId,
  deleteTransaction
);

export default trxRouter;