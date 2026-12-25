const { createError } = require('../middleware/errorHandler');

const VALID_CONDITIONS = ['Good', 'Fair', 'Poor'];
const VALID_STATUSES = ['Available', 'Borrowed', 'Maintenance'];

const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

/**
 * Validates request body for creating an asset.
 */
const validateCreateAsset = (req, res, next) => {
  const { name, assetTag, category, condition, status } = req.body;
  const errors = [];

  if (!isNonEmptyString(name)) errors.push('name is required');
  if (!isNonEmptyString(assetTag)) errors.push('assetTag is required');
  if (!isNonEmptyString(category)) errors.push('category is required');

  if (condition !== undefined && !VALID_CONDITIONS.includes(condition)) {
    errors.push(`condition must be one of: ${VALID_CONDITIONS.join(', ')}`);
  }

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    errors.push(`status must be one of: ${VALID_STATUSES.join(', ')}`);
  }

  if (errors.length > 0) {
    return next(createError(errors.join('; '), 400));
  }

  next();
};

/**
 * Validates request body for updating an asset.
 */
const validateUpdateAsset = (req, res, next) => {
  const { name, assetTag, category, condition, status } = req.body;
  const errors = [];

  if (name !== undefined && !isNonEmptyString(name)) {
    errors.push('name cannot be empty');
  }
  if (assetTag !== undefined && !isNonEmptyString(assetTag)) {
    errors.push('assetTag cannot be empty');
  }
  if (category !== undefined && !isNonEmptyString(category)) {
    errors.push('category cannot be empty');
  }
  if (condition !== undefined && !VALID_CONDITIONS.includes(condition)) {
    errors.push(`condition must be one of: ${VALID_CONDITIONS.join(', ')}`);
  }
  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    errors.push(`status must be one of: ${VALID_STATUSES.join(', ')}`);
  }

  if (errors.length > 0) {
    return next(createError(errors.join('; '), 400));
  }

  next();
};

module.exports = { validateCreateAsset, validateUpdateAsset };
