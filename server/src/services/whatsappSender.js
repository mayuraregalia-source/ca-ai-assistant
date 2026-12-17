// Outbound WhatsApp dispatcher: uses Twilio REST API when credentials are configured,
// otherwise records as simulated so demos and offline environments work seamlessly.

async function sendWhatsAppMessage({ to, body }) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;

  if (!sid || !token || !from || !to) {
    return { status: 'simulated', provider: 'simulator' };
  }

  const digits = String(to).replace(/[^\d+]/g, '');
  const toWa = digits.startsWith('whatsapp:') ? digits : `whatsapp:${digits.startsWith('+') ? digits : `+91${digits.slice(-10)}`}`;
  const fromWa = from.startsWith('whatsapp:') ? from : `whatsapp:${from}`;

  const auth = Buffer.from(`${sid}:${token}`).toString('base64');
  const form = new URLSearchParams({ From: fromWa, To: toWa, Body: body });

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });

  if (!res.ok) {
    const err = await res.text().catch(() => '');
    throw new Error(`Twilio API error (${res.status}): ${err.slice(0, 140)}`);
  }

  const data = await res.json();
  return { status: 'delivered', provider: 'twilio', sid: data.sid };
}

module.exports = { sendWhatsAppMessage };
