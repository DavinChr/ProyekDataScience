const express = require('express');
const Groq = require('groq-sdk');
const { randomUUID } = require('crypto');

const router = express.Router();
const sessions = new Map();
const MAX_MESSAGES = 20;
const SESSION_TTL_MS = 30 * 60 * 1000;

const tools = [
  {
    type: 'function',
    function: {
      name: 'toggle_layer',
      description: 'Show, hide, or exclusively show a map marker layer.',
      parameters: {
        type: 'object',
        properties: {
          layer: { type: 'string', enum: ['SPPG', 'Sekolah', 'BuruanSae', 'Pasar', 'Koperasi', 'FSVA'] },
          state: { type: 'boolean', description: 'Whether the layer should be visible.' },
          only: { type: 'boolean', description: 'Whether to hide every other layer.' },
        },
        required: ['layer'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_location',
      description: 'Find a named location and move the map camera to it.',
      parameters: {
        type: 'object',
        properties: { name: { type: 'string', description: 'Location name to find.' } },
        required: ['name'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'display_location_info',
      description: 'Open the detail panel for a named location.',
      parameters: {
        type: 'object',
        properties: { name: { type: 'string', description: 'Location name whose details should be shown.' } },
        required: ['name'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'refresh_map',
      description: 'Reset the map camera and view to its default state.',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
];

const systemMessage = {
  role: 'system',
  content: 'You are NavHelper, a concise Indonesian map navigation assistant. Use a map tool whenever the user asks to change layers, find a location, show location details, or reset the map. Ask a short clarification when a required name or layer is missing. Never invent location results.',
};

function getSession(sessionId) {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.updatedAt > SESSION_TTL_MS) sessions.delete(id);
  }

  const id = typeof sessionId === 'string' && sessionId.length <= 100 ? sessionId : randomUUID();
  const existing = sessions.get(id);
  if (existing) {
    existing.updatedAt = now;
    return { id, messages: existing.messages };
  }

  const messages = [systemMessage];
  sessions.set(id, { messages, updatedAt: now });
  return { id, messages };
}

router.post('/map-assistant', async (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message || message.length > 2000) {
    return res.status(400).json({ error: 'Pesan wajib diisi dan maksimal 2000 karakter.' });
  }
  if (!process.env.GROQ_API_KEY) {
    return res.status(503).json({ error: 'Layanan AI belum dikonfigurasi.' });
  }

  const session = getSession(req.get('X-Chat-Session-Id'));
  session.messages.push({ role: 'user', content: message });
  const conversation = session.messages.slice(-MAX_MESSAGES);

  try {
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    const completion = await groq.chat.completions.create({
      model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
      messages: conversation,
      tools,
      tool_choice: 'auto',
      temperature: 0,
    });
    const assistantMessage = completion.choices[0]?.message || { role: 'assistant', content: '' };
    session.messages.push(assistantMessage);
    session.messages.splice(1, Math.max(0, session.messages.length - MAX_MESSAGES - 1));
    session.updatedAt = Date.now();

    return res.json({
      sessionId: session.id,
      message: assistantMessage.content || 'Saya akan menjalankan operasi peta tersebut.',
      toolCalls: assistantMessage.tool_calls || [],
    });
  } catch (error) {
    session.messages.pop();
    console.error('Groq request failed:', error.message);
    return res.status(502).json({ error: 'Layanan AI gagal memproses permintaan.' });
  }
});

module.exports = router;
