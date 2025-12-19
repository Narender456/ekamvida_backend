const Booking = require('../models/Booking');
const nodemailer = require('nodemailer');
require('dotenv').config();

// Create a new booking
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

// Create a new booking
exports.createBooking = async (req, res) => {
  try {
    const booking = new Booking(req.body);
    const savedBooking = await booking.save();
    
    // Populate the service information needed for the email
    const populatedBooking = await Booking.findById(savedBooking._id).populate('service');
    
    // Send confirmation email
    try {
      await sendBookingConfirmationEmail(populatedBooking);
    } catch (emailError) {
      console.error('Failed to send confirmation email:', emailError);
      // Note: We don't want to fail the booking creation if email fails
      // but we might want to log this or handle it according to requirements
    }

    res.status(201).json({
      ...savedBooking.toJSON(),
      message: 'Booking created successfully. Confirmation email has been sent.'
    });
  } catch (error) {
    res.status(400).json({ message: 'Error creating booking', error });
  }
};
// Get all bookings
exports.getAllBookings = async (req, res) => {
  try {
    const bookings = await Booking.find().populate('service');
    res.status(200).json(bookings);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching bookings', error });
  }
};

// Get a single booking by ID
exports.getBookingById = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('service');
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }
    res.status(200).json(booking);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching booking', error });
  }
};

// Email template for status updates
const sendStatusEmail = async (booking) => {
  const statusMessage = booking.status === 'approved' ? 'approved' : 'declined';
  
  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: booking.client_email,
    subject: `Booking ${statusMessage.charAt(0).toUpperCase() + statusMessage.slice(1)}`,
    html: `
      <h1>Booking ${statusMessage.charAt(0).toUpperCase() + statusMessage.slice(1)}</h1>
      <p>Dear ${booking.client_name},</p>
      <p>Your booking has been ${statusMessage}. Here are your booking details:</p>
      <ul>
       
        <li>Service: ${booking.service.service_name}</li>
        <li>Date: ${new Date(booking.date).toLocaleDateString()}</li>
        <li>Time: ${booking.time}</li>
      </ul>
      ${booking.status === 'approve' 
        ? '<p>We look forward to seeing you!</p>' 
        : '<p>If you have any questions, please don\'t hesitate to contact us.</p>'}
      <p>Best regards,<br>Your Service Team</p>
    `
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`Status update email sent successfully to ${booking.client_email}`);
    return true;
  } catch (error) {
    console.error('Error sending status update email:', error);
    throw error;
  }
};

// Updated updateBookingStatus function
// Update booking status with email notification
exports.updateBookingStatus = async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['pending', 'approved', 'declined', 'completed'];

  if (!validStatuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid status' });
  }

  try {
    const updatedBooking = await Booking.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).populate('service');

    if (!updatedBooking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    // Send email for approve or decline status
    if (status === 'approved' || status === 'declined') {
      try {
        await sendStatusEmail(updatedBooking);
        res.status(200).json({
          booking: updatedBooking,
          message: `Booking status updated to ${status}. Email notification sent.`
        });
      } catch (emailError) {
        // Log email error but don't fail the status update
        console.error('Failed to send status update email:', emailError);
        res.status(200).json({
          booking: updatedBooking,
          message: `Booking status updated to ${status}. Email notification failed.`,
          emailError: true
        });
      }
    } else {
      res.status(200).json({
        booking: updatedBooking,
        message: `Booking status updated to ${status}`
      });
    }
  } catch (error) {
    console.error('Error updating booking status:', error);
    res.status(500).json({ message: 'Error updating booking status', error });
  }
};


// Update booking
exports.updateBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    const oldStatus = booking.status;
    const newStatus = req.body.status;

    const updatedBooking = await Booking.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    ).populate('service');

    // Send email if status changed to approve or decline
    if ((newStatus === 'approved' || newStatus === 'declined') && oldStatus !== newStatus) {
      try {
        await sendStatusEmail(updatedBooking);
        res.status(200).json({
          booking: updatedBooking,
          message: `Booking updated successfully. Email notification sent.`
        });
      } catch (emailError) {
        console.error('Failed to send status update email:', emailError);
        res.status(200).json({
          booking: updatedBooking,
          message: `Booking updated successfully. Email notification failed.`,
          emailError: true
        });
      }
    } else {
      res.status(200).json({
        booking: updatedBooking,
        message: 'Booking updated successfully'
      });
    }
  } catch (error) {
    console.error('Error updating booking:', error);
    res.status(500).json({ message: 'Error updating booking', error });
  }
};
// Delete a booking
exports.deleteBooking = async (req, res) => {
  try {
    const deletedBooking = await Booking.findByIdAndDelete(req.params.id);
    if (!deletedBooking) {
      return res.status(404).json({ message: 'Booking not found' });
    }
    res.status(200).json({ message: 'Booking deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting booking', error });
  }
};


// // Cancel booking by user
// exports.cancelBooking = async (req, res) => {
//   try {
//     const booking = await Booking.findById(req.params.id);

//     if (!booking) {
//       return res.status(404).json({ message: 'Booking not found' });
//     }

//     // Ensure the logged-in user is the owner of the booking
//     if (booking.user.toString() !== req.user.id) {
//       return res.status(403).json({ message: 'Unauthorized to cancel this booking' });
//     }

//     // Cancel booking (update status or delete)
//     booking.status = 'cancelled'; // Optionally delete: `await booking.remove();`
//     await booking.save();

//     res.status(200).json({ message: 'Booking cancelled successfully', booking });
//   } catch (error) {
//     res.status(500).json({ message: 'Error cancelling booking', error });
//   }
// };


// // Get bookings by user ID
// exports.getBookingsByUserId = async (req, res) => {
//   try {
//     const bookings = await Booking.find({ user: req.params.userId }).populate('service');
//     if (!bookings.length) {
//       return res.status(404).json({ message: 'No bookings found for this user' });
//     }
//     res.status(200).json(bookings);
//   } catch (error) {
//     res.status(500).json({ message: 'Error fetching bookings', error });
//   }
// };
