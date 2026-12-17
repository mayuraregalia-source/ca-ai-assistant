// Lightweight retrieval (BM25-style) over the firm's knowledge base stored in MongoDB.
// No external vector DB needed; swap `search` for embeddings later without touching the routes.

const STOP = new Set(('a an the is are was were be been being of to in on for and or if then than that this these those it its i we you your our my me do does did can could should would will shall may might must how what when where which who whom why with without from by as at about into over under any all some more most other such no not only own same so too very just also there here have has had get got').split(' '));

const stem = (w) =>
  w.replace(/(ing|ed|es|s)$/i, (m, _s, off) => (w.length - m.length >= 3 ? '' : m));

function tokenize(text = '') {
  return (text.toLowerCase().match(/[a-z0-9]+/g) || [])
    .filter((w) => !STOP.has(w) && w.length > 1)
    .map(stem);
}

function search(query, docs, k = 3) {
  const qTerms = [...new Set(tokenize(query))];
  if (!qTerms.length || !docs.length) return [];

  const prepared = docs.map((d) => {
    const body = tokenize(`${d.content}`);
    const head = tokenize(`${d.title} ${(d.tags || []).join(' ')} ${d.reference || ''}`);
    const tf = {};
    body.forEach((t) => (tf[t] = (tf[t] || 0) + 1));
    head.forEach((t) => (tf[t] = (tf[t] || 0) + 3)); // title/tags/reference weigh more
    return { d, tf, len: body.length + head.length * 3 };
  });

  const N = prepared.length;
  const avgLen = prepared.reduce((s, p) => s + p.len, 0) / N || 1;
  const df = {};
  qTerms.forEach((t) => (df[t] = prepared.filter((p) => p.tf[t]).length));
  const idf = (t) => Math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5)) + (df[t] === 0 ? 1.5 : 0);
  const totalIdf = qTerms.reduce((s, t) => s + idf(t), 0);

  const k1 = 1.4;
  const b = 0.7;
  const scored = prepared.map((p) => {
    let score = 0;
    let matched = 0;
    qTerms.forEach((t) => {
      const f = p.tf[t] || 0;
      if (!f) return;
      matched += idf(t);
      score += idf(t) * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * p.len) / avgLen)));
    });
    return { doc: p.d, score, coverage: totalIdf ? matched / totalIdf : 0 };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

module.exports = { search, tokenize };
