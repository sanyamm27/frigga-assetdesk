const Asset = require('../models/Asset');
const Loan = require('../models/Loan');
const { createError } = require('../middleware/errorHandler');

/**
 * Checks whether an asset has an active loan.
 */
const hasActiveLoan = async (asset) => {
  if (asset.status === 'Borrowed') {
    return true;
  }

  const activeLoan = await Loan.exists({
    asset: asset._id,
    status: 'ACTIVE',
  });
  return Boolean(activeLoan);
};

const createAsset = async (data) => {
  if (data.status === 'Borrowed') {
    throw createError('Cannot create an asset with Borrowed status directly', 400);
  }

  const asset = await Asset.create({
    name: data.name,
    assetTag: data.assetTag,
    category: data.category,
    serialNumber: data.serialNumber,
    condition: data.condition,
    status: data.status,
  });

  return asset;
};

const getAllAssets = async () => {
  return Asset.find().sort({ createdAt: -1 });
};

const getAssetById = async (id) => {
  const asset = await Asset.findById(id);
  if (!asset) {
    throw createError('Asset not found', 404);
  }
  return asset;
};

const updateAsset = async (id, data) => {
  const asset = await Asset.findById(id);
  if (!asset) {
    throw createError('Asset not found', 404);
  }

  const activeLoan = await hasActiveLoan(asset);

  if (activeLoan && data.status !== undefined && data.status !== 'Borrowed') {
    throw createError('Cannot manually change status of an asset with an active loan', 409);
  }

  if (!activeLoan && data.status === 'Borrowed') {
    throw createError('Cannot manually set asset status to Borrowed without an active loan', 400);
  }

  const updatableFields = ['name', 'assetTag', 'category', 'serialNumber', 'condition', 'status'];
  for (const field of updatableFields) {
    if (data[field] !== undefined) {
      asset[field] = data[field];
    }
  }

  await asset.save();
  return asset;
};

const deleteAsset = async (id) => {
  const asset = await Asset.findById(id);
  if (!asset) {
    throw createError('Asset not found', 404);
  }

  const hasLoanHistory =
    asset.status === 'Borrowed' || Boolean(await Loan.exists({ asset: asset._id }));
  if (hasLoanHistory) {
    throw createError('Cannot delete an asset with existing loan history', 409);
  }

  await asset.deleteOne();
  return asset;
};

module.exports = {
  createAsset,
  getAllAssets,
  getAssetById,
  updateAsset,
  deleteAsset,
};
