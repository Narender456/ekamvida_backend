// File: controllers/pricingController.js
const Pricing = require('../models/Pricing');

// Seed initial pricing data based on your React component
exports.seedPricingData = async () => {
  try {
    // Check if data already exists
    const count = await Pricing.countDocuments();
    if (count > 0) {
      console.log('Pricing data already exists, skipping seed');
      return;
    }

    const pricingData = [
      // Trial Packages
      {
        category: 'Trial',
        name: 'Trial package - 2 classes',
        originalPrice: 240,
        discountedPrice: 216,
        sortOrder: 1
      },
      {
        category: 'Trial',
        name: 'Trial package - 3 classes',
        originalPrice: 360,
        discountedPrice: 324,
        sortOrder: 2
      },
      {
        category: 'Trial',
        name: 'Single drop-in',
        originalPrice: 120,
        sortOrder: 3
      },
      
      // Monthly Pass
      {
        category: 'Monthly Pass',
        name: '5-class pass',
        originalPrice: 500,
        note: '1-month validity',
        sortOrder: 1
      },
      {
        category: 'Monthly Pass',
        name: 'Unlimited',
        originalPrice: 850,
        note: '1-month validity',
        sortOrder: 2
      },
      
      // Specialty Classes
      {
        category: 'Specialty Classes',
        name: 'Yoga wheel',
        originalPrice: 150,
        priceNote: 'per session',
        sortOrder: 1
      },
      {
        category: 'Specialty Classes',
        name: 'Kids yoga',
        originalPrice: 150,
        priceNote: 'per session',
        sortOrder: 2
      },
      
      // Private Classes
      {
        category: 'Private Classes',
        name: 'Private 1-on-1',
        originalPrice: 600,
        priceNote: 'per session',
        note: 'Contact our team to arrange',
        sortOrder: 1
      },
      {
        category: 'Private Classes',
        name: 'Private | Couple',
        originalPrice: 800,
        priceNote: 'per session',
        note: 'Contact our team to arrange',
        sortOrder: 2
      },
      {
        category: 'Private Classes',
        name: 'Private | Group (3-4)',
        originalPrice: 1000,
        priceNote: 'per session',
        note: 'Contact our team to arrange',
        sortOrder: 3
      },
      {
        category: 'Private Classes',
        name: 'Private | Group (5-6)',
        originalPrice: 1250,
        priceNote: 'per session',
        note: 'Contact our team to arrange',
        sortOrder: 4
      },
      {
        category: 'Private Classes',
        name: 'Corporate wellness package',
        originalPrice: 0,
        note: 'Contact our team to arrange',
        sortOrder: 5
      }
    ];

    await Pricing.insertMany(pricingData);
    console.log('Pricing data seeded successfully');
  } catch (err) {
    console.error('Error seeding pricing data:', err);
  }
};

// Get pricing data formatted for frontend
exports.getFormattedPricing = async () => {
  try {
    const pricing = await Pricing.find({ isActive: true }).sort({ category: 1, sortOrder: 1 });
    
    return pricing.reduce((acc, item) => {
      if (!acc[item.category]) {
        acc[item.category] = [];
      }
      
      const formattedItem = {
        id: item._id,
        name: item.name,
        originalPrice: `${item.priceUnit}${item.originalPrice}`,
        displayPrice: item.discountedPrice 
          ? `<span class="original-price">${item.priceUnit}${item.originalPrice}</span> <span class="discounted-price">${item.priceUnit}${item.discountedPrice}</span>`
          : `${item.priceUnit}${item.originalPrice}`,
        note: item.note,
        priceNote: item.priceNote
      };
      
      acc[item.category].push(formattedItem);
      return acc;
    }, {});
  } catch (err) {
    console.error('Error getting formatted pricing:', err);
    throw err;
  }
};