// Netlify Function: ai-goal.js
// Soporta Anthropic (de pago) y Google Gemini (gratis).
// Configura en Netlify → Environment variables:
//   GEMINI_API_KEY   ← opción gratuita (recomendada para empezar)
//   ANTHROPIC_API_KEY ← opción de pago si quieres más capacidad
exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: 'Method Not Allowed' };

  let body;
  try { body = JSON.parse(event.body); } catch {
    return { statusCode: 400, body: JSON.stringify({ error: 'JSON inválido' }) };
  }
  const { prompt } = body;
  if (!prompt) return { statusCode: 400, body: JSON.stringify({ error: 'Falta el prompt' }) };

  // --- Gemini (gratis, sin tarjeta) ---
  if (process.env.GEMINI_API_KEY) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
        }
      );
      if (!res.ok) throw new Error('Gemini error ' + res.status);
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) };
    } catch (err) {
      return { statusCode: 500, body: JSON.stringify({ error: 'Gemini: ' + err.message }) };
    }
  }

  // --- Anthropic (de pago) ---
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': process.env.ANTHROPIC_API_KEY,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 1000, messages: [{ role: 'user', content: prompt }] })
      });
      if (!res.ok) throw new Error('Anthropic error ' + res.status);
      const data = await res.json();
      const text = data.content.map(b => b.text || '').join('');
      return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) };
    } catch (err) {
      return { statusCode: 500, body: JSON.stringify({ error: 'Anthropic: ' + err.message }) };
    }
  }

  return { statusCode: 500, body: JSON.stringify({ error: 'No hay API key configurada. Añade GEMINI_API_KEY en Netlify → Environment variables.' }) };
};
