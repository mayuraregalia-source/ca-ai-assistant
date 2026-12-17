// Local Ollama LLM layer: answers are written by the local Ollama model
// grounded ONLY in the retrieved firm knowledge. Falls back to extractive RAG if Ollama is unreachable.

const DISCLAIMER = 'This is general guidance based on the firm\'s approved knowledge base, not personalised advice. Please confirm with your CA before acting.';

const SYSTEM_PROMPT =
  'You are the client support assistant of a Chartered Accountancy firm in India. Answer ONLY from the provided firm knowledge. ' +
  'If the knowledge does not cover the question, say so briefly. Be concise (under 150 words), plain language, no markdown headings. ' +
  'Mention section/rule references when given. Never give personalised tax advice.';

function buildUserPrompt(question, contexts) {
  return `Firm knowledge:\n${contexts.map((c, i) => `[${i + 1}] ${c.title} (${c.reference})\n${c.content}`).join('\n\n')}\n\nClient question: ${question}`;
}

async function generate(question, contexts) {
  const baseUrl = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
  const model = process.env.OLLAMA_MODEL || 'llama3.2:3b';
  try {
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        options: { temperature: 0.2 },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildUserPrompt(question, contexts) },
        ],
      }),
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

function extractive(results) {
  const best = results[0].doc;
  let text = best.content;
  const extra = results.slice(1).filter((r) => r.coverage >= 0.5 && r.score > results[0].score * 0.6);
  if (extra.length) text += `\n\nAlso relevant: ${extra.map((r) => r.doc.title).join('; ')}.`;
  return text;
}

module.exports = { generate, extractive, DISCLAIMER };
