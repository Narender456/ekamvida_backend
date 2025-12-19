const express = require('express');
const mongoose = require('mongoose');
const Registration = require('../models/Registration');
const Event = require('../models/Event');
const nodemailer = require('nodemailer');
const jwt = require('jsonwebtoken');
const router = express.Router();

// Authentication Middleware
const authenticateUser = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.id; // Store user ID in request object
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

// Get all registrations for the authenticated user
router.get('/', authenticateUser, async (req, res) => {
  try {
    const registrations = await Registration.find({ userId: req.userId }).populate('event');
    if (!registrations.length) {
      return res.status(404).json({ error: 'No registrations found for this user' });
    }
    res.status(200).json(registrations);
  } catch (error) {
    res.status(500).json({ error: 'Error fetching registrations' });
  }
});

// Get a specific registration by ID for the authenticated user
router.get('/:id', authenticateUser, async (req, res) => {
  try {
    const registration = await Registration.findOne({ _id: req.params.id, userId: req.userId }).populate('event');
    if (!registration) return res.status(404).json({ error: 'Registration not found' });
    res.status(200).json(registration);
  } catch (error) {
    res.status(500).json({ error: 'Error fetching the registration' });
  }
});

// Create a new registration for the authenticated user
// Create a new registration for the authenticated user
router.post('/', authenticateUser, async (req, res) => {
    const { name, email, phone, event, title, date, time, location } = req.body;
  
    try {
      // Check if the event exists
      const existingEvent = await Event.findById(event);
      if (!existingEvent) {
        return res.status(404).json({ error: 'Event not found' });
      }
  
      // Create the registration and include the userId
      const newRegistration = new Registration({
        userId: req.userId, // Attach the authenticated user's ID to the registration
        name,
        email,
        phone,
        event,
        title,
        date,
        time,
        location,
      });
  
      await newRegistration.save();
  
      // Configure nodemailer transport
      const transporter = nodemailer.createTransport({
        service: 'Gmail',
        auth: {
          user: process.env.EMAIL_USER, // Your email
          pass: process.env.EMAIL_PASS, // Your email password or app-specific password
        },
      });
  
      // Email content
      const mailOptions = {
        from: process.env.EMAIL_USER, // Sender address
        to: email, // Receiver's email
        subject: 'Registration Confirmation',
        html: `
          <h1>Registration Confirmation</h1>
          <p>Hi ${name},</p>
          <p>Thank you for registering for the event: <strong>${title}</strong>.</p>
          <p><strong>Date:</strong> ${date}</p>
          <p><strong>Time:</strong> ${time}</p>
          <p><strong>Location:</strong> ${location}</p>
          <p>We look forward to seeing you at the event!</p>
        `,
      };
  
      // Send email
      await transporter.sendMail(mailOptions);
  
      res.status(201).json({ message: 'Registration successful and email sent', registration: newRegistration });
    } catch (error) {
      console.error('Error creating registration:', error);
      res.status(500).json({ error: 'Error creating registration', details: error.message });
    }
  });
  

// Update a registration by ID for the authenticated user
router.put('/:id', authenticateUser, async (req, res) => {
  const { name, email, phone, event, title, date, time, location } = req.body;

  try {
    const registration = await Registration.findOne({ _id: req.params.id, userId: req.userId });
    if (!registration) return res.status(404).json({ error: 'Registration not found' });

    if (event) {
      const existingEvent = await Event.findById(event);
      if (!existingEvent) return res.status(404).json({ error: 'Event not found' });
    }

    // Ensure `userId` is included in the update
    registration.userId = req.userId;
    registration.name = name || registration.name;
    registration.email = email || registration.email;
    registration.phone = phone || registration.phone;
    registration.event = event || registration.event;
    registration.title = title || registration.title;
    registration.date = date || registration.date;
    registration.time = time || registration.time;
    registration.location = location || registration.location;

    await registration.save();
    res.status(200).json({ message: 'Registration updated successfully', registration });
  } catch (error) {
    res.status(500).json({ error: 'Error updating registration', details: error.message });
  }
});


// Delete a registration by ID for the authenticated user
router.delete('/:id', authenticateUser, async (req, res) => {
  try {
    const registration = await Registration.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!registration) return res.status(404).json({ error: 'Registration not found' });

    res.status(200).json({ message: 'Registration deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Error deleting registration', details: error.message });
  }
});

module.exports = router;
