const mongoose = require('mongoose');
const Asset = require('../models/Asset');
const Loan = require('../models/Loan');
const { createError } = require('../middleware/errorHandler');

/**
 * Checks whether an asset has an active loan.
 */
const hasActiveLoan = async (asset, session) => {
  if (asset.status === 'Borrowed') {
    return true;
  }

  const query = Loan.exists({
    asset: asset._id,
    status: 'ACTIVE',
  });
  if (session) {
    query.session(session);
  }
  const activeLoan = await query;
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
  const session = await mongoose.startSession();
  let updatedAsset;

  try {
    await session.withTransaction(async () => {
      const asset = await Asset.findById(id).session(session);
      if (!asset) {
        throw createError('Asset not found', 404);
      }

      const activeLoan = await hasActiveLoan(asset, session);

      if (activeLoan && data.status !== undefined && data.status !== 'Borrowed') {
        throw createError('Cannot manually change status of an asset with an active loan', 409);
      }

      if (!activeLoan && data.status === 'Borrowed') {
        throw createError(
          'Cannot manually set asset status to Borrowed without an active loan',
          400
        );
      }

      const updates = {};
      const updatableFields = ['name', 'assetTag', 'category', 'serialNumber', 'condition', 'status'];
      for (const field of updatableFields) {
        if (data[field] !== undefined) {
          updates[field] = data[field];
        }
      }

      updatedAsset = await Asset.findOneAndUpdate(
        { _id: asset._id, status: asset.status },
        { $set: updates },
        { new: true, runValidators: true, session }
      );

      if (!updatedAsset) {
        const currentAsset = await Asset.findById(id).session(session);
        if (!currentAsset) {
          throw createError('Asset not found', 404);
        }
        throw createError('Cannot manually change status of an asset with an active loan', 409);
      }
    });
  } finally {
    await session.endSession();
  }

  return updatedAsset;
};

const deleteAsset = async (id) => {
  const session = await mongoose.startSession();
  let deletedAsset;

  try {
    await session.withTransaction(async () => {
      const asset = await Asset.findById(id).session(session);
      if (!asset) {
        throw createError('Asset not found', 404);
      }

      const hasLoanHistory =
        asset.status === 'Borrowed' ||
        Boolean(await Loan.exists({ asset: asset._id }).session(session));
      if (hasLoanHistory) {
        throw createError('Cannot delete an asset with existing loan history', 409);
      }

      deletedAsset = await Asset.findOneAndDelete(
        { _id: asset._id, status: asset.status },
        { session }
      );

      if (!deletedAsset) {
        const currentAsset = await Asset.findById(id).session(session);
        if (!currentAsset) {
          throw createError('Asset not found', 404);
        }
        throw createError('Cannot delete an asset with existing loan history', 409);
      }
    });
  } finally {
    await session.endSession();
  }

  return deletedAsset;
};

module.exports = {
  createAsset,
  getAllAssets,
  getAssetById,
  updateAsset,
  deleteAsset,
};
