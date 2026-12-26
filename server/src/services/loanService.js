const mongoose = require('mongoose');
const Loan = require('../models/Loan');
const Asset = require('../models/Asset');
const Member = require('../models/Member');
const { createError } = require('../middleware/errorHandler');
const {
  parseDueDateIST,
  isDueDateInPast,
  getDueSoonWindowEndIST,
} = require('../utils/dateUtils');

const ASSET_FIELDS = 'name assetTag category serialNumber condition status';
const MEMBER_FIELDS = 'name email employeeId department isActive';

/**
 * Issues an available asset to an active member inside a MongoDB transaction.
 */
const issueAsset = async ({ assetId, memberId, dueDate }) => {
  const parsedDueDate = parseDueDateIST(dueDate);
  if (!parsedDueDate || isDueDateInPast(parsedDueDate)) {
    throw createError('Due date must be a valid future date', 400);
  }

  const session = await mongoose.startSession();
  let createdLoanId;

  try {
    await session.withTransaction(async () => {
      // Actual write to Member coordinates with concurrent deactivation inside transactions
      const member = await Member.findOneAndUpdate(
        { _id: memberId, isActive: true },
        { $inc: { __v: 1 } },
        { new: true, session }
      );
      if (!member) {
        const existingMember = await Member.findById(memberId).session(session);
        if (!existingMember) {
          throw createError('Member not found', 404);
        }
        throw createError('Inactive members cannot borrow assets', 400);
      }

      // Atomic conditional update prevents concurrent double-borrowing
      const asset = await Asset.findOneAndUpdate(
        { _id: assetId, status: 'Available' },
        { $set: { status: 'Borrowed' } },
        { new: true, session }
      );

      if (!asset) {
        const existingAsset = await Asset.findById(assetId).session(session);
        if (!existingAsset) {
          throw createError('Asset not found', 404);
        }
        throw createError(
          `Asset is not available for borrowing (current status: ${existingAsset.status})`,
          409
        );
      }

      const [loan] = await Loan.create(
        [
          {
            asset: asset._id,
            member: member._id,
            issueDate: new Date(),
            dueDate: parsedDueDate,
            status: 'ACTIVE',
          },
        ],
        { session }
      );

      createdLoanId = loan._id;
    });
  } finally {
    await session.endSession();
  }

  return Loan.findById(createdLoanId)
    .populate('asset', ASSET_FIELDS)
    .populate('member', MEMBER_FIELDS);
};

/**
 * Returns an active loan and sets the associated asset back to Available inside a transaction.
 */
const returnAsset = async (loanId) => {
  const session = await mongoose.startSession();
  let returnedLoanId;

  try {
    await session.withTransaction(async () => {
      // Atomic conditional update prevents concurrent double-returns
      const loan = await Loan.findOneAndUpdate(
        { _id: loanId, status: 'ACTIVE' },
        { $set: { status: 'RETURNED', returnDate: new Date() } },
        { new: true, session }
      );

      if (!loan) {
        const existingLoan = await Loan.findById(loanId).session(session);
        if (!existingLoan) {
          throw createError('Loan not found', 404);
        }
        throw createError('Loan has already been returned', 409);
      }

      await Asset.findByIdAndUpdate(
        loan.asset,
        { $set: { status: 'Available' } },
        { new: true, session }
      );

      returnedLoanId = loan._id;
    });
  } finally {
    await session.endSession();
  }

  return Loan.findById(returnedLoanId)
    .populate('asset', ASSET_FIELDS)
    .populate('member', MEMBER_FIELDS);
};

/**
 * Retrieves all loans with optional status filtering and pagination.
 */
const getAllLoans = async ({ status, page = 1, limit = 20 } = {}) => {
  const filter = {};

  if (status !== undefined) {
    const normalizedStatus = String(status).toUpperCase();
    if (!['ACTIVE', 'RETURNED'].includes(normalizedStatus)) {
      throw createError('status filter must be ACTIVE or RETURNED', 400);
    }
    filter.status = normalizedStatus;
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [loans, total] = await Promise.all([
    Loan.find(filter)
      .populate('asset', ASSET_FIELDS)
      .populate('member', MEMBER_FIELDS)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Loan.countDocuments(filter),
  ]);

  return {
    loans,
    total,
    page: pageNum,
    totalPages: Math.ceil(total / limitNum) || 1,
  };
};

/**
 * Retrieves a single loan by ID.
 */
const getLoanById = async (id) => {
  const loan = await Loan.findById(id)
    .populate('asset', ASSET_FIELDS)
    .populate('member', MEMBER_FIELDS);

  if (!loan) {
    throw createError('Loan not found', 404);
  }

  return loan;
};

/**
 * Retrieves all currently active loans.
 */
const getActiveLoans = async () => {
  return Loan.find({ status: 'ACTIVE' })
    .populate('asset', ASSET_FIELDS)
    .populate('member', MEMBER_FIELDS)
    .sort({ dueDate: 1 });
};

/**
 * Retrieves all active loans whose dueDate is before the current date.
 */
const getOverdueLoans = async (now = new Date()) => {
  return Loan.find({
    status: 'ACTIVE',
    dueDate: { $lt: now },
  })
    .populate('asset', ASSET_FIELDS)
    .populate('member', MEMBER_FIELDS)
    .sort({ dueDate: 1 });
};

/**
 * Retrieves active loans due between `now` and the end of the `days`-th following IST calendar day.
 */
const getDueSoonLoans = async ({ days = 3, now = new Date() } = {}) => {
  const windowEnd = getDueSoonWindowEndIST(days, now);

  return Loan.find({
    status: 'ACTIVE',
    dueDate: {
      $gte: now,
      $lte: windowEnd,
    },
  })
    .populate('asset', ASSET_FIELDS)
    .populate('member', MEMBER_FIELDS)
    .sort({ dueDate: 1 });
};

module.exports = {
  issueAsset,
  returnAsset,
  getAllLoans,
  getLoanById,
  getActiveLoans,
  getOverdueLoans,
  getDueSoonLoans,
};
