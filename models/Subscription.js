// File: models/Subscription.js
const mongoose = require('mongoose');

const SubscriptionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  pricingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Pricing',
    required: true
  },
  startDate: {
    type: Date,
    required: true,
    default: Date.now
  },
  endDate: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['active', 'expired', 'cancelled'],
    default: 'active'
  },
  renewalReminders: [{
    type: Date,
    default: []
  }],
  paymentStatus: {
    type: String,
    enum: ['paid', 'unpaid', 'partial'],
    default: 'paid'
  },
  paymentAmount: {
    type: Number,
    required: true
  },
  notes: {
    type: String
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

// Add pre-save hook to update the status based on endDate
SubscriptionSchema.pre('save', function(next) {
  const now = new Date();
  if (this.endDate < now) {
    this.status = 'expired';
  }
  this.updatedAt = now;
  next();
});

// Method to calculate days left
SubscriptionSchema.methods.daysLeft = function() {
  const now = new Date();
  const end = new Date(this.endDate);
  if (now > end) return 0;
  
  const diffTime = Math.abs(end - now);
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

// Method to check if renewal reminder should be sent
SubscriptionSchema.methods.shouldSendReminder = function() {
  const daysLeft = this.daysLeft();
  // Send reminder when 7, 3, or 1 day left
  return (daysLeft === 7 || daysLeft === 3 || daysLeft === 1) && 
         !this.renewalReminders.some(date => {
           return new Date(date).toDateString() === new Date().toDateString();
         });
};

module.exports = mongoose.model('Subscription', SubscriptionSchema);