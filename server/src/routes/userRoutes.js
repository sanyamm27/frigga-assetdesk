const express = require('express');
const userController = require('../controllers/userController');
const validateObjectId = require('../middleware/validateObjectId');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const { requireCsrf } = require('../middleware/csrfMiddleware');

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

router.get('/', userController.getAllUsers);
router.post('/', requireCsrf, userController.createUser);
router.patch('/:id', requireCsrf, validateObjectId, userController.updateUser);

module.exports = router;
