// File: routes/subscriptions.js
const express = require('express');
const router = express.Router();
const subscriptionController = require('../controllers/subscriptionController');

// Get all subscriptions
router.get('/', subscriptionController.getAllSubscriptions);

// Get active subscriptions
router.get('/active', subscriptionController.getActiveSubscriptions);

// Get user's subscriptions
router.get('/user/:userId', subscriptionController.getUserSubscriptions);

// Get single subscription
router.get('/:id', subscriptionController.getSubscription);

// Create new subscription
router.post('/', subscriptionController.createSubscription);

// Renew subscription
router.post('/:id/renew', subscriptionController.renewSubscription);

// Send renewal reminders manually
router.post('/send-reminders', subscriptionController.sendRenewalReminders);

// Update subscription
router.patch('/:id', subscriptionController.updateSubscription);

// Delete subscription
// router.delete('/:id', subscriptionController.deleteSubscription);

router.delete('/:id', subscriptionController.deleteSubscription);

// Update a subscription
router.put('/:id', subscriptionController.updateSubscription);

module.exports = router;