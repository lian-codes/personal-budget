import { Router } from "express";
import {
  getEnvelopesByMonth,
  createEnvelope,
  updateEnvelope,
  deleteEnvelope,
} from "../controller/envelope.controller.js";
import {
  validateMonthParam,
  validateEnvIdParam,
  validateCreateBody,
  validateUpdateBody,
  validateYearMonth,
} from "../middleware/envelope.middleware.js";

const envRouter = Router();

// List envelopes for a given month
envRouter.get("/:yearMonth", validateYearMonth, getEnvelopesByMonth);

// Create a new envelope for a given month
envRouter.post("/:yearMonth", validateYearMonth, validateCreateBody, createEnvelope);

// Update an existing envelope by envId
envRouter.put(
  "/:yearMonth/:envId",
  validateYearMonth,
  validateEnvIdParam,
  validateUpdateBody,
  updateEnvelope
);

// Delete an existing envelope by envId
envRouter.delete("/:yearMonth/:envId", validateYearMonth, validateEnvIdParam, deleteEnvelope);

export default envRouter;