// File: routes/pricing.js
const express = require('express');
const router = express.Router();
const Pricing = require('../models/Pricing');

// Get all pricing packages
router.get('/', async (req, res) => {
  try {
    const pricing = await Pricing.find().sort({ category: 1, sortOrder: 1 });
    
    // Group by category for easier frontend consumption
    const groupedPricing = pricing.reduce((acc, item) => {
      if (!acc[item.category]) {
        acc[item.category] = [];
      }
      acc[item.category].push(item);
      return acc;
    }, {});
    
    res.json(groupedPricing);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get pricing by category
router.get('/category/:categoryName', async (req, res) => {
  try {
    const pricing = await Pricing.find({ 
      category: req.params.categoryName,
      isActive: true 
    }).sort({ sortOrder: 1 });
    
    res.json(pricing);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get single pricing item
router.get('/:id', async (req, res) => {
  try {
    const pricing = await Pricing.findById(req.params.id);
    if (!pricing) {
      return res.status(404).json({ message: 'Pricing package not found' });
    }
    res.json(pricing);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Create new pricing package
router.post('/', async (req, res) => {
  const pricing = new Pricing({
    category: req.body.category,
    name: req.body.name,
    originalPrice: req.body.originalPrice,
    discountedPrice: req.body.discountedPrice,
    note: req.body.note,
    priceUnit: req.body.priceUnit || 'HK$',
    priceNote: req.body.priceNote,
    sortOrder: req.body.sortOrder
  });

  try {
    const newPricing = await pricing.save();
    res.status(201).json(newPricing);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Update pricing package
router.patch('/:id', async (req, res) => {
  try {
    const pricing = await Pricing.findById(req.params.id);
    if (!pricing) {
      return res.status(404).json({ message: 'Pricing package not found' });
    }
    
    Object.keys(req.body).forEach(key => {
      if (pricing[key] !== undefined) {
        pricing[key] = req.body[key];
      }
    });
    
    pricing.updatedAt = Date.now();
    
    const updatedPricing = await pricing.save();
    res.json(updatedPricing);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete pricing package
router.delete('/:id', async (req, res) => {
  try {
    const pricing = await Pricing.findById(req.params.id);
    if (!pricing) {
      return res.status(404).json({ message: 'Pricing package not found' });
    }
    
    await pricing.remove();
    res.json({ message: 'Pricing package deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;