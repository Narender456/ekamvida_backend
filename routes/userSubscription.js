// File: routes/userSubscriptionRoutes.js
const express = require('express');
const router = express.Router();
const userSubscriptionController = require('../controllers/userSubscriptionController');
const auth = require('../middlewares/auth');

// Authentication middleware that sets req.userId from the decoded token
const authenticateUser = auth.authenticateToken;

/**
 * @route GET /api/userSubscription
 * @desc Get all subscriptions for the current user
 * @access Private
 */
router.get('/', authenticateUser, async (req, res) => {
  try {
    // Redirect to the controller with the userId from the token
    req.params.userId = req.userId;
    return userSubscriptionController.getUserSubscriptions(req, res);
  } catch (err) {
    console.error('Error in userSubscription route:', err);
    res.status(500).json({ success: false, message: 'Server error', error: err.message });
  }
});

/**
 * @route GET /api/userSubscription/me/active
 * @desc Get current active subscription for the authenticated user
 * @access Private
 */
router.get('/me/active', authenticateUser, async (req, res) => {
  try {
    // Set userId parameter from the authenticated user
    req.params.userId = req.userId;
    return userSubscriptionController.getUserActiveSubscription(req, res);
  } catch (err) {
    console.error('Error in active subscription route:', err);
    res.status(500).json({ success: false, message: 'Server error', error: err.message });
  }
});

/**
 * @route GET /api/userSubscription/me/history
 * @desc Get subscription history for the authenticated user
 * @access Private
 */
router.get('/me/history', authenticateUser, async (req, res) => {
  try {
    // Set userId parameter from the authenticated user
    req.params.userId = req.userId;
    return userSubscriptionController.getUserSubscriptionHistory(req, res);
  } catch (err) {
    console.error('Error in subscription history route:', err);
    res.status(500).json({ success: false, message: 'Server error', error: err.message });
  }
});

/**
 * @route GET /api/userSubscription/:userId
 * @desc Get subscriptions for a specific user (admin only)
 * @access Private/Admin
 */
router.get('/:userId', authenticateUser, auth.authorizeAdmin, async (req, res) => {
  try {
    return userSubscriptionController.getUserSubscriptions(req, res);
  } catch (err) {
    console.error('Error in getUserSubscriptions route:', err);
    res.status(500).json({ success: false, message: 'Server error', error: err.message });
  }
});

/**
 * @route GET /api/userSubscription/:userId/active
 * @desc Get active subscription for a specific user (admin only)
 * @access Private/Admin
 */
router.get('/:userId/active', authenticateUser, auth.authorizeAdmin, async (req, res) => {
  try {
    return userSubscriptionController.getUserActiveSubscription(req, res);
  } catch (err) {
    console.error('Error in getUserActiveSubscription route:', err);
    res.status(500).json({ success: false, message: 'Server error', error: err.message });
  }
});

/**
 * @route GET /api/userSubscription/:userId/history
 * @desc Get subscription history for a specific user (admin only)
 * @access Private/Admin
 */
router.get('/:userId/history', authenticateUser, auth.authorizeAdmin, async (req, res) => {
  try {
    return userSubscriptionController.getUserSubscriptionHistory(req, res);
  } catch (err) {
    console.error('Error in getUserSubscriptionHistory route:', err);
    res.status(500).json({ success: false, message: 'Server error', error: err.message });
  }
});

module.exports = router;