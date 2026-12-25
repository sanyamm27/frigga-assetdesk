const mongoose = require('mongoose');

const assetSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Asset name is required'],
      trim: true,
    },
    assetTag: {
      type: String,
      required: [true, 'Asset tag is required'],
      unique: true,
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    serialNumber: {
      type: String,
      trim: true,
      default: '',
    },
    condition: {
      type: String,
      enum: {
        values: ['Good', 'Fair', 'Poor'],
        message: 'Condition must be Good, Fair, or Poor',
      },
      default: 'Good',
    },
    status: {
      type: String,
      enum: {
        values: ['Available', 'Borrowed', 'Maintenance'],
        message: 'Status must be Available, Borrowed, or Maintenance',
      },
      default: 'Available',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Asset', assetSchema);
