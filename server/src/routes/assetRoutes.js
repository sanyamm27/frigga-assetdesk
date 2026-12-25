const express = require('express');
const assetController = require('../controllers/assetController');
const validateObjectId = require('../middleware/validateObjectId');
const { validateCreateAsset, validateUpdateAsset } = require('../validators/assetValidator');

const router = express.Router();

router.post('/', validateCreateAsset, assetController.createAsset);
router.get('/', assetController.getAllAssets);
router.get('/:id', validateObjectId, assetController.getAssetById);
router.put('/:id', validateObjectId, validateUpdateAsset, assetController.updateAsset);
router.delete('/:id', validateObjectId, assetController.deleteAsset);

module.exports = router;
