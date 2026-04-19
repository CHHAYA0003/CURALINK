const express = require('express');
const router = express.Router();
const multer = require('multer');
const auth = require('../middleware/auth');
const { analyzeReport } = require('../services/researchService');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['application/pdf', 'text/plain', 'image/jpeg', 'image/png'];
    cb(null, allowed.includes(file.mimetype) || true);
  }
});

async function extractText(file) {
  if (!file) return '';
  const mime = file.mimetype || '';

  if (mime.includes('text')) {
    return file.buffer.toString('utf-8');
  }

  if (mime.includes('pdf')) {
    // Suppress util._extend deprecation from pdf-parse
    const originalWarn = console.warn;
    console.warn = (...args) => {
      if (typeof args[0] === 'string' && args[0].includes('util._extend')) return;
      originalWarn(...args);
    };
    try {
      const pdfParse = require('pdf-parse');
      const data = await pdfParse(file.buffer);
      console.warn = originalWarn;
      return data.text || '';
    } catch (e) {
      console.warn = originalWarn;
      throw new Error('Could not parse PDF: ' + e.message);
    }
  }

  return '';
}

// POST /api/report/analyze
router.post('/analyze', auth, upload.single('report'), async (req, res) => {
  try {
    let reportText = '';

    if (req.file) {
      reportText = await extractText(req.file);
    } else if (req.body.text) {
      reportText = req.body.text;
    } else {
      return res.status(400).json({ message: 'No report provided. Upload a PDF or paste text.' });
    }

    if (!reportText.trim()) {
      return res.status(400).json({ message: 'Could not extract text from report. Try pasting text directly.' });
    }

    const disease = req.body.disease || '';
    const result = await analyzeReport(reportText, disease);
    res.json(result);
  } catch (err) {
    console.error('Report analysis error:', err.message);
    res.status(500).json({ message: err.message || 'Report analysis failed' });
  }
});

module.exports = router;