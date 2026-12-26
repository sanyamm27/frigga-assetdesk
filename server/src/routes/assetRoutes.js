const express = require('express');
const assetController = require('../controllers/assetController');
const validateObjectId = require('../middleware/validateObjectId');
const { validateCreateAsset, validateUpdateAsset } = require('../validators/assetValidator');
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const { requireCsrf } = require('../middleware/csrfMiddleware');

const router = express.Router();

router.use(requireAuth);

router.post('/', requireRole('admin'), requireCsrf, validateCreateAsset, assetController.createAsset);
router.get('/', requireRole('admin', 'operator'), assetController.getAllAssets);
router.get('/:id', requireRole('admin', 'operator'), validateObjectId, assetController.getAssetById);
router.put(
  '/:id',
  requireRole('admin'),
  requireCsrf,
  validateObjectId,
  validateUpdateAsset,
  assetController.updateAsset
);
router.delete(
  '/:id',
  requireRole('admin'),
  requireCsrf,
  validateObjectId,
  assetController.deleteAsset
);

module.exports = router;
