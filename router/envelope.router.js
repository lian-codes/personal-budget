import { Router } from "express";
import {
  getEnvByYearMonth,
  createEnvelope,
  updateEnvelope,
  deleteEnvelope,
} from "../controller/envelope.controller.js";
import {
  validateEnvId,
  validateEnvBody,
  validateEnvUpdate,
  validateYearMonth,
} from "../middleware/envelope.middleware.js";

const envRouter = Router();

// GET /:yearMonth — list envelopes for a given YYYY-MM period
envRouter.get("/:yearMonth", 
  validateYearMonth, 
  getEnvByYearMonth); 

// POST /:yearMonth — create a new envelope for a given YYYY-MM period
envRouter.post( "/:yearMonth",
  validateYearMonth, 
  validateEnvBody, 
  createEnvelope 
);

// PUT /:yearMonth/:envId — update an existing envelope, sync linked transactions, and recompute used
envRouter.put( "/:yearMonth/:envId",
  validateYearMonth, 
  validateEnvId,
  validateEnvUpdate,
  updateEnvelope
);

// DELETE /:yearMonth/:envId — delete an existing envelope by envId
envRouter.delete( "/:yearMonth/:envId",
  validateYearMonth, 
  validateEnvId,
  deleteEnvelope
);

export default envRouter;