const Member = require('../models/Member');
const Loan = require('../models/Loan');
const { createError } = require('../middleware/errorHandler');

const ensureNoActiveLoans = async (memberId) => {
  const activeLoan = await Loan.exists({ member: memberId, status: 'ACTIVE' });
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

const updateMember = async (id, data) => {
  const member = await Member.findById(id);
  if (!member) {
    throw createError('Member not found', 404);
  }

  if (data.isActive === false) {
    await ensureNoActiveLoans(member._id);
  }

  const updatableFields = ['name', 'email', 'employeeId', 'department', 'isActive'];
  for (const field of updatableFields) {
    if (data[field] !== undefined) {
      member[field] = data[field];
    }
  }

  await member.save();
  return member;
};

const deactivateMember = async (id) => {
  const member = await Member.findById(id);
  if (!member) {
    throw createError('Member not found', 404);
  }

  await ensureNoActiveLoans(member._id);

  member.isActive = false;
  await member.save();
  return member;
};

module.exports = {
  createMember,
  getAllMembers,
  getMemberById,
  updateMember,
  deactivateMember,
};
