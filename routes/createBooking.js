// routes/booking.js
const express = require('express');
const router = express.Router();
const Booking = require('../models/createBooking');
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


router.post('/send-status-email', async (req, res) => {
    try {
      const { bookingId, status, email, name, serviceName, date, startTime, endTime, timezone } = req.body;
  
      const subject = `Booking ${status === 'approve' ? 'Approved' : 'Declined'} - ${serviceName}`;
      const html = `
        <h1>Booking ${status === 'approve' ? 'Approved' : 'Declined'}</h1>
        <p>Dear ${name},</p>
        <p>Your booking for ${serviceName} has been ${status === 'approve' ? 'approved' : 'declined'}.</p>
        <p>Booking details:</p>
        <ul>
          <li>Service: ${serviceName}</li>
          <li>Date: ${new Date(date).toLocaleDateString()}</li>
          <li>Time: ${startTime} - ${endTime} ${timezone}</li>
        </ul>
        ${status === 'approve' 
          ? '<p>We look forward to seeing you!</p>' 
          : '<p>We apologize for any inconvenience. Please contact us if you have any questions.</p>'}
        <p>Thank you for choosing our service.</p>
      `;
  
      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: email,
        subject: subject,
        html: html
      };
  
      const info = await transporter.sendMail(mailOptions);
      console.log('Status update email sent: ' + info.response);
  
      res.status(200).json({ message: 'Status update email sent successfully' });
    } catch (error) {
      console.error('Error sending status update email:', error);
      res.status(500).json({ error: 'Failed to send status update email' });
    }
  });

// Create a new booking
router.post('/', async (req, res) => {
    try {
        const { clientDetails, schedule } = req.body;

        const newBooking = new Booking({
            clientDetails,
            schedule
        });

        await newBooking.save();
        
        // Send confirmation email
        const emailSent = await sendConfirmationEmail(newBooking);

        res.status(201).json({ 
            message: 'Booking created successfully', 
            booking: newBooking,
            emailSent: emailSent
        });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});
// Get all bookings
router.get('/', async (req, res) => {
    try {
        const bookings = await Booking.find();
        res.status(200).json(bookings);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get a booking by ID
router.get('/:id', async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) return res.status(404).json({ message: 'Booking not found' });
        res.status(200).json(booking);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Update a booking by ID
router.put('/:id', async (req, res) => {
    try {
        const { status } = req.body;

        console.log("Incoming status update:", status); // Debug log

        const updatedBooking = await Booking.findByIdAndUpdate(
            req.params.id,
            { $set: req.body },
            { new: true, runValidators: true }
        );

        if (!updatedBooking) return res.status(404).json({ message: 'Booking not found' });

        console.log("Updated Booking:", updatedBooking); // Debug log

        // Send email notification
        try {
            if (status === 'approve' || status === 'decline') {
                console.log("Sending email for:", status);
                await sendStatusEmail(updatedBooking);
            }
        } catch (emailError) {
            console.error("Email sending failed:", emailError);
        }

        res.status(200).json({ message: 'Booking updated successfully', booking: updatedBooking });
    } catch (error) {
        console.error("Backend update error:", error);
        res.status(400).json({ message: error.message });
    }
});


const sendStatusEmail = async (booking) => {
    try {
        console.log("Preparing email for:", booking.status); // Debug log

        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });

        if (!booking.clientDetails?.email) {
            console.error("Missing client email, cannot send email.");
            return;
        }

        const formattedStatus = booking.status === 'approve' ? 'Approved' : 'Declined';
        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: booking.clientDetails.email,
            subject: `Booking Status: ${formattedStatus}`,
            html: `
                <h2>Booking Status Updated</h2>
                <p>Dear ${booking.clientDetails.name},</p>
                <p>Your booking for ${booking.schedule?.service?.service_name} on 
                ${new Date(booking.schedule?.date).toLocaleDateString()} at ${booking.schedule?.start_time} - ${booking.schedule?.end_time} ${booking.schedule?.timezone} has been ${formattedStatus.toLowerCase()}.</p>
                ${booking.status === 'decline' ? '<p>We apologize for any inconvenience.</p>' 
                : '<p>We look forward to serving you!</p>'}
            `
        };

        const info = await transporter.sendMail(mailOptions);
        console.log("Email sent:", info.response);
    } catch (error) {
        console.error("Error sending email:", error);
    }
};



// Delete a booking by ID
router.delete('/:id', async (req, res) => {
    try {
        const deletedBooking = await Booking.findByIdAndDelete(req.params.id);
        if (!deletedBooking) return res.status(404).json({ message: 'Booking not found' });
        res.status(200).json({ message: 'Booking deleted successfully' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Search bookings by client name (optional, for search functionality)
router.get('/search', async (req, res) => {
    try {
        const { name } = req.query;
        const bookings = await Booking.find({ 'clientDetails.name': { $regex: name, $options: 'i' } });
        res.status(200).json(bookings);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});



module.exports = router;