const router = require('express').Router();
const { auth, adminOnly } = require('../middleware/auth');
const upload = require('../middleware/upload');
const Document = require('../models/Document');
const Query = require('../models/Query');
const { analyse } = require('../services/extractor');
const { postToBooks } = require('../services/books');

// Scenario 2: upload an invoice, AI extracts the fields
router.post('/', auth, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Choose a PDF, image or text file to upload.' });
  try {
    const result = await analyse(req.file.path, req.file.mimetype, req.file.originalname);
    const doc = await Document.create({
      client: req.user._id,
      originalName: req.file.originalname,
      storedName: req.file.filename,
      mimeType: req.file.mimetype,
      size: req.file.size,
      ...result,
    });
    const entry = await postToBooks(doc);
    res.status(201).json({ ...doc.toObject(), postedToBooks: !!entry });
  } catch (e) {
    res.status(500).json({ message: 'We could not read this file.', detail: e.message });
  }
});

router.get('/mine', auth, async (req, res) => {
  res.json(await Document.find({ client: req.user._id }).sort('-createdAt').select('-rawText').lean());
});

// Send a document with warnings to the CA team
router.post('/:id/escalate', auth, async (req, res) => {
  const doc = await Document.findOne({ _id: req.params.id, client: req.user._id });
  if (!doc) return res.status(404).json({ message: 'Document not found.' });
  const q = await Query.create({
    client: req.user._id, document: doc._id, category: 'GST', status: 'escalated', priority: 'normal',
    question: `Please review my uploaded document "${doc.originalName}". ${doc.warnings.join(' ')}`.trim(),
    answer: 'Sent to our CA team for review.', escalationReason: 'Document needs CA review', confidence: 0,
  });
  doc.escalated = true;
  await doc.save();
  res.json({ ok: true, queryId: q._id });
});

router.get('/', auth, adminOnly, async (req, res) => {
  res.json(await Document.find().sort('-createdAt').limit(100).populate('client', 'name company').select('-rawText').lean());
});

module.exports = router;
