const memberService = require('../services/memberService');

const minimizeMemberForRole = (member, role) => {
  if (role !== 'operator') {
    return member;
  }
  return {
    _id: member._id,
    name: member.name,
    employeeId: member.employeeId,
    department: member.department,
    isActive: member.isActive,
  };
};

const createMember = async (req, res, next) => {
  try {
    const member = await memberService.createMember(req.body);
    res.status(201).json({ success: true, data: member });
  } catch (error) {
    next(error);
  }
};

const getAllMembers = async (req, res, next) => {
  try {
    const members = await memberService.getAllMembers();
    const role = req.user?.role;
    const data = members.map((member) => minimizeMemberForRole(member, role));
    res.status(200).json({ success: true, count: data.length, data });
  } catch (error) {
    next(error);
  }
};

const getMemberById = async (req, res, next) => {
  try {
    const member = await memberService.getMemberById(req.params.id);
    res.status(200).json({
      success: true,
      data: minimizeMemberForRole(member, req.user?.role),
    });
  } catch (error) {
    next(error);
  }
};

const updateMember = async (req, res, next) => {
  try {
    const member = await memberService.updateMember(req.params.id, req.body);
    res.status(200).json({ success: true, data: member });
  } catch (error) {
    next(error);
  }
};

const deactivateMember = async (req, res, next) => {
  try {
    const member = await memberService.deactivateMember(req.params.id);
    res.status(200).json({ success: true, data: member });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createMember,
  getAllMembers,
  getMemberById,
  updateMember,
  deactivateMember,
};
