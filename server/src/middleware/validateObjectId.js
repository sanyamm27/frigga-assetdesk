const mongoose = require('mongoose');
const { createError } = require('./errorHandler');

/**
 * Validates that req.params.id is a valid MongoDB ObjectId.
 */
const validateObjectId = (req, res, next) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return next(createError(`Invalid ID format: ${req.params.id}`, 400));
  }
  next();
};

module.exports = validateObjectId;
