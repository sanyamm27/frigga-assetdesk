const { createError } = require('../middleware/errorHandler');

const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

/**
 * Validates request body for creating a member.
 */
const validateCreateMember = (req, res, next) => {
  const { name, email, employeeId, department } = req.body;
  const errors = [];

  if (!isNonEmptyString(name)) errors.push('name is required');
  if (!isNonEmptyString(email)) {
    errors.push('email is required');
  } else if (!EMAIL_REGEX.test(email.trim())) {
    errors.push('email must be a valid email address');
  }
  if (!isNonEmptyString(employeeId)) errors.push('employeeId is required');
  if (!isNonEmptyString(department)) errors.push('department is required');

  if (errors.length > 0) {
    return next(createError(errors.join('; '), 400));
  }

  next();
};

/**
 * Validates request body for updating a member.
 */
const validateUpdateMember = (req, res, next) => {
  const { name, email, employeeId, department, isActive } = req.body;
  const errors = [];

  if (name !== undefined && !isNonEmptyString(name)) {
    errors.push('name cannot be empty');
  }
  if (email !== undefined) {
    if (!isNonEmptyString(email) || !EMAIL_REGEX.test(email.trim())) {
      errors.push('email must be a valid email address');
    }
  }
  if (employeeId !== undefined && !isNonEmptyString(employeeId)) {
    errors.push('employeeId cannot be empty');
  }
  if (department !== undefined && !isNonEmptyString(department)) {
    errors.push('department cannot be empty');
  }
  if (isActive !== undefined && typeof isActive !== 'boolean') {
    errors.push('isActive must be a boolean');
  }

  if (errors.length > 0) {
    return next(createError(errors.join('; '), 400));
  }

  next();
};

module.exports = { validateCreateMember, validateUpdateMember };
