const mongoose = require('mongoose');
const { isLoanOverdue } = require('../utils/dateUtils');

const loanSchema = new mongoose.Schema(
  {
    asset: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Asset',
      required: [true, 'Asset is required'],
    },
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Member',
      required: [true, 'Member is required'],
    },
    issueDate: {
      type: Date,
      default: Date.now,
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
    },
    returnDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: {
        values: ['ACTIVE', 'RETURNED'],
        message: 'Status must be ACTIVE or RETURNED',
      },
      default: 'ACTIVE',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Dynamically compute overdue state without persisting it as a status
loanSchema.virtual('isOverdue').get(function () {
  return isLoanOverdue(this);
});

// Enforce at most one ACTIVE loan per asset at the database level
loanSchema.index(
  { asset: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'ACTIVE' },
  }
);

module.exports = mongoose.model('Loan', loanSchema);
