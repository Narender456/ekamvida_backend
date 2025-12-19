// File: scripts/scheduleTasks.js
const cron = require('node-cron');
const subscriptionController = require('../controllers/subscriptionController');

// Schedule daily task to update expired subscriptions (runs at midnight)
exports.scheduleSubscriptionTasks = () => {
  cron.schedule('0 0 * * *', async () => {
    console.log('Running daily subscription status update task');
    await subscriptionController.updateExpiredSubscriptions();
  });

  // Schedule task to send renewal reminders (runs at 9am)
  cron.schedule('0 9 * * *', async () => {
    console.log('Running daily renewal reminder task');
    try {
      const result = await subscriptionController.sendRenewalReminders();
      console.log(`Sent ${result.reminders?.length || 0} renewal reminders`);
    } catch (err) {
      console.error('Error in renewal reminder task:', err);
    }
  });

  console.log('Subscription scheduled tasks initialized');
};
