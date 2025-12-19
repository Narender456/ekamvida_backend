const express = require('express');
const router = express.Router();
const userController = require('../controllers/userBookingController');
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

router.post('/', authenticateUser, userController.userCreateBooking);
router.get('/', authenticateUser, userController.getUserBookings);
router.get('/:id', authenticateUser, userController.getUserBookingById);
router.put('/:id/cancel', authenticateUser, userController.cancelBooking);

// Get upcoming bookings for the authenticated user
// Get upcoming bookings for the authenticated user
// router.get('/upcoming', authenticateUser, userController.getUpcomingBookings);

// // Test endpoint to verify authentication
// router.get('/auth-test', authenticateUser, userController.testAuth);

module.exports = router;
