// The assistant pipeline shared by the website chat and the WhatsApp webhook.
const Knowledge = require('../models/Knowledge');
const Query = require('../models/Query');
const Task = require('../models/Task');
const { search } = require('./rag');
const { shouldEscalate, classify } = require('./escalation');
const { upcoming, filterByQuestion, WANTS_DEADLINES, DISCLAIMER: DL_NOTE } = require('./deadlines');
const { generate, extractive, DISCLAIMER } = require('./llm');
const { pickStaff } = require('./automation');

const LANG_NOTE = {
  hi: 'नोट: यह जानकारी आपकी सीए फर्म के अनुमोदित ज्ञान आधार से है। किसी भी अंतिम कर निर्णय के लिए अपने सीए से पुष्टि करें।',
  kn: 'ಸೂಚನೆ: ಈ ಮಾಹಿತಿಯು ನಿಮ್ಮ ಸಿಎ ಸಂಸ್ಥೆಯ ಅನುಮೋದಿತ ಜ್ಞಾನ ಕೋಶದಿಂದ ಪಡೆಯಲಾಗಿದೆ. ಅಂತಿಮ ತೆರಿಗೆ ನಿರ್ಧಾರಗಳಿಗೆ ನಿಮ್ಮ ಸಿಎ ಅವರನ್ನು ಸಂಪರ್ಕಿಸಿ.',
  ta: 'குறிப்பு: இந்த தகவல் உங்கள் CA நிறுவனத்தின் அங்கீகரிக்கப்பட்ட அறிவுத் தளத்திலிருந்து பெறப்பட்டது. இறுதி வரி முடிவுகளுக்கு உங்கள் CA-வை அணுகவும்.',
};

async function handle(user, message, channel = 'web', language = 'en') {
  const t0 = Date.now();
  const base = { client: user._id, question: message, category: classify(message), channel };

  if (WANTS_DEADLINES.test(message)) {
    const list = filterByQuestion(upcoming(new Date(), 75), message).slice(0, 8);
    const answer = list.length ? `Here are your upcoming compliance dates. ${DL_NOTE}` : 'No matching deadlines in the next 75 days.';
    const q = await Query.create({ ...base, answer, status: 'answered', confidence: 1, responseTimeMs: Date.now() - t0 });
    return { type: 'deadlines', answer, deadlines: list, queryId: q._id, confidence: 1 };
  }

  const kbFilter = user?.firm ? { $or: [{ firm: user.firm }, { firm: null }, { firm: { $exists: false } }] } : {};
  const kb = await Knowledge.find(kbFilter).lean();
  const results = search(message, kb, 3);
  const confidence = results[0] ? Number(results[0].coverage.toFixed(2)) : 0;
  const esc = shouldEscalate(message, confidence);

  if (esc.escalate) {
    const answer = 'This needs a CA professional, so I have passed it to our team with your details. You will get a reply here, usually within one working day.';
    const q = await Query.create({ ...base, answer, status: 'escalated', priority: esc.priority, escalationReason: esc.reason, confidence, responseTimeMs: Date.now() - t0 });
    await Task.create({
      title: `Reply to client query: ${message.slice(0, 60)}`, client: user._id, assignee: await pickStaff(), query: q._id, source: 'query',
      category: base.category, form: 'Client query', dueDate: new Date(Date.now() + 86400000), priority: esc.priority,
      checklist: [{ label: 'Review the question' }, { label: 'Reply to client' }],
    });
    return { type: 'escalation', answer, reason: esc.reason, priority: esc.priority, queryId: q._id, confidence };
  }

  const references = results.slice(0, 2).map((r) => ({ title: r.doc.title, reference: r.doc.reference }));
  const langPrompt = language && language !== 'en' ? ` (Reply in ${language === 'hi' ? 'Hindi' : language === 'kn' ? 'Kannada' : 'Tamil'})` : '';
  const answer = (await generate(message + langPrompt, results.map((r) => r.doc))) || extractive(results);
  const q = await Query.create({ ...base, answer, status: 'answered', confidence, references, responseTimeMs: Date.now() - t0 });
  return { type: 'answer', answer, references, confidence, disclaimer: LANG_NOTE[language] || DISCLAIMER, queryId: q._id };
}

// Plain-text version for WhatsApp
function toWhatsApp(r) {
  const lines = [r.answer];
  if (r.type === 'deadlines') r.deadlines.forEach((d) => lines.push(`- ${d.dueDate}: ${d.title} (${d.daysLeft} days)`));
  if (r.type === 'escalation') lines.push(`Reason: ${r.reason}`);
  if (r.references?.length) lines.push('', ...r.references.map((x) => `Ref: ${x.reference}`));
  if (r.disclaimer) lines.push('', r.disclaimer);
  return lines.join('\n').slice(0, 1500);
}

module.exports = { handle, toWhatsApp };
