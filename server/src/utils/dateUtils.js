const IST_OFFSET_MS = 330 * 60 * 1000;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Parses a dueDate input into a UTC Date.
 * - Date-only strings (YYYY-MM-DD) are normalized to 23:59:59.999 IST (+05:30).
 * - Explicit ISO timestamps (or Date instances) are preserved as exact instants.
 * Returns null for invalid or non-existent calendar dates.
 */
const parseDueDateIST = (input) => {
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : new Date(input.getTime());
  }

  if (typeof input !== 'string') {
    return null;
  }

  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  if (DATE_ONLY_REGEX.test(trimmed)) {
    const [year, month, day] = trimmed.split('-').map(Number);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      return null;
    }
    return new Date(`${trimmed}T23:59:59.999+05:30`);
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

/**
 * Returns true if the parsed dueDate is strictly in the past relative to `now`.
 */
const isDueDateInPast = (dueDate, now = new Date()) => {
  if (!(dueDate instanceof Date) || Number.isNaN(dueDate.getTime())) {
    return true;
  }
  return dueDate.getTime() < now.getTime();
};

/**
 * Returns true only when the loan is ACTIVE and `now` is strictly after `dueDate`.
 * Returned loans are never overdue.
 */
const isLoanOverdue = (loan, now = new Date()) => {
  if (!loan || loan.status !== 'ACTIVE' || !loan.dueDate) {
    return false;
  }
  const due = loan.dueDate instanceof Date ? loan.dueDate : new Date(loan.dueDate);
  if (Number.isNaN(due.getTime())) {
    return false;
  }
  return now.getTime() > due.getTime();
};

/**
 * Returns the YYYY-MM-DD string for `now` in IST (UTC+05:30).
 */
const getTodayISTString = (now = new Date()) => {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const day = String(ist.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Returns the end-of-day UTC Date (23:59:59.999 IST) for `days` IST calendar days after `now`.
 */
const getDueSoonWindowEndIST = (days, now = new Date()) => {
  const targetDate = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const targetISTString = getTodayISTString(targetDate);
  return parseDueDateIST(targetISTString);
};

module.exports = {
  IST_OFFSET_MS,
  parseDueDateIST,
  isDueDateInPast,
  isLoanOverdue,
  getTodayISTString,
  getDueSoonWindowEndIST,
};
