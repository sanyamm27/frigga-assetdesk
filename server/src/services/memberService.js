const mongoose = require('mongoose');
const Member = require('../models/Member');
const Loan = require('../models/Loan');
const { createError } = require('../middleware/errorHandler');

const ensureNoActiveLoans = async (memberId, session) => {
  const query = Loan.exists({ member: memberId, status: 'ACTIVE' });
  if (session) {
    query.session(session);
  }
  const activeLoan = await query;
  if (activeLoan) {
    throw createError('Cannot deactivate a member who currently holds active loans', 409);
  }
};

const createMember = async (data) => {
  const member = await Member.create({
    name: data.name,
    email: data.email,
    employeeId: data.employeeId,
    department: data.department,
  });

  return member;
};

const getAllMembers = async () => {
  return Member.find().sort({ createdAt: -1 });
};

const getMemberById = async (id) => {
  const member = await Member.findById(id);
  if (!member) {
    throw createError('Member not found', 404);
  }
  return member;
};

const applyMemberUpdate = async (id, { checkActiveLoans, buildUpdate }) => {
  const session = await mongoose.startSession();
  let updatedMember;

  try {
    await session.withTransaction(async () => {
      const member = await Member.findById(id).session(session);
      if (!member) {
        throw createError('Member not found', 404);
      }

      if (checkActiveLoans) {
        await ensureNoActiveLoans(member._id, session);
      }

      const updates = buildUpdate();
      const versionFilter = member.__v !== undefined ? { __v: member.__v } : {};
      updatedMember = await Member.findOneAndUpdate(
        { _id: member._id, ...versionFilter },
        { ...(Object.keys(updates).length > 0 && { $set: updates }), $inc: { __v: 1 } },
        { new: true, runValidators: true, session }
      );

      if (!updatedMember) {
        const currentMember = await Member.findById(id).session(session);
        if (!currentMember) {
          throw createError('Member not found', 404);
        }
        throw createError('Member was modified concurrently, please retry', 409);
      }
    });
  } finally {
    await session.endSession();
  }

  return updatedMember;
};

const updateMember = async (id, data) => {
  return applyMemberUpdate(id, {
    checkActiveLoans: data.isActive === false,
    buildUpdate: () => {
      const updates = {};
      const updatableFields = ['name', 'email', 'employeeId', 'department', 'isActive'];
      for (const field of updatableFields) {
        if (data[field] !== undefined) {
          updates[field] = data[field];
        }
      }
      return updates;
    },
  });
};

const deactivateMember = async (id) => {
  return applyMemberUpdate(id, {
    checkActiveLoans: true,
    buildUpdate: () => ({ isActive: false }),
  });
};

module.exports = {
  createMember,
  getAllMembers,
  getMemberById,
  updateMember,
  deactivateMember,
};
