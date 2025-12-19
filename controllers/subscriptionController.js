// File: controllers/subscriptionController.js
const Subscription = require('../models/Subscription');
const User = require('../models/User');
const Pricing = require('../models/Pricing');
const nodemailer = require('nodemailer');
const moment = require('moment');

// Configure nodemailer
const transporter = nodemailer.createTransport({
    service: 'gmail', // or your preferred email service
    auth: {
        user: process.env.EMAIL_USER, // your email
        pass: process.env.EMAIL_PASS // your email password or app-specific password
    }
});

exports.getAllSubscriptions = async (req, res) => {
  try {
    const subscriptions = await Subscription.find()
      .populate('userId', 'name email phone')
      .populate('pricingId')
      .sort({ endDate: 1 });
    
    // Format subscriptions with days left
    const formattedSubscriptions = subscriptions.map(sub => {
      const plainSub = sub.toObject();
      return {
        ...plainSub,
        daysLeft: sub.daysLeft(),
        endDateFormatted: moment(sub.endDate).format('MMM DD, YYYY')
      };
    });
    
    res.json(formattedSubscriptions);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getActiveSubscriptions = async (req, res) => {
  try {
    const subscriptions = await Subscription.find({ status: 'active' })
      .populate('userId', 'name email phone')
      .populate('pricingId')
      .sort({ endDate: 1 });
    
    // Format subscriptions with days left
    const formattedSubscriptions = subscriptions.map(sub => {
      const plainSub = sub.toObject();
      return {
        ...plainSub,
        daysLeft: sub.daysLeft(),
        endDateFormatted: moment(sub.endDate).format('MMM DD, YYYY')
      };
    });
    
    res.json(formattedSubscriptions);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getUserSubscriptions = async (req, res) => {
  try {
    const subscriptions = await Subscription.find({ userId: req.params.userId })
      .populate('pricingId')
      .sort({ createdAt: -1 });
    
    // Format subscriptions with days left
    const formattedSubscriptions = subscriptions.map(sub => {
      const plainSub = sub.toObject();
      return {
        ...plainSub,
        daysLeft: sub.daysLeft(),
        startDateFormatted: moment(sub.startDate).format('MMM DD, YYYY'),
        endDateFormatted: moment(sub.endDate).format('MMM DD, YYYY')
      };
    });
    
    res.json(formattedSubscriptions);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getSubscription = async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.id)
      .populate('userId', 'name email phone')
      .populate('pricingId');
    
    if (!subscription) {
      return res.status(404).json({ message: 'Subscription not found' });
    }
    
    const formattedSubscription = {
      ...subscription.toObject(),
      daysLeft: subscription.daysLeft(),
      startDateFormatted: moment(subscription.startDate).format('MMM DD, YYYY'),
      endDateFormatted: moment(subscription.endDate).format('MMM DD, YYYY')
    };
    
    res.json(formattedSubscription);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.createSubscription = async (req, res) => {
  try {
    // Validate user and pricing existence
    const [user, pricing] = await Promise.all([
      User.findById(req.body.userId),
      Pricing.findById(req.body.pricingId)
    ]);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    if (!pricing) {
      return res.status(404).json({ message: 'Pricing package not found' });
    }
    
    // Calculate end date based on pricing category
    let durationInDays = 30; // Default to 30 days
    
    if (pricing.category === 'Monthly Pass') {
      durationInDays = 30;
    } else if (pricing.category === 'Trial') {
      // For trial packages, duration depends on the package name
      if (pricing.name.includes('2 classes')) {
        durationInDays = 14; // 2 weeks for 2 classes
      } else if (pricing.name.includes('3 classes')) {
        durationInDays = 21; // 3 weeks for 3 classes
      } else {
        durationInDays = 7; // 1 week for single drop-in
      }
    }
    
    // Create start and end dates
    const startDate = req.body.startDate ? new Date(req.body.startDate) : new Date();
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + durationInDays);
    
    // Determine payment amount based on pricing
    const paymentAmount = pricing.discountedPrice || pricing.originalPrice;
    
    const subscription = new Subscription({
      userId: req.body.userId,
      pricingId: req.body.pricingId,
      startDate,
      endDate,
      paymentStatus: req.body.paymentStatus || 'paid',
      paymentAmount,
      notes: req.body.notes
    });
    
    const newSubscription = await subscription.save();
    
    // Send confirmation email to user
    await sendSubscriptionConfirmation(user, pricing, newSubscription);
    
    res.status(201).json(newSubscription);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.renewSubscription = async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.id)
      .populate('userId')
      .populate('pricingId');
    
    if (!subscription) {
      return res.status(404).json({ message: 'Subscription not found' });
    }
    
    // Calculate new dates
    let startDate;
    if (subscription.status === 'expired') {
      // If expired, start from today
      startDate = new Date();
    } else {
      // If still active, continue from end date
      startDate = new Date(subscription.endDate);
    }
    
    // Determine duration based on pricing category
    let durationInDays = 30; // Default to 30 days
    if (subscription.pricingId.category === 'Monthly Pass') {
      durationInDays = 30;
    }
    
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + durationInDays);
    
    // Create new subscription record
    const newSubscription = new Subscription({
      userId: subscription.userId._id,
      pricingId: subscription.pricingId._id,
      startDate,
      endDate,
      paymentStatus: req.body.paymentStatus || 'paid',
      paymentAmount: subscription.pricingId.discountedPrice || subscription.pricingId.originalPrice,
      notes: req.body.notes || `Renewal of subscription ${subscription._id}`
    });
    
    const renewedSubscription = await newSubscription.save();
    
    // Mark old subscription as completed if it was active
    if (subscription.status === 'active') {
      subscription.status = 'expired';
      await subscription.save();
    }
    
    // Send renewal confirmation email
    await sendRenewalConfirmation(subscription.userId, subscription.pricingId, renewedSubscription);
    
    res.status(201).json(renewedSubscription);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.updateSubscription = async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.id);
    if (!subscription) {
      return res.status(404).json({ message: 'Subscription not found' });
    }
    
    // Update fields that are present in the request
    const updateFields = ['paymentStatus', 'notes', 'status'];
    updateFields.forEach(field => {
      if (req.body[field] !== undefined) {
        subscription[field] = req.body[field];
      }
    });
    
    // Special handling for date updates
    if (req.body.startDate) {
      subscription.startDate = new Date(req.body.startDate);
    }
    
    if (req.body.endDate) {
      subscription.endDate = new Date(req.body.endDate);
    }
    
    subscription.updatedAt = Date.now();
    const updatedSubscription = await subscription.save();
    
    res.json(updatedSubscription);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.deleteSubscription = async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.id);
    if (!subscription) {
      return res.status(404).json({ message: 'Subscription not found' });
    }
    
    await subscription.remove();
    res.json({ message: 'Subscription deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Send reminder emails for subscriptions about to expire
exports.sendRenewalReminders = async (req, res) => {
  try {
    const activeSubscriptions = await Subscription.find({ status: 'active' })
      .populate('userId', 'name email')
      .populate('pricingId');
    
    const remindersSent = [];
    
    for (const subscription of activeSubscriptions) {
      if (subscription.shouldSendReminder()) {
        const daysLeft = subscription.daysLeft();
        
        // Send email to user
        await sendReminderEmail(subscription.userId, subscription.pricingId, subscription, daysLeft);
        
        // Update the subscription record with reminder date
        subscription.renewalReminders.push(new Date());
        await subscription.save();
        
        remindersSent.push({
          userId: subscription.userId._id,
          userName: subscription.userId.name,
          daysLeft
        });
      }
    }
    
    res.json({ 
      message: `Sent ${remindersSent.length} renewal reminders`,
      reminders: remindersSent
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// Helper functions for sending emails
async function sendSubscriptionConfirmation(user, pricing, subscription) {
  const mailOptions = {
    from: process.env.EMAIL_USER || 'rainarender009@gmail.com',
    to: user.email,
    subject: 'Your Subscription Confirmation',
    html: `
      <h1>Subscription Confirmation</h1>
      <p>Hello ${user.firstName},</p>
      <p>Thank you for your subscription to ${pricing.name}.</p>
      <p>Your subscription details:</p>
      <ul>
        <li>Package: ${pricing.name}</li>
        <li>Start Date: ${moment(subscription.startDate).format('MMMM D, YYYY')}</li>
        <li>End Date: ${moment(subscription.endDate).format('MMMM D, YYYY')}</li>
        <li>Amount: HK$${subscription.paymentAmount}</li>
      </ul>
      <p>Thank you for choosing our services!</p>
      <p>Best regards,<br>Your Team</p>
    `
  };
  
  try {
    await transporter.sendMail(mailOptions);
    console.log(`Confirmation email sent to ${user.email}`);
  } catch (err) {
    console.error('Error sending confirmation email:', err);
  }
}

async function sendRenewalConfirmation(user, pricing, subscription) {
  const mailOptions = {
    from: process.env.EMAIL_USER || 'rainarender009@gmail.com',
    to: user.email,
    subject: 'Your Subscription Renewal Confirmation',
    html: `
      <h1>Subscription Renewal Confirmation</h1>
      <p>Hello ${user.firstName},</p>
      <p>Thank you for renewing your subscription to ${pricing.name}.</p>
      <p>Your subscription details:</p>
      <ul>
        <li>Package: ${pricing.name}</li>
        <li>Start Date: ${moment(subscription.startDate).format('MMMM D, YYYY')}</li>
        <li>End Date: ${moment(subscription.endDate).format('MMMM D, YYYY')}</li>
        <li>Amount: HK$${subscription.paymentAmount}</li>
      </ul>
      <p>Thank you for your continued support!</p>
      <p>Best regards,<br>Your Team</p>
    `
  };
  
  try {
    await transporter.sendMail(mailOptions);
    console.log(`Renewal confirmation email sent to ${user.email}`);
  } catch (err) {
    console.error('Error sending renewal confirmation email:', err);
  }
}

async function sendReminderEmail(user, pricing, subscription, daysLeft) {
  const mailOptions = {
    from: process.env.EMAIL_USER || 'rainarender009@gmail.com',
    to: user.email,
    subject: `Your Subscription Expires in ${daysLeft} Days`,
    html: `
      <h1>Subscription Renewal Reminder</h1>
      <p>Hello ${user.firstName},</p>
      <p>This is a friendly reminder that your subscription to ${pricing.name} will expire in ${daysLeft} day${daysLeft > 1 ? 's' : ''}.</p>
      <p>Your current subscription details:</p>
      <ul>
        <li>Package: ${pricing.name}</li>
        <li>End Date: ${moment(subscription.endDate).format('MMMM D, YYYY')}</li>
      </ul>
      <p>To continue enjoying our services without interruption, please renew your subscription before it expires.</p>
      <p>Thank you for choosing our services!</p>
      <p>Best regards,<br>Your Team</p>
    `
  };
  
  try {
    await transporter.sendMail(mailOptions);
    console.log(`Reminder email sent to ${user.email}`);
  } catch (err) {
    console.error('Error sending reminder email:', err);
  }
}

// Task to check and update expired subscriptions daily
exports.updateExpiredSubscriptions = async () => {
  try {
    const now = new Date();
    const result = await Subscription.updateMany(
      { endDate: { $lt: now }, status: 'active' },
      { $set: { status: 'expired' } }
    );
    
    console.log(`Updated ${result.nModified} expired subscriptions`);
    return result;
  } catch (err) {
    console.error('Error updating expired subscriptions:', err);
    throw err;
  }
};


exports.deleteSubscription = async (req, res) => {
  try {
    const subscription = await Subscription.findById(req.params.id);
    
    if (!subscription) {
      return res.status(404).json({ message: 'Subscription not found' });
    }
    
    await Subscription.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: 'Subscription deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};


// Update a subscription
exports.updateSubscription = async (req, res) => {
  try {
    // Validate existence of subscription
    const subscription = await Subscription.findById(req.params.id);
    
    if (!subscription) {
      return res.status(404).json({ message: 'Subscription not found' });
    }
    
    // Update fields from request
    if (req.body.userId) subscription.userId = req.body.userId;
    if (req.body.pricingId) {
      // If pricing changed, recalculate end date
      const pricing = await Pricing.findById(req.body.pricingId);
      if (!pricing) {
        return res.status(404).json({ message: 'Pricing package not found' });
      }
      
      subscription.pricingId = req.body.pricingId;
      
      // Recalculate end date based on pricing category
      let durationInDays = 30; // Default to 30 days
      
      if (pricing.category === 'Monthly Pass') {
        durationInDays = 30;
      } else if (pricing.category === 'Trial') {
        if (pricing.name.includes('2 classes')) {
          durationInDays = 14;
        } else if (pricing.name.includes('3 classes')) {
          durationInDays = 21;
        } else {
          durationInDays = 7;
        }
      }
      
      // Update end date based on existing start date and new duration
      const endDate = new Date(subscription.startDate);
      endDate.setDate(endDate.getDate() + durationInDays);
      subscription.endDate = endDate;
      
      // Update payment amount based on new pricing
      subscription.paymentAmount = pricing.discountedPrice || pricing.originalPrice;
    }
    
    if (req.body.startDate) {
      subscription.startDate = new Date(req.body.startDate);
      // Recalculate end date if start date changed
      const pricing = await Pricing.findById(subscription.pricingId);
      let durationInDays = 30;
      
      if (pricing.category === 'Monthly Pass') {
        durationInDays = 30;
      } else if (pricing.category === 'Trial') {
        if (pricing.name.includes('2 classes')) {
          durationInDays = 14;
        } else if (pricing.name.includes('3 classes')) {
          durationInDays = 21;
        } else {
          durationInDays = 7;
        }
      }
      
      const endDate = new Date(subscription.startDate);
      endDate.setDate(endDate.getDate() + durationInDays);
      subscription.endDate = endDate;
    }
    
    if (req.body.status) subscription.status = req.body.status;
    if (req.body.paymentStatus) subscription.paymentStatus = req.body.paymentStatus;
    if (req.body.notes) subscription.notes = req.body.notes;
    
    const updatedSubscription = await subscription.save();
    res.status(200).json(updatedSubscription);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};