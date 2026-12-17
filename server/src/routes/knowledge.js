const router = require('express').Router();
const fs = require('fs');
const { auth, team } = require('../middleware/auth');
const upload = require('../middleware/upload');
const Knowledge = require('../models/Knowledge');
const { readText } = require('../services/extractor');

router.use(auth, team);

const firmScope = (req) => (req.user?.firm ? { $or: [{ firm: req.user.firm }, { firm: null }, { firm: { $exists: false } }] } : {});

router.get('/', async (req, res) => res.json(await Knowledge.find(firmScope(req)).sort('category title').lean()));

router.post('/', async (req, res) => {
  const { title, category, content, reference, tags } = req.body;
  if (!title || !content) return res.status(400).json({ message: 'Title and content are required.' });
  const doc = await Knowledge.create({
    title, category, content, reference,
    firm: req.user?.firm,
    tags: Array.isArray(tags) ? tags : String(tags || '').split(',').map((t) => t.trim()).filter(Boolean),
  });
  res.status(201).json(doc);
});

// Ingest a PDF or text SOP/circular into Knowledge Base chunks
router.post('/import', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Choose a PDF or text file to import.' });
  try {
    const raw = await readText(req.file.path, req.file.mimetype, req.file.originalname);
    const clean = raw.replace(/\r/g, '').trim();
    if (!clean) return res.status(400).json({ message: 'No readable text found in the uploaded file.' });

    const category = req.body.category || 'General';
    const reference = req.body.reference || req.file.originalname;
    const blocks = clean.split(/\n{2,}/).map((b) => b.trim()).filter((b) => b.length > 30);
    const chunks = blocks.length ? blocks.slice(0, 15) : [clean.slice(0, 1500)];

    const created = await Knowledge.insertMany(
      chunks.map((chunk, i) => {
        const firstLine = chunk.split('\n')[0].slice(0, 80).trim();
        return {
          title: chunks.length > 1 ? `${firstLine || req.file.originalname} (Part ${i + 1})` : (firstLine || req.file.originalname),
          category,
          reference,
          content: chunk.slice(0, 2000),
          tags: [category.toLowerCase(), 'imported'],
          firm: req.user?.firm,
        };
      })
    );
    res.status(201).json({ imported: created.length, entries: created });
  } finally {
    fs.unlink(req.file.path, () => {});
  }
});

router.delete('/:id', async (req, res) => {
  await Knowledge.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
