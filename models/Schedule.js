// models/Schedule.js
const mongoose = require('mongoose');

const scheduleSchema = new mongoose.Schema({
    date: {
        type: Date,
        required: true,
    },
    day: {
        type: String,
        required: true,
    },
    start_time: {
        type: String,
        required: true,
    },
    end_time: {
        type: String,
        required: true,
    },
    timezone: {
        type: String,
        required: true,
    },
    service: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Service',
        required: true,
    },
    instructor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Instructor',
        required: true,
    },
    bookingLimit: {
        type: Number,
        required: true,
        default: 10 // Default limit of 10 bookings per schedule
    },
    currentBookings: {
        type: Number,
        default: 0
    }
});

// Add a method to check if schedule is full
scheduleSchema.methods.isBookingLimitReached = function() {
    return this.currentBookings >= this.bookingLimit;
};

const Schedule = mongoose.model('Schedule', scheduleSchema);
module.exports = Schedule;