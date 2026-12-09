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
} from "../middleware/envelope.middleware.js";

const envRouter = Router();

// List envelopes for a given month
envRouter.get("/:yearMonth", validateMonthParam, getEnvelopesByMonth);

// Create a new envelope for a given month
envRouter.post("/:yearMonth", validateMonthParam, validateCreateBody, createEnvelope);

// Update an existing envelope by envId
envRouter.put(
  "/:yearMonth/:envId",
  validateMonthParam,
  validateEnvIdParam,
  validateUpdateBody,
  updateEnvelope
);

// Delete an existing envelope by envId
envRouter.delete("/:yearMonth/:envId", validateMonthParam, validateEnvIdParam, deleteEnvelope);

export default envRouter;