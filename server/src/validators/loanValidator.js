const mongoose = require('mongoose');
const { createError } = require('../middleware/errorHandler');
const { parseDueDateIST, isDueDateInPast } = require('../utils/dateUtils');

/**
 * Validates request body for issuing a loan (POST /api/loans).
 */
const validateIssueLoan = (req, res, next) => {
  const { assetId, memberId, dueDate } = req.body;
  const errors = [];

  if (!assetId || !mongoose.Types.ObjectId.isValid(assetId)) {
    errors.push('Valid assetId is required');
  }

  if (!memberId || !mongoose.Types.ObjectId.isValid(memberId)) {
    errors.push('Valid memberId is required');
  }

  if (!dueDate) {
    errors.push('dueDate is required');
  } else {
    const parsedDueDate = parseDueDateIST(dueDate);
    if (!parsedDueDate) {
      errors.push('dueDate must be a valid date');
    } else if (isDueDateInPast(parsedDueDate)) {
      errors.push('dueDate cannot be in the past');
    }
  }

  if (errors.length > 0) {
    return next(createError(errors.join('; '), 400));
  }

  next();
};

/**
 * Validates optional `days` query parameter for GET /api/loans/due-soon (1..7, default 3).
 */
const validateDueSoonQuery = (req, res, next) => {
  const { days } = req.query;

  if (days === undefined) {
    return next();
  }

  const trimmed = String(days).trim();
  if (!/^\d+$/.test(trimmed)) {
    return next(createError('days must be an integer between 1 and 7', 400));
  }

  const parsedDays = Number(trimmed);
  if (parsedDays < 1 || parsedDays > 7) {
    return next(createError('days must be an integer between 1 and 7', 400));
  }

  next();
};

module.exports = { validateIssueLoan, validateDueSoonQuery };
