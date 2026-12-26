const express = require('express');
const memberController = require('../controllers/memberController');
const validateObjectId = require('../middleware/validateObjectId');
const { validateCreateMember, validateUpdateMember } = require('../validators/memberValidator');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const { requireCsrf } = require('../middleware/csrfMiddleware');

const router = express.Router();

router.use(requireAuth);

router.post(
  '/',
  requireRole('admin'),
  requireCsrf,
  validateCreateMember,
  memberController.createMember
);
router.get('/', requireRole('admin', 'operator'), memberController.getAllMembers);
router.get(
  '/:id',
  requireRole('admin', 'operator'),
  validateObjectId,
  memberController.getMemberById
);
router.put(
  '/:id',
  requireRole('admin'),
  requireCsrf,
  validateObjectId,
  validateUpdateMember,
  memberController.updateMember
);
router.patch(
  '/:id/deactivate',
  requireRole('admin'),
  requireCsrf,
  validateObjectId,
  memberController.deactivateMember
);

module.exports = router;
