const express = require('express');
const router = express.Router();
const Subscriber = require('../models/Subscriber'); // Adjust the path based on your project structure

// Route to add a new subscriber
router.post('/subscribe', async (req, res) => {
    try {
        const { email, agreedToTerms } = req.body;

        if (!email || !agreedToTerms) {
            return res.status(400).json({ message: 'Email and agreement to terms are required.' });
        }

        const newSubscriber = new Subscriber({
            email,
            agreedToTerms,
        });

        const savedSubscriber = await newSubscriber.save();
        res.status(201).json({ message: 'Subscribed successfully!', subscriber: savedSubscriber });
    } catch (error) {
        if (error.code === 11000) {
            res.status(409).json({ message: 'Email is already subscribed.' });
        } else {
            res.status(500).json({ message: 'Internal server error.', error: error.message });
        }
    }
});

// Route to get all subscribers
router.get('/subscribers', async (req, res) => {
    try {
        const subscribers = await Subscriber.find();
        res.status(200).json(subscribers);
    } catch (error) {
        res.status(500).json({ message: 'Internal server error.', error: error.message });
    }
});

// Route to delete a subscriber by email
router.delete('/unsubscribe', async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ message: 'Email is required.' });
        }

        const deletedSubscriber = await Subscriber.findOneAndDelete({ email });

        if (!deletedSubscriber) {
            return res.status(404).json({ message: 'Subscriber not found.' });
        }

        res.status(200).json({ message: 'Unsubscribed successfully!', subscriber: deletedSubscriber });
    } catch (error) {
        res.status(500).json({ message: 'Internal server error.', error: error.message });
    }
});

// Route to get a single subscriber by email
router.get('/subscriber/:email', async (req, res) => {
    try {
        const { email } = req.params;

        const subscriber = await Subscriber.findOne({ email });

        if (!subscriber) {
            return res.status(404).json({ message: 'Subscriber not found.' });
        }

        res.status(200).json(subscriber);
    } catch (error) {
        res.status(500).json({ message: 'Internal server error.', error: error.message });
    }
});

module.exports = router;
