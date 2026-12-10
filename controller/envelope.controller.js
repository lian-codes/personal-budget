import Envelope from "../model/envelope.model.js";

// Converts category or envelope text into an uppercase code without spaces for envId
function toCode(text) {
  return String(text || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

// GET /envelope/:yearMonth — fetches all envelopes matching the YYYY-MM prefix
export const getEnvelopesByMonth = async (req, res, next) => {
  try {
    const { yearMonth } = req;
    const prefixRegex = new RegExp(`^${yearMonth}`);
    const envelopesByYearMonth = await Envelope.find({ envId: prefixRegex });

    return res.status(200).json({
      success: true,
      data: envelopesByYearMonth,
    });
  } catch (error) {
    return next(error);
  }
};

// POST /envelope/:yearMonth — creates a new envelope with generated envId and initial used = 0
export const createEnvelope = async (req, res, next) => {
  try {
    const { yearMonth } = req;
    const { category, envelope, limit, used } = req.envelopeInput;

    const envId = `${yearMonth}--${toCode(category)}--${toCode(envelope)}`;

    const newEnvelope = await Envelope.create({
      envId,
      envelope,
      category,
      limit,
      used,
    });

    return res.status(201).json({
      success: true,
      data: newEnvelope,
    });
  } catch (error) {
    return next(error);
  }
};

// PUT /envelope/:yearMonth/:envId — updates envelope fields and recomputes envId without Transaction sync yet
export const updateEnvelope = async (req, res, next) => {
  try {
    const { envData } = req;
    const { category, envelope, limit } = req.bodyEnvelope;

    const nextCategory = category ?? envData.category;
    const nextEnvelope = envelope ?? envData.envelope;
    const nextLimit = limit ?? envData.limit;

    // TODO: Sync linked Transaction documents and recompute `used` once Transaction module is built
    const yearMonth = envData.envId.slice(0, 7);
    const nextEnvId = `${yearMonth}--${toCode(nextCategory)}--${toCode(nextEnvelope)}`;

    envData.category = nextCategory;
    envData.envelope = nextEnvelope;
    envData.limit = nextLimit;
    envData.envId = nextEnvId;

    const updatedEnvelope = await envData.save();

    return res.status(200).json({
      success: true,
      data: updatedEnvelope,
    });
  } catch (error) {
    return next(error);
  }
};

// DELETE /envelope/:yearMonth/:envId — deletes the envelope loaded by validateEnvIdParam
export const deleteEnvelope = async (req, res, next) => {
  try {
    const { envData } = req;

    await envData.deleteOne();

    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
};