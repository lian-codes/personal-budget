import Envelope from "../model/envelope.model.js";

const YEAR_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

// Validates and normalizes :yearMonth route param (YYYY-MM) onto req.yearMonth
export const validateMonthParam = (req, res, next) => {
  const yearMonth = req.params.yearMonth?.trim();

  if (!yearMonth) {
    return res.status(400).json({
      success: false,
      message: "yearMonth parameter is required.",
    });
  }

  if (!YEAR_MONTH_REGEX.test(yearMonth)) {
    return res.status(400).json({
      success: false,
      message: "yearMonth must be in YYYY-MM format.",
    });
  }

  req.yearMonth = yearMonth;
  return next();
};

// Validates :envId, loads the matching Envelope document onto req.envData, and returns 404 if missing
export const validateEnvIdParam = async (req, res, next) => {
  try {
    const envId = req.params.envId?.trim();

    if (!envId) {
      return res.status(400).json({
        success: false,
        message: "envId is required",
      });
    }

    const envData = await Envelope.findOne({ envId });

    if (!envData) {
      return res.status(404).json({
        success: false,
        message: "Envelope not found",
      });
    }

    req.envId = envId;
    req.envData = envData;
    return next();
  } catch (error) {
    return next(error);
  }
};

// Validates POST body fields; requires category, envelope, and a finite numeric limit
export const validateCreateBody = (req, res, next) => {
  const category = req.body.category?.trim();
  const envelope = req.body.envelope?.trim();
  const { limit } = req.body;

  if (!category || !envelope) {
    return res.status(400).json({
      success: false,
      message: "category and envelope are required",
    });
  }

  // Reject missing or empty limit because the UI requires a numeric limit
  if (limit === undefined || limit === null || limit === "") {
    return res.status(400).json({
      success: false,
      message: "limit is required and must be a number",
    });
  }

  const parsedLimit = Number(limit);
  if (!Number.isFinite(parsedLimit)) {
    return res.status(400).json({
      success: false,
      message: "limit must be a valid number",
    });
  }

  req.envelopeInput = {
    category,
    envelope,
    limit: parsedLimit,
    used: 0, // Initialized to 0; recalculated from transactions
  };

  return next();
};

// Normalizes optional PUT body fields; if limit is sent, it must be a finite number
export const validateUpdateBody = (req, res, next) => {
  const { category, envelope, limit } = req.body;

  let parsedLimit;
  if (limit !== undefined && limit !== "") {
    parsedLimit = Number(limit);
    if (!Number.isFinite(parsedLimit)) {
      return res.status(400).json({
        success: false,
        message: "limit must be a valid number",
      });
    }
  }

  req.bodyEnvelope = {
    category: category !== "" ? category : undefined,
    envelope: envelope !== "" ? envelope : undefined,
    limit: parsedLimit,
  };

  return next();
};