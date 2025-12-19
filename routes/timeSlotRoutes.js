const express = require('express');
const router = express.Router();
const TimeSlot = require('../models/TimeSlot');

// Get all time slots, with optional filters for date and timezone
// Get all time slots with booking information
router.get('/', async (req, res) => {
  try {
    const { date, timezone } = req.query;
    const query = {};

    if (date) {
      query.date = new Date(date);
    }

    if (timezone) {
      query.timezone = timezone;
    }

    const timeSlots = await TimeSlot.find(query)
      .populate('bookings.userId', 'name email') // Assuming User model has these fields
      .select('+bookings');

    const formattedTimeSlots = timeSlots.map(slot => ({
      ...slot.toObject(),
      isFullyBooked: slot.currentBookings >= slot.maxBookings,
      availableSpots: Math.max(0, slot.maxBookings - slot.currentBookings)
    }));

    res.json(formattedTimeSlots);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});


// Get a specific time slot by ID
router.get('/:id', async (req, res) => {
  try {
    const timeSlot = await TimeSlot.findById(req.params.id);
    if (!timeSlot) return res.status(404).json({ message: 'TimeSlot not found' });
    res.json(timeSlot);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create a new time slot
router.post('/', async (req, res) => {
  const { date, time, timezone, maxBookings } = req.body;
  const timeSlot = new TimeSlot({
    date: new Date(date),
    time,
    timezone,
    maxBookings: maxBookings || 10, // Default to 1 if not specified
    currentBookings: 0
  });

  try {
    const newTimeSlot = await timeSlot.save();
    res.status(201).json(newTimeSlot);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update a time slot by ID
// Update time slot (including max bookings)
router.put('/:id', async (req, res) => {
  try {
    const { date, time, timezone, maxBookings } = req.body;
    const timeSlot = await TimeSlot.findById(req.params.id);

    if (!timeSlot) {
      return res.status(404).json({ message: 'TimeSlot not found' });
    }

    if (date) timeSlot.date = new Date(date);
    if (time) timeSlot.time = time;
    if (timezone) timeSlot.timezone = timezone;
    if (maxBookings) {
      // Ensure new maxBookings is not less than current bookings
      if (maxBookings < timeSlot.currentBookings) {
        return res.status(400).json({ 
          message: 'New maximum bookings cannot be less than current bookings' 
        });
      }
      timeSlot.maxBookings = maxBookings;
    }

    const updatedTimeSlot = await timeSlot.save();
    res.json(updatedTimeSlot);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete a time slot by ID
router.delete('/:id', async (req, res) => {
  try {
    const timeSlot = await TimeSlot.findByIdAndDelete(req.params.id);

    if (!timeSlot) {
      return res.status(404).json({ message: 'TimeSlot not found' });
    }

    res.json({ message: 'TimeSlot deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});


module.exports = router;