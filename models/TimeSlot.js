// TimeSlot Schema (models/TimeSlot.js)
const mongoose = require('mongoose');

const timeSlotSchema = new mongoose.Schema({
  date: {
    type: Date,
    required: true,
  },
  time: {
    type: String,
    required: true,
  },
  timezone: {
    type: String,
    required: true,
    enum: ['IST', 'BST'],
  },
  isAvailable: {
    type: Boolean,
    default: true,
  },
  // New fields for booking limits
  maxBookings: {
    type: Number,
    required: true,
    default: 10, // Default to 1 booking per slot
  },
  currentBookings: {
    type: Number,
    default: 0,
  },
  // Array to store booking details
  bookings: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    bookedAt: {
      type: Date,
      default: Date.now
    }
  }]
});

// Add a virtual property to check if slot is fully booked
timeSlotSchema.virtual('isFullyBooked').get(function() {
  return this.currentBookings >= this.maxBookings;
});

// Update isAvailable before saving
timeSlotSchema.pre('save', function(next) {
  this.isAvailable = this.currentBookings < this.maxBookings;
  next();
});

module.exports = mongoose.model('TimeSlot', timeSlotSchema);