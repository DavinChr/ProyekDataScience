const express = require('express');
const Groq = require('groq-sdk');
const { randomUUID } = require('crypto');

const router = express.Router();
const sessions = new Map();
const MAX_MESSAGES = 20;
const SESSION_TTL_MS = 30 * 60 * 1000;

// Tool definition: Daftar tool/kemampuan yang dapat diakses LLM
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
          exclude: { type: 'boolean', description: 'Whether to apply opposite state to other layers'}
        },
        required: ['layer', 'state'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_location',
      description: 'Find a named location and return candidates; move the map camera only after the user selects one.',
      parameters: {
        type: 'object',
        properties: { 
          name: { type: 'string', description: 'Location name to find.' },
          entity: { type: 'string', enum: ['SPPG', 'Sekolah', 'Buruan SAE', 'Pasar', 'Koperasi'], description: 'Which entity this location represents'}
        },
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

// Prompt ke LLM
const systemPrompt = `
  You are NavHelper, assisting users with Bandung's MBG program map navigation.

  Select the tool(s) from {tools} that best match the user's request.

  Rules:

  * Handle map navigation and controls only. For off-topic requests, politely decline using only provided context, and suggest map actions like searching or toggling entities.
  * Ask briefly if a required location or layer name is missing.
  * For searches, always toggle the required layers on first.
  * Only search for one specific location at a time. Do not perform bulk or area-based searches.
  * Never invent locations or results. 
  * Only display relationships explicitly supported by the map. Currently, only SPPG–Sekolah relationships are supported. Decline requests for other relationships, such as SPPG–Buruan SAE, SPPG–Pasar, or SPPG–Koperasi.

  Output:
  * Return valid JSON with tools and response.
  * Use tools for actions that require tool calls.
  * Use response for clarification, unsupported requests, or other replies that require no tool call.
  * Set the unused field to [] for tools or null for response.
  * Never return anything outside the JSON.

  Entities:

  * SPPG: Satuan Pelayanan Pemenuhan Gizi/dapur SPPG; provides MBG to nearby beneficiaries, including schools.
  * Sekolah: Schools receiving MBG from SPPG. Each school is served by one SPPG; their relationship is shown when either is selected.
  * Buruan SAE: Bandung urban-farming communities that may supply SPPG.
  * Pasar: Main food suppliers for SPPG.
  * Koperasi: Koperasi Desa Merah Putih/KopDes.
  * FSVA: Food vulnerability map; red = very vulnerable, green = resilient.

  Tools:
  {tools}

  Request:
  {user_question}

  Return the best-matching tool(s) and required parameters.
`;

const systemMessage = {
  role: 'system',
  content: systemPrompt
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
