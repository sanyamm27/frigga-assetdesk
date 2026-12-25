const IST_OFFSET_MS = 330 * 60 * 1000;

export const formatDate = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
};

export const getTodayDateInput = (now = new Date()) => {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const day = String(ist.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const isLoanOverdue = (loan, now = new Date()) => {
  if (!loan || loan.status !== 'ACTIVE' || !loan.dueDate) return false;
  const due = new Date(loan.dueDate);
  if (Number.isNaN(due.getTime())) return false;
  return now.getTime() > due.getTime();
};

export const getLoanDisplayStatus = (loan, now = new Date()) => {
  if (!loan) return 'Active';
  if (loan.status === 'RETURNED') return 'Returned';
  return isLoanOverdue(loan, now) ? 'Overdue' : 'Active';
};
