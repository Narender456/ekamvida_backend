const Booking = require('../models/Booking');
const nodemailer = require('nodemailer');
const TimeSlot = require('../models/TimeSlot');
require('dotenv').config();



const transporter = nodemailer.createTransport({
    service: 'gmail', // or your preferred email service
    auth: {
        user: process.env.EMAIL_USER, // your email
        pass: process.env.EMAIL_PASS // your email password or app-specific password
    }
});

// Email template for booking confirmation
const sendBookingConfirmationEmail = async (booking) => {
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: booking.client_email,
    subject: 'Booking Confirmation',
    html: `
      <h1>Booking Confirmation</h1>
      <p>Dear ${booking.client_name},</p>
      <p>Thank you for your booking. Here are your booking details:</p>
      <ul>
        <li>Booking ID: ${booking._id}</li>
        <li>Service: ${booking.service.service_name}</li>
        <li>Date: ${new Date(booking.date).toLocaleDateString()}</li>
        <li>Time: ${booking.time}</li>
       
      </ul>
      <p>If you need to make any changes to your booking, please contact us.</p>
      <p>Best regards,<br>Your Service Team</p>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log('Booking confirmation email sent successfully');
  } catch (error) {
    console.error('Error sending booking confirmation email:', error);
    throw error;
  }
};



exports.userCreateBooking = async (req, res) => {
  try {
    const userId = req.userId;
    const { service, date, time } = req.body;

    // Find the corresponding time slot
    const timeSlot = await TimeSlot.findOne({ date, time });
    if (!timeSlot) {
      return res.status(404).json({ message: 'Time slot not found' });
    }

    if (timeSlot.isFullyBooked) {
      return res.status(400).json({ message: 'Time slot is fully booked' });
    }

    // Create a new booking
    const bookingData = { ...req.body, userId };
    const newBooking = new Booking(bookingData);
    const savedBooking = await newBooking.save();

    // Update the time slot
    timeSlot.currentBookings += 1;
    timeSlot.bookings.push({ userId });
    await timeSlot.save();

    const populatedBooking = await Booking.findById(savedBooking._id).populate('service');

    // Send booking confirmation email
    try {
      await sendBookingConfirmationEmail(populatedBooking);
    } catch (emailError) {
      console.error('Failed to send confirmation email:', emailError);
    }

    res.status(201).json({
      booking: savedBooking,
      message: 'Booking created successfully. Confirmation email has been sent.',
    });
  } catch (error) {
    console.error('Error creating booking:', error);
    res.status(400).json({ message: 'Error creating booking', error });
  }
};


// Get all bookings for a specific user
// controllers/userBookingController.js
exports.getUserBookings = async (req, res) => {
  try {
    const userId = req.userId; // From your auth middleware
    
    const userBookings = await Booking.find({ userId: userId }).populate('service');
    
    res.status(200).json(userBookings);
  } catch (error) {
    console.error('Error in getUserBookings:', error);
    res.status(500).json({ error: 'Error fetching user bookings' });
  }
};
// Get a specific booking for a user by ID
exports.getUserBookingById = async (req, res) => {
  try {
    const userId = req.user.id; // Assuming the user ID is available in the authenticated request
    const bookingId = req.params.id;

    const booking = await Booking.findOne({ _id: bookingId, user_id: userId }).populate('service');

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found or does not belong to the user.' });
    }

    res.status(200).json(booking);
  } catch (error) {
    console.error('Error fetching user booking:', error);
    res.status(500).json({ message: 'Error fetching user booking', error });
  }
};


// Email template for booking cancellation
const sendBookingCancellationEmail = async (booking) => {
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: booking.client_email,
    subject: 'Booking Cancellation Confirmation',
    html: `
      <h1>Booking Cancellation Confirmation</h1>
      <p>Dear ${booking.client_name},</p>
      <p>Your booking has been cancelled successfully. Here are the cancelled booking details:</p>
      <ul>

        <li>Service: ${booking.service.service_name}</li>
        <li>Date: ${new Date(booking.date).toLocaleDateString()}</li>
        <li>Time: ${booking.time}</li>
      </ul>
      <p>If you wish to make a new booking, please visit our website.</p>
      <p>Best regards,<br>Your Service Team</p>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log('Booking cancellation email sent successfully');
  } catch (error) {
    console.error('Error sending booking cancellation email:', error);
    throw error;
  }
};

exports.cancelBooking = async (req, res) => {
  try {
    const userId = req.userId;
    const bookingId = req.params.id;

    // First, check if the booking exists and belongs to the user
    const booking = await Booking.findOne({
      _id: bookingId,
      userId: userId
    }).populate('service');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found or does not belong to you'
      });
    }

    // Check if the booking can be cancelled (only pending bookings)
    if (booking.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: 'Only pending bookings can be cancelled'
      });
    }

    // Update the booking status
    booking.status = 'declined';
    await booking.save();

    // Update the time slot
    const timeSlot = await TimeSlot.findOne({ date: booking.date, time: booking.time });
    if (timeSlot) {
      timeSlot.currentBookings = Math.max(0, timeSlot.currentBookings - 1);
      timeSlot.bookings = timeSlot.bookings.filter(b => b.userId.toString() !== booking.userId.toString());
      await timeSlot.save();
    }

    try {
      await sendBookingCancellationEmail(booking);
    } catch (emailError) {
      console.error('Failed to send cancellation email:', emailError);
    }

    res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully',
      booking: booking
    });
  } catch (error) {
    console.error('Error cancelling booking:', error);
    res.status(500).json({
      success: false,
      message: 'Error cancelling booking',
      error: error.message
    });
  }
};


// // Get upcoming bookings for the authenticated user
// exports.getUpcomingBookings = async (req, res) => {
//   try {
//     const userId = req.user.id;
//     const currentDate = new Date();
    
//     // Find all active bookings (pending or approved) with dates in the future
//     const upcomingBookings = await Booking.find({
//       user: userId,
//       status: { $in: ['pending', 'approved'] },
//       date: { $gte: currentDate }
//     })
//     .populate('service', 'service_name location duration price')
//     .sort({ date: 1, time: 1 }); // Sort by date and time
    
//     res.json(upcomingBookings);
//   } catch (err) {
//     console.error('Error fetching upcoming bookings:', err);
//     res.status(500).json({ error: 'Server error' });
//   }
// };

// // Debug endpoint to test authentication
// exports.testAuth = async (req, res) => {
//   try {
//     // Simply return the user ID to confirm authentication is working
//     res.json({ 
//       message: 'Authentication successful', 
//       userId: req.user.id 
//     });
//   } catch (err) {
//     console.error('Auth test error:', err);
//     res.status(500).json({ error: 'Server error' });
//   }
// };
