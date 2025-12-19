// File: controllers/userSubscriptionController.js
const Subscription = require('../models/Subscription');
const User = require('../models/User');
const moment = require('moment');

/**
 * Get subscriptions for a specific user with filtering and pagination
 * @route GET /api/users/:userId/subscriptions
 */
exports.getUserSubscriptions = async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Check if user exists
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }
    
    // Parse query parameters for filtering
    const { status, startDate, endDate, page = 1, limit = 10 } = req.query;
    
    // Build filter object
    const filter = { userId };
    
    // Add status filter if provided
    if (status) {
      filter.status = status;
    }
    
    // Add date range filters if provided
    if (startDate) {
      filter.startDate = { $gte: new Date(startDate) };
    }
    
    if (endDate) {
      filter.endDate = { $lte: new Date(endDate) };
    }
    
    // Calculate skip value for pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    // Get total count for pagination
    const total = await Subscription.countDocuments(filter);
    
    // Execute query with pagination and sorting
    const subscriptions = await Subscription.find(filter)
      .populate('pricingId')
      .sort({ startDate: -1 }) // Sort by most recent first
      .skip(skip)
      .limit(parseInt(limit));
    
    // Format subscriptions with additional calculated fields
    const formattedSubscriptions = subscriptions.map(sub => {
      const plainSub = sub.toObject();
      return {
        ...plainSub,
        daysLeft: sub.daysLeft(),
        isActive: sub.status === 'active',
        startDateFormatted: moment(sub.startDate).format('MMM DD, YYYY'),
        endDateFormatted: moment(sub.endDate).format('MMM DD, YYYY')
      };
    });
    
    // Return response with pagination metadata
    res.json({
      success: true,
      count: formattedSubscriptions.length,
      total,
      totalPages: Math.ceil(total / parseInt(limit)),
      page: parseInt(page),
      subscriptions: formattedSubscriptions
    });
  } catch (err) {
    console.error('Error fetching user subscriptions:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch user subscriptions',
      error: err.message
    });
  }
};

/**
 * Get current active subscription for a user
 * @route GET /api/users/:userId/subscriptions/active
 */
exports.getUserActiveSubscription = async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Check if user exists
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }
    
    // Find active subscription for the user
    const activeSubscription = await Subscription.findOne({
      userId,
      status: 'active',
      endDate: { $gte: new Date() }
    })
    .populate('pricingId')
    .sort({ endDate: 1 }); // Soonest expiring first
    
    // If no active subscription found
    if (!activeSubscription) {
      return res.json({
        success: true,
        hasActiveSubscription: false,
        message: 'No active subscription found for this user'
      });
    }
    
    // Format subscription with additional fields
    const formattedSubscription = {
      ...activeSubscription.toObject(),
      daysLeft: activeSubscription.daysLeft(),
      startDateFormatted: moment(activeSubscription.startDate).format('MMM DD, YYYY'),
      endDateFormatted: moment(activeSubscription.endDate).format('MMM DD, YYYY')
    };
    
    res.json({
      success: true,
      hasActiveSubscription: true,
      subscription: formattedSubscription
    });
  } catch (err) {
    console.error('Error fetching user active subscription:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch user active subscription',
      error: err.message
    });
  }
};

/**
 * Get subscription history for a user
 * @route GET /api/users/:userId/subscriptions/history
 */
exports.getUserSubscriptionHistory = async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 10 } = req.query;
    
    // Check if user exists
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'User not found' 
      });
    }
    
    // Calculate skip value for pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    // Get total count for pagination
    const total = await Subscription.countDocuments({ userId });
    
    // Execute query with pagination
    const subscriptions = await Subscription.find({ userId })
      .populate('pricingId')
      .sort({ createdAt: -1 }) // Sort by creation date, newest first
      .skip(skip)
      .limit(parseInt(limit));
    
    // Format subscriptions
    const formattedSubscriptions = subscriptions.map(sub => {
      const plainSub = sub.toObject();
      return {
        ...plainSub,
        daysLeft: sub.daysLeft(),
        startDateFormatted: moment(sub.startDate).format('MMM DD, YYYY'),
        endDateFormatted: moment(sub.endDate).format('MMM DD, YYYY'),
        createdAtFormatted: moment(sub.createdAt).format('MMM DD, YYYY')
      };
    });
    
    // Add analytics for subscription history
    const analytics = {
      totalSpent: formattedSubscriptions.reduce((sum, sub) => sum + sub.paymentAmount, 0),
      totalSubscriptions: total,
      mostFrequentPlan: getMostFrequentPlan(formattedSubscriptions)
    };
    
    res.json({
      success: true,
      count: formattedSubscriptions.length,
      total,
      totalPages: Math.ceil(total / parseInt(limit)),
      page: parseInt(page),
      subscriptions: formattedSubscriptions,
      analytics
    });
  } catch (err) {
    console.error('Error fetching user subscription history:', err);
    res.status(500).json({ 
      success: false, 
      message: 'Failed to fetch user subscription history',
      error: err.message
    });
  }
};

// Helper function to get most frequent subscription plan
function getMostFrequentPlan(subscriptions) {
  if (!subscriptions.length) return null;
  
  const planCounts = {};
  let maxCount = 0;
  let mostFrequentPlan = null;
  
  subscriptions.forEach(sub => {
    if (!sub.pricingId) return;
    
    const planId = sub.pricingId._id.toString();
    planCounts[planId] = (planCounts[planId] || 0) + 1;
    
    if (planCounts[planId] > maxCount) {
      maxCount = planCounts[planId];
      mostFrequentPlan = sub.pricingId;
    }
  });
  
  return mostFrequentPlan;
}