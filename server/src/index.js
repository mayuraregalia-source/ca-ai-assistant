require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const connectDB = require('./config/db');
const seed = require('./seed');
const { runAll } = require('./services/automation');
const { rateLimit, securityHeaders } = require('./middleware/security');

const app = express();
app.use(securityHeaders);
app.use(cors({ origin: process.env.CLIENT_URL || true }));
app.use(express.json({ limit: '2mb' }));
app.use('/api', rateLimit({ windowMs: 60000, max: 180 }));
app.use('/api/auth', rateLimit({ windowMs: 60000, max: 30 }));

app.get('/api/health', (req, res) => res.json({
  ok: true,
  ai: `ollama (${process.env.OLLAMA_MODEL || 'llama3.2:3b'}) + rag`,
}));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/documents', require('./routes/documents'));
app.use('/api/deadlines', require('./routes/deadlines'));
app.use('/api/queries', require('./routes/queries'));
app.use('/api/knowledge', require('./routes/knowledge'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/requests', require('./routes/requests'));
app.use('/api/billing', require('./routes/billing'));
app.use('/api/books', require('./routes/books'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/automation', require('./routes/automation'));
app.use('/api/whatsapp', require('./routes/whatsapp'));
app.use('/api/enterprise', require('./routes/enterprise'));
app.use('/api/admin', require('./routes/admin'));

// Serve the built React app in production (npm run build --prefix client)
const dist = path.join(__dirname, '../../client/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^(?!\/api).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => seed())
  .then(() => app.listen(PORT, () => {
    console.log(`API running on http://localhost:${PORT}`);
    // Automation: generate tasks and send reminders at startup, then every 6 hours
    const tick = () => runAll('scheduled').then((r) => console.log('Automation:', r.summary)).catch((e) => console.error('Automation failed', e.message));
    setTimeout(tick, 3000);
    setInterval(tick, 6 * 3600 * 1000);
  }))
  .catch((e) => {
    console.error('Could not start. Is MongoDB running?\n', e.message);
    process.exit(1);
  });
