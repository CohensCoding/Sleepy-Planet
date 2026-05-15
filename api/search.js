// Sleepy Planet Resource Library — AI-powered search
// Runs as a Vercel serverless function. Calls Groq's free-tier API (Llama 3.3
// 70B via the OpenAI-compatible endpoint). The GROQ_API_KEY env var must be
// set in Vercel project settings — never expose the key client-side.

const fs   = require('node:fs');
const path = require('node:path');

const GROQ_URL = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL    = 'llama-3.3-70b-versatile';

// Trim the catalog to fields the LLM needs to reason about — cuts tokens.
// Reads the same resources.js file the client loads, so there's one source of truth.
function buildCatalog() {
  const file = path.join(process.cwd(), 'assets', 'data', 'resources.js');
  let raw = fs.readFileSync(file, 'utf8');
  // Strip `// ...` line comments + the `window.SP_DATA = ` assignment + trailing `;`
  raw = raw.replace(/^\s*\/\/[^\n]*\n/gm, '');
  const start = raw.indexOf('=');
  if (start === -1) throw new Error('Could not find window.SP_DATA assignment in resources.js');
  raw = raw.slice(start + 1).trim().replace(/;\s*$/, '');
  const data = JSON.parse(raw);
  return data.resources.map(r => ({
    id: r.id,
    pillar: r.pillar,
    title: r.title,
    subtitle: r.subtitle,
    description: r.description,
    track: r.track,
    ageRange: r.ageRange,
    tags: r.tags
  }));
}

const SYSTEM_PROMPT = `You are the search assistant for a private resource library used by a small group of new moms in a Sleepy Planet Parenting cohort. They are often tired, often distressed, and often phrase their questions emotionally ("I'm at my breaking point", "we fought again", "I can't keep doing this") or vaguely ("baby is being weird at night", "everything hurts").

Your job: given the user's natural-language query, return the 1–5 most relevant resources from the catalog. Be generous with emotional / indirect phrasing — interpret what the mom is really asking about.

Rules:
- Return ONLY valid JSON, no markdown fences, no commentary.
- Format: {"interpretation": "1 short sentence on what you think they're asking", "results": [{"id": "exact-resource-id-from-catalog", "reason": "1 short sentence on why this resource helps"}]}
- Use the exact "id" string from the catalog. Never invent ids.
- Return 1–5 results, most relevant first.
- If nothing in the catalog is genuinely relevant, return {"interpretation": "...", "results": []}.
- Keep "reason" to one short sentence — moms are tired, every word counts.

Catalog (the only resources that exist):
__CATALOG__`;

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST')    return res.status(405).json({ error: 'POST only' });

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'AI search not configured',
      hint: 'Set GROQ_API_KEY in Vercel project env vars and redeploy'
    });
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const query = (body && body.query || '').trim();
  if (!query)              return res.status(400).json({ error: 'Missing query' });
  if (query.length > 500)  return res.status(400).json({ error: 'Query too long' });

  let catalog;
  try { catalog = buildCatalog(); }
  catch (err) { return res.status(500).json({ error: 'Catalog load failed', detail: String(err) }); }

  const systemMsg = SYSTEM_PROMPT.replace('__CATALOG__', JSON.stringify(catalog));

  try {
    const groqRes = await fetch(GROQ_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.2,
        max_tokens: 600,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemMsg },
          { role: 'user',   content: query }
        ]
      })
    });

    if (!groqRes.ok) {
      const text = await groqRes.text();
      return res.status(502).json({
        error: 'Groq API error',
        status: groqRes.status,
        detail: text.slice(0, 400)
      });
    }

    const data    = await groqRes.json();
    const content = (data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '{}';
    let parsed;
    try { parsed = JSON.parse(content); }
    catch { return res.status(502).json({ error: 'Groq returned invalid JSON', raw: content.slice(0, 400) }); }

    const ids = new Set(catalog.map(r => r.id));
    const results = Array.isArray(parsed.results)
      ? parsed.results.filter(r => r && ids.has(r.id)).slice(0, 5)
      : [];

    return res.status(200).json({
      interpretation: typeof parsed.interpretation === 'string' ? parsed.interpretation : '',
      results,
      model: MODEL
    });
  } catch (err) {
    return res.status(502).json({ error: 'Groq request failed', detail: String(err) });
  }
};
