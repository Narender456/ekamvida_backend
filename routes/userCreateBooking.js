// routes/booking.js
const express = require('express');
const router = express.Router();
const Booking = require('../models/createBooking');
const Schedule = require('../models/Schedule'); // Import Schedule model
const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const authenticateUser = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET); // Ensure JWT_SECRET is secure
      req.userId = decoded.id; // Assuming the token contains the user ID as `id`
      next();
    } catch (err) {
      return res.status(401).json({ error: 'Invalid token' });
    }
  };

// Create a new booking
const transporter = nodemailer.createTransport({
    service: 'gmail', // or your preferred email service
    auth: {
        user: process.env.EMAIL_USER, // your email
        pass: process.env.EMAIL_PASS // your email password or app-specific password
    }
});

// Function to send confirmation email
async function sendConfirmationEmail(booking) {
    try {
        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: booking.clientDetails.email,
            subject: 'Booking Confirmation',
            html: `
                <h1>Booking Confirmation</h1>
                <p>Dear ${booking.clientDetails.name},</p>
                <p>Your booking has been successfully confirmed. Here are your booking details:</p>
                <ul>
                    <li>service Name: ${booking.schedule.service.service_name}</li>
                    <li>Date: ${new Date(booking.schedule.date).toLocaleDateString()}</li>
                    <li>Time: ${booking.schedule.start_time} - ${booking.schedule.end_time} ${booking.schedule.timezone}</li>
                    
                </ul>
                <p>If you need to make any changes to your booking, please contact us.</p>
                <p>Thank you for choosing our service!</p>
            `
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('Email sent: ' + info.response);
        return true;
    } catch (error) {
        console.error('Error sending email:', error);
        return false;
    }
}




// Create a new booking
// Create a new booking
router.post('/', authenticateUser, async (req, res) => {
    try {
        const { clientDetails, schedule } = req.body;

        // Ensure userId is set
        if (!req.userId) {
            return res.status(400).json({ error: 'User ID is missing' });
        }

        // Find the schedule
        const scheduleDoc = await Schedule.findById(schedule);
        if (!scheduleDoc) {
            return res.status(404).json({ error: 'Schedule not found' });
        }

        // Check if the booking limit has been reached
        if (scheduleDoc.currentBookings >= scheduleDoc.bookingLimit) {
            return res.status(400).json({ error: 'Booking limit reached' });
        }

        // Create new booking
        const newBooking = new Booking({
            userId: req.userId,
            clientDetails,
            schedule,
        });

        await newBooking.save();

        // Increment currentBookings count in schedule
        scheduleDoc.currentBookings += 1;
        await scheduleDoc.save();

        // Send confirmation email
        const emailSent = await sendConfirmationEmail(newBooking);
        if (!emailSent) {
            console.warn('Booking created but email could not be sent.');
        }

        res.status(201).json({ 
            message: 'Booking created successfully', 
            booking: newBooking, 
            currentBookings: scheduleDoc.currentBookings 
        });
    } catch (error) {
        console.error('Error creating booking:', error);
        res.status(500).json({ error: 'Failed to create booking' });
    }
});

// Get all bookings
router.get('/', authenticateUser, async (req, res) => {
    try {
        const bookings = await Booking.find({ userId: req.userId })
            .populate('schedule.service')
            .populate('schedule.instructor');
        res.status(200).json(bookings);
    } catch (error) {
        console.error('Error fetching bookings:', error);
        res.status(500).json({ error: 'Failed to fetch bookings' });
    }
});



// Get a booking by ID
router.get('/:id', authenticateUser, async (req, res) => {
    try {
        const booking = await Booking.findOne({ 
            _id: req.params.id, 
            userId: req.userId 
        });
        if (!booking) return res.status(404).json({ message: 'Booking not found' });
        res.status(200).json(booking);
    } catch (error) {
        console.error('Error fetching booking:', error);
        res.status(500).json({ error: 'Failed to fetch booking' });
    }
});


// Function to send cancellation email
async function sendCancellationEmail(booking) {
    try {
        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: booking.clientDetails.email,
            subject: 'Booking Cancellation Confirmation',
            html: `
                <h1>Booking Cancellation Confirmation</h1>
                <p>Dear ${booking.clientDetails.name},</p>
                <p>Your booking has been successfully cancelled. Here are the details of the cancelled booking:</p>
                <ul>
                    <li>Service: ${booking.schedule.service.service_name}</li>
                    <li>Date: ${new Date(booking.schedule.date).toLocaleDateString()}</li>
                    <li>Time: ${booking.schedule.start_time} - ${booking.schedule.end_time} ${booking.schedule.timezone}</li>
                </ul>
                <p>If you would like to make a new booking, please visit our website.</p>
                <p>Thank you for your understanding!</p>
            `
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('Cancellation email sent: ' + info.response);
        return true;
    } catch (error) {
        console.error('Error sending cancellation email:', error);
        return false;
    }
}

// Cancel a booking
router.put('/:id/cancel', authenticateUser, async (req, res) => {
    try {
        // Find the booking and ensure it belongs to the authenticated user
        const booking = await Booking.findOne({
            _id: req.params.id,
            userId: req.userId,
            status: { $in: ['pending', 'approve'] } // Only allow cancellation of pending or approved bookings
        });

        if (!booking) {
            return res.status(404).json({ 
                message: 'Booking not found or cannot be cancelled'
            });
        }

        // Check if the booking is in the future
        const bookingDate = new Date(booking.schedule.date);
        const now = new Date();
        
        if (bookingDate < now) {
            return res.status(400).json({
                message: 'Cannot cancel past bookings'
            });
        }

        // Update the booking status to declined
        booking.status = 'decline';
        await booking.save();

        // Send cancellation confirmation email
        const emailSent = await sendCancellationEmail(booking);
        if (!emailSent) {
            console.warn('Booking cancelled but email could not be sent.');
        }

        res.status(200).json({
            message: 'Booking cancelled successfully',
            booking: booking
        });
    } catch (error) {
        console.error('Error cancelling booking:', error);
        res.status(500).json({ 
            error: 'Failed to cancel booking',
            message: error.message 
        });
    }
});




module.exports = router;