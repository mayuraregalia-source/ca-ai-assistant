// WhatsApp webhook (Twilio WhatsApp format). Point your Twilio sandbox / WhatsApp sender "When a message comes in"
// to POST https://<your-host>/api/whatsapp/webhook?key=<WHATSAPP_WEBHOOK_KEY>
// Clients are matched by the phone number saved on their profile.
const router = require('express').Router();
const express = require('express');
const User = require('../models/User');
const WhatsAppMessage = require('../models/WhatsAppMessage');
const { handle, toWhatsApp } = require('../services/assistant');

const digits = (s = '') => String(s).replace(/\D/g, '').slice(-10);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const twiml = (text) => `<?xml version="1.0" encoding="UTF-8"?><Response><Message>${esc(text)}</Message></Response>`;

router.post('/webhook', express.urlencoded({ extended: false }), async (req, res) => {
  res.type('text/xml');
  const secret = process.env.WHATSAPP_WEBHOOK_KEY;
  if (secret && req.query.key !== secret) return res.status(403).send(twiml('Not authorised.'));
  try {
    const from = digits(req.body.From);
    const body = (req.body.Body || '').trim();
    if (!from || !body) return res.send(twiml('Send your question as a text message.'));
    const clients = await User.find({ role: 'client', phone: { $ne: '' } });
    const user = clients.find((c) => digits(c.phone) === from);
    if (!user) return res.send(twiml('We could not find your number. Please ask your CA firm to add this WhatsApp number to your profile.'));
    await WhatsAppMessage.create({ client: user._id, phone: user.phone, direction: 'inbound', message: body, status: 'delivered' });
    const replyText = toWhatsApp(await handle(user, body, 'whatsapp'));
    await WhatsAppMessage.create({ client: user._id, phone: user.phone, direction: 'outbound', message: replyText, status: 'delivered' });
    res.send(twiml(replyText));
  } catch (e) {
    res.send(twiml('Sorry, something went wrong. Please try again in a moment.'));
  }
});

module.exports = router;
