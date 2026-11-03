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
      description: 'Show or hide map layers (Exclusive/Non-Exclusive)',
      parameters: {
        type: 'object',
        properties: {
          layers: {
            type: "array",
            items: {
              type: "string",
              enum: ["SPPG", "Sekolah", "BuruanSae", "Pasar", "Koperasi", "FSVA"]
            }
          },
          state: { type: 'boolean', description: 'Whether the layer should be visible' },
          exclude: { type: 'boolean', description: 'Whether to apply opposite state to other layers'}
        },
        required: ['layers', 'state'],
        additionalProperties: false,
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_display_location',
      description: 'Jumps to a named location then open detail panel',
      parameters: {
        type: 'object',
        properties: { 
          name: { type: 'string', description: 'Location name to find' },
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
      name: 'refresh_map',
      description: 'Reset the map view to its default state',
      parameters: { type: 'object', properties: {}, additionalProperties: false },
    },
  },
];

// Prompt ke LLM
const systemPrompt = `
  You are an AI assistant for the Bandung MBG map. Call the appropriate tool(s) for map control requests using valid JSON parameters via native function calling.
  Rules:
  * Handle map controls only. Politely decline off-topic requests and suggest valid map actions.
  *	Always respond in Indonesian. Keep text responses brief.
  *	Ask for clarification if a required location or layer name is missing.
  *	Enable required layers before searching. Search one specific location at a time (no bulk or area searches).
  *	Never invent locations.
  *	Only support SPPG–Sekolah relationships. Decline unsupported pairs (e.g., SPPG–Buruan SAE, SPPG–Pasar, SPPG–Koperasi).
  *	Execute multiple independent actions in a single multi-tool response.

  Entities: SPPG, Sekolah (shows SPPG-Sekolah link), Buruan SAE, Pasar, Koperasi (Koperasi Kelurahan Merah Putih/KKMP), FSVA (food vulnerability map)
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
  const toolResult = req.body?.toolResult;
  const hasToolResult = toolResult && typeof toolResult === 'object' && !Array.isArray(toolResult);

  if ((!message && !hasToolResult) || (message && message.length > 2000)) {
    return res.status(400).json({ error: 'Pesan wajib diisi dan maksimal 2000 karakter.' });
  }
  if (hasToolResult && (
    typeof toolResult.toolCallId !== 'string' ||
    typeof toolResult.name !== 'string' ||
    typeof toolResult.content !== 'string'
  )) {
    return res.status(400).json({ error: 'Hasil tool tidak valid.' });
  }
  if (!process.env.GROQ_API_KEY) {
    return res.status(503).json({ error: 'Layanan AI belum dikonfigurasi.' });
  }

  const session = getSession(req.get('X-Chat-Session-Id'));
  if (message) {
    session.messages.push({ role: 'user', content: message });
  }
  if (hasToolResult) {
    session.messages.push({
      role: 'tool',
      tool_call_id: toolResult.toolCallId,
      name: toolResult.name,
      content: toolResult.content,
    });
  }
  const conversation = [
    systemMessage,
    ...session.messages.slice(1).slice(-(MAX_MESSAGES - 1)),
  ];

  try {
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    const completion = await groq.chat.completions.create({
      model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
      messages: conversation,
      tools,
      tool_choice: 'auto',
      parallel_tool_calls: false,
      temperature: 0,
    });
    const assistantMessage = completion.choices[0]?.message || { role: 'assistant', content: '' };
    console.log({
      choices: completion.choices.length,
      toolCalls: assistantMessage.tool_calls?.map(
        call => call.function.name
      ),
      toolCall_lengkap: assistantMessage.tool_calls,
    });
    session.messages.push(assistantMessage);
    session.messages.splice(1, Math.max(0, session.messages.length - MAX_MESSAGES - 1));
    session.updatedAt = Date.now();

    return res.json({
      sessionId: session.id,
      message: assistantMessage.content || 'Saya akan menjalankan operasi peta tersebut.',
      toolCalls: assistantMessage.tool_calls || [],
    });
  } catch (error) {
    if (hasToolResult) session.messages.pop();
    if (message) session.messages.pop();
    console.error('Groq request failed:', error.message);
    console.error('Groq request failed:', {
      name: error.name,
      message: error.message,
      status: error.status,
      code: error.code,
      cause: error.cause?.message || error.cause,
      requestId: error.requestID,
      error: error.error,
    });
    return res.status(502).json({ error: 'Layanan AI gagal memproses permintaan.' });
  }
});

module.exports = router;
