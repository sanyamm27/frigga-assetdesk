const loanService = require('../services/loanService');

const issueLoan = async (req, res, next) => {
  try {
    const loan = await loanService.issueAsset(req.body);
    res.status(201).json({ success: true, data: loan });
  } catch (error) {
    next(error);
  }
};

const returnLoan = async (req, res, next) => {
  try {
    const loan = await loanService.returnAsset(req.params.id);
    res.status(200).json({ success: true, data: loan });
  } catch (error) {
    next(error);
  }
};

const getAllLoans = async (req, res, next) => {
  try {
    const { status, page, limit } = req.query;
    const result = await loanService.getAllLoans({ status, page, limit });
    res.status(200).json({
      success: true,
      count: result.loans.length,
      total: result.total,
      page: result.page,
      totalPages: result.totalPages,
      data: result.loans,
    });
  } catch (error) {
    next(error);
  }
};

const getLoanById = async (req, res, next) => {
  try {
    const loan = await loanService.getLoanById(req.params.id);
    res.status(200).json({ success: true, data: loan });
  } catch (error) {
    next(error);
  }
};

const getActiveLoans = async (req, res, next) => {
  try {
    const loans = await loanService.getActiveLoans();
    res.status(200).json({ success: true, count: loans.length, data: loans });
  } catch (error) {
    next(error);
  }
};

const getOverdueLoans = async (req, res, next) => {
  try {
    const loans = await loanService.getOverdueLoans();
    res.status(200).json({ success: true, count: loans.length, data: loans });
  } catch (error) {
    next(error);
  }
};

const getDueSoonLoans = async (req, res, next) => {
  try {
    const days = req.query.days !== undefined ? Number(req.query.days) : 3;
    const loans = await loanService.getDueSoonLoans({ days });
    res.status(200).json({ success: true, count: loans.length, data: loans });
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
