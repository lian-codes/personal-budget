import Envelope from "../model/envelope.model.js";

const YEAR_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

// Validates and normalizes :yearMonth route param (YYYY-MM) onto req.yearMonth
export const validateYearMonth = (req, res, next) => {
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
export const validateEnvId = async (req, res, next) => {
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

    req.validatedEnvId = envId;
    return next();
  } catch (error) {
    return next(error);
  }
};

// Validates POST body fields; requires category, envelope, and a finite numeric limit
export const validateEnvBody = (req, res, next) => {
  const category = req.body.category?.trim();
  const envelope = req.body.envelope?.trim();
  const limit = Number(req.body.limit);

  if (!category || !envelope || req.body.limit === undefined || req.body.limit === "" || Number.isNaN(limit)) {
    return res.status(400).json({
      success: false,
      message: "category, envelope, and a valid limit are required",
    });
  }

  req.validatedEnvBody = {
    category,
    envelope,
    limit,
    used: 0,
  };

  return next();
};

// Normalizes optional PUT body fields; if limit is sent, it must be a finite number
export const validateEnvUpdate = (req, res, next) => {
  const category = req.body.category?.trim() || undefined;
  const envelope = req.body.envelope?.trim() || undefined;

  const hasLimit = req.body.limit !== undefined && req.body.limit !== "";
  const limit = hasLimit ? Number(req.body.limit) : undefined;

  if (hasLimit && Number.isNaN(limit)) {
    return res.status(400).json({
      success: false,
      message: "limit must be a valid number",
    });
  }

  req.validatedEnvUpdate = {
    category,
    envelope,
    limit,
  };

  return next();
};