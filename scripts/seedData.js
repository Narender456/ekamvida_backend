// File: scripts/seedData.js
require('dotenv').config();
const mongoose = require('mongoose');
const pricingController = require('../controllers/pricingController');

mongoose.connect(process.env.MONGO_URI || 'mongodb+srv://narender009:7TcFLJYZTkHGd2WI@cluster0.bx49u.mongodb.net/ekamvida', {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(async () => {
  console.log('MongoDB connected for seeding');
  
  try {
    await pricingController.seedPricingData();
    console.log('All seed operations completed');
  } catch (error) {
    console.error('Seed error:', error);
  } finally {
    mongoose.disconnect();
    console.log('MongoDB disconnected after seeding');
  }
})
.catch(err => {
  console.error('MongoDB connection error during seeding:', err);
});