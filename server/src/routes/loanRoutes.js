const express = require('express');
const loanController = require('../controllers/loanController');
const validateObjectId = require('../middleware/validateObjectId');
const { validateIssueLoan, validateDueSoonQuery } = require('../validators/loanValidator');

const router = express.Router();

router.post('/', validateIssueLoan, loanController.issueLoan);
router.get('/', loanController.getAllLoans);
router.get('/active', loanController.getActiveLoans);
router.get('/overdue', loanController.getOverdueLoans);
router.get('/due-soon', validateDueSoonQuery, loanController.getDueSoonLoans);
router.get('/:id', validateObjectId, loanController.getLoanById);
router.patch('/:id/return', validateObjectId, loanController.returnLoan);

module.exports = router;
