// File: models/Pricing.js
const mongoose = require('mongoose');

const PricingSchema = new mongoose.Schema({
  category: {
    type: String,
    required: true,
    enum: ['Trial', 'Monthly Pass', 'Specialty Classes', 'Private Classes']
  },
  name: {
    type: String,
    required: true
  },
  originalPrice: {
    type: Number,
    required: true
  },
  discountedPrice: {
    type: Number,
    default: null
  },
  note: {
    type: String,
    default: null
  },
  priceUnit: {
    type: String,
    default: 'HK$'
  },
  priceNote: {
    type: String,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  sortOrder: {
    type: Number,
    default: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Pricing', PricingSchema);