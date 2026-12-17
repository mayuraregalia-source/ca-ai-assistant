const router = require('express').Router();
const { auth, team } = require('../middleware/auth');
const upload = require('../middleware/upload');
const DocRequest = require('../models/DocRequest');
const Document = require('../models/Document');
const Task = require('../models/Task');
const Notification = require('../models/Notification');
const { analyse } = require('../services/extractor');
const { postToBooks } = require('../services/books');

router.get('/mine', auth, async (req, res) => {
  res.json(await DocRequest.find({ client: req.user._id }).sort('status dueDate').lean());
});

// Client fulfils a request by uploading; the file is read, posted to books, and the CA task moves forward
router.post('/:id/upload', auth, upload.single('file'), async (req, res) => {
  const r = await DocRequest.findOne({ _id: req.params.id, client: req.user._id });
  if (!r) return res.status(404).json({ message: 'Request not found.' });
  if (!req.file) return res.status(400).json({ message: 'Choose a file to upload.' });
  try {
    const result = await analyse(req.file.path, req.file.mimetype, req.file.originalname);
    const doc = await Document.create({ client: req.user._id, originalName: req.file.originalname, storedName: req.file.filename, mimeType: req.file.mimetype, size: req.file.size, ...result });
    const entry = await postToBooks(doc);
    r.status = 'received'; r.document = doc._id; r.receivedAt = new Date();
    await r.save();
    if (r.task) {
      const t = await Task.findById(r.task);
      if (t) {
        if (t.checklist[0]) t.checklist[0].done = true;
        if (t.status === 'todo') t.status = 'in_progress';
        await t.save();
        if (t.assignee) await Notification.create({ user: t.assignee, kind: 'document', title: `${req.user.name} sent: ${r.title}`, body: `${doc.originalName} was read${entry ? ' and posted to the purchase register' : ''}.` });
      }
    }
    res.json({ request: r, document: doc, postedToBooks: !!entry });
  } catch (e) {
    res.status(500).json({ message: 'We could not read this file.', detail: e.message });
  }
});

router.get('/', auth, team, async (req, res) => {
  const f = req.query.status ? { status: req.query.status } : {};
  res.json(await DocRequest.find(f).sort('status dueDate').populate('client', 'name company').lean());
});

router.post('/', auth, team, async (req, res) => {
  const { client, title, description, dueDate } = req.body;
  if (!client || !title || !dueDate) return res.status(400).json({ message: 'Client, title and due date are required.' });
  const r = await DocRequest.create({ client, title, description, dueDate });
  await Notification.create({ user: client, kind: 'document', title: `New request: ${title}`, body: description || 'Your CA needs this document.' });
  res.status(201).json(r);
});

module.exports = router;
