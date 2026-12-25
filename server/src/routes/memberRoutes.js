const express = require('express');
const memberController = require('../controllers/memberController');
const validateObjectId = require('../middleware/validateObjectId');
const { validateCreateMember, validateUpdateMember } = require('../validators/memberValidator');

const router = express.Router();

router.post('/', validateCreateMember, memberController.createMember);
router.get('/', memberController.getAllMembers);
router.get('/:id', validateObjectId, memberController.getMemberById);
router.put('/:id', validateObjectId, validateUpdateMember, memberController.updateMember);
router.patch('/:id/deactivate', validateObjectId, memberController.deactivateMember);

module.exports = router;
