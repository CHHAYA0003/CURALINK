const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { performResearch } = require('../services/researchService');
const Notification = require('../models/Notification');

// POST /api/research/search
router.post('/search', auth, async (req, res) => {
  try {
    const { disease, query, location, conversationHistory } = req.body;
    if (!disease || !query) {
      return res.status(400).json({ message: 'Disease and query are required' });
    }

    const result = await performResearch({ disease, query, location, conversationHistory });
    
    // Log Notification for Owner/Admin
    try {
      await Notification.create({
        userId: req.user._id,
        userName: req.user.name,
        action: 'New Research Search',
        details: `Searched for "${query}" in "${disease}"`
      });
    } catch (e) {
      console.error('Failed to save notification', e);
    }

    res.json(result);
  } catch (err) {
    console.error('Research error:', err.message);
    res.status(500).json({ message: err.message || 'Research failed' });
  }
});

// POST /api/research/chat
router.post('/chat', auth, async (req, res) => {
  try {
    const { query, conversationHistory } = req.body;
    if (!query) {
      return res.status(400).json({ message: 'Query is required' });
    }

    const { chatWithCura } = require('../services/researchService');
    const result = await chatWithCura({ query, conversationHistory });
    res.json(result);
  } catch (err) {
    console.error('Chat error:', err.message);
    res.status(500).json({ message: err.message || 'Chat failed' });
  }
});

module.exports = router;
