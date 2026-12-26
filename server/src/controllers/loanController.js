const loanService = require('../services/loanService');

const minimizeLoanForRole = (loan, role) => {
  if (role !== 'operator' || !loan) {
    return loan;
  }
  const plain = typeof loan.toObject === 'function' ? loan.toObject() : { ...loan };
  if (plain.member && typeof plain.member === 'object') {
    const { email: _email, ...restMember } = plain.member;
    plain.member = restMember;
  }
  return plain;
};

const issueLoan = async (req, res, next) => {
  try {
    const loan = await loanService.issueAsset(req.body);
    res.status(201).json({
      success: true,
      data: minimizeLoanForRole(loan, req.user?.role),
    });
  } catch (error) {
    next(error);
  }
};

const returnLoan = async (req, res, next) => {
  try {
    const loan = await loanService.returnAsset(req.params.id);
    res.status(200).json({
      success: true,
      data: minimizeLoanForRole(loan, req.user?.role),
    });
  } catch (error) {
    next(error);
  }
};

const getAllLoans = async (req, res, next) => {
  try {
    const { status, page, limit } = req.query;
    const result = await loanService.getAllLoans({ status, page, limit });
    const role = req.user?.role;
    const data = result.loans.map((loan) => minimizeLoanForRole(loan, role));
    res.status(200).json({
      success: true,
      count: data.length,
      total: result.total,
      page: result.page,
      totalPages: result.totalPages,
      data,
    });
  } catch (error) {
    next(error);
  }
};

const getLoanById = async (req, res, next) => {
  try {
    const loan = await loanService.getLoanById(req.params.id);
    res.status(200).json({
      success: true,
      data: minimizeLoanForRole(loan, req.user?.role),
    });
  } catch (error) {
    next(error);
  }
};

const getActiveLoans = async (req, res, next) => {
  try {
    const loans = await loanService.getActiveLoans();
    const role = req.user?.role;
    const data = loans.map((loan) => minimizeLoanForRole(loan, role));
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    next(error);
  }
};

const getOverdueLoans = async (req, res, next) => {
  try {
    const loans = await loanService.getOverdueLoans();
    const role = req.user?.role;
    const data = loans.map((loan) => minimizeLoanForRole(loan, role));
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    next(error);
  }
};

const getDueSoonLoans = async (req, res, next) => {
  try {
    const days = req.query.days !== undefined ? Number(req.query.days) : 3;
    const loans = await loanService.getDueSoonLoans({ days });
    const role = req.user?.role;
    const data = loans.map((loan) => minimizeLoanForRole(loan, role));
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  issueLoan,
  returnLoan,
  getAllLoans,
  getLoanById,
  getActiveLoans,
  getOverdueLoans,
  getDueSoonLoans,
};
