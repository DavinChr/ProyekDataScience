// MapChatWidget.jsx — Floating Collapsible Chat UI untuk membantu navigasi map pada landing page
// Mengirimkan request dalam natural language ke LLM untuk diubah ke tool call
// Lalu mengubah tool call menjadi operasi peta

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { sendMapAssistantMessage } from '../api/map.api';

// Quick suggestions chips
const SUGGESTIONS = [
  { label: '🏫 Hanya Sekolah', prompt: 'Hanya tampilkan layer sekolah' },
  { label: '🏭 Hanya SPPG', prompt: 'Hanya tampilkan layer SPPG' },
  { label: '🌿 Buruan SAE', prompt: 'Tampilkan Buruan SAE' },
  { label: '🔄 Reset Tampilan', prompt: 'Reset tampilan peta' },
];

const LOCAL_LAYER_NAMES = [
  ['buruan sae', 'BuruanSae'],
  ['sekolah', 'Sekolah'],
  ['sppg', 'SPPG'],
  ['pasar', 'Pasar'],
  ['koperasi', 'Koperasi'],
  ['fsva', 'FSVA'],
];

// Mensimulasikan tool call dari LLM
function parseLocalMapCommand(prompt) {
  const text = prompt.toLowerCase().trim();
  const layer = LOCAL_LAYER_NAMES.find(([name]) => text.includes(name))?.[1];

  if (/\b(reset|kembalikan|atur ulang)\b/.test(text)) {
    return { name: 'refresh_map', params: {}, message: 'Mereset tampilan peta.' };
  }

  const searchMatch = text.match(/(?:cari|temukan|zoom ke|arahkan ke)\s+(.+)/);
  if (searchMatch) {
    const searchText = searchMatch[1].trim();
    const entityEntry = LOCAL_LAYER_NAMES.find(([name]) => searchText.startsWith(name));
    const entity = entityEntry?.[1];
    const name = entity ? searchText.slice(entityEntry[0].length).trim() : searchText;
    return { name: 'search_location', params: { name, entity }, message: `Mencari lokasi "${name}".` };
  }

  if (layer) {
    const state = !/\b(matikan|sembunyikan|nonaktifkan)\b/.test(text);
    const exclude = /\b(hanya|saja|kecuali)\b/.test(text);
    return {
      name: 'toggle_layer',
      params: { layer, state, exclude },
      message: exclude ? `Mengatur layer ${layer} dan layer lainnya.` : `Layer ${layer} telah diubah.`,
    };
  }

  const detailMatch = text.match(/(?:detail|informasi|info)(?: lokasi)?\s+(.+)/);
  if (detailMatch) {
    const name = detailMatch[1].trim();
    return { name: 'display_location_info', params: { name }, message: `Mencari informasi untuk "${name}".` };
  }

  return null;
}

function getAssistantResponse(result) {
  const response = result?.response ?? result?.message;
  if (typeof response !== 'string' || !response.trim()) return '';

  try {
    const parsed = JSON.parse(response);
    return typeof parsed.response === 'string' ? parsed.response : response;
  } catch {
    return response;
  }
}

export default function MapChatWidget({
  onToggleLayer,
  onSetLayerVisibility,
  onSearchDisplayLocation,
  onSelectSearchLocation,
  onRefreshMap,
  allEntities = [],
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { // Pesan default
      id: 1,
      sender: 'bot',
      text: 'Halo! Saya asisten navigasi NavHelper. Beritahu saya apa yang ingin Anda lihat di peta, misalnya mencari lokasi atau mengatur layer.',
      timestamp: new Date(),
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const chatListRef = useRef(null);
  const inputRef = useRef(null);
  const sessionIdRef = useRef(globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`);

  // Auto-scroll ke akhir chat
  useEffect(() => {
    if (isOpen && chatListRef.current) {
      chatListRef.current.scrollTo({ 
        top: chatListRef.current.scrollHeight,
        behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Delay untuk memastikan elemen input sudah di-mount sebelum kursor user lompat (focus) ke textbox
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);

  
  // Controller yang memetakan tool calls menjadi operasi peta
  const executeToolCall = useCallback((toolName, params = {}) => {
    switch (toolName) {
      case 'toggle_layer': {
        const { layers, state, exclude } = params;
        const layerKeys = Array.isArray(layers) ? layers : [layers].filter(Boolean);
        if (onSetLayerVisibility) {
          onSetLayerVisibility(layerKeys, state, exclude);
          return exclude
            ? `Mengatur layer ${layerKeys.join(', ')} dan layer lainnya.`
            : `Layer ${layerKeys.join(', ')} telah ${state ? 'ditampilkan' : 'disembunyikan'}.`;
        }
        if (onToggleLayer) {
          layerKeys.forEach(layerKey => onToggleLayer(layerKey));
          return `Layer ${layerKeys.join(', ')} telah diubah.`;
        }
        return `Gagal mengubah layer ${layerKeys.join(', ')}.`;
      }

      case 'search_display_location': {
        const { name, entity } = params;
        if (onSearchDisplayLocation) {
          const res = onSearchDisplayLocation(name, entity);
          const bestCandidate = res?.candidates?.[0];
          // Jika menemukan kandidat yang tingkat kemiripannya di sama atau atas 0.90, rekomendasi tidak akan ditampilkan. Peta langsung diarahkan ke lokasi yang sesuai
          if (bestCandidate?.similarity >= 0.90 && onSelectSearchLocation) {
            onSelectSearchLocation(bestCandidate);
            return {
              text: `Saya menemukan "${bestCandidate.label}" dan langsung mengarahkan kamera peta ke sana.`,
              candidates: [],
            };
          }
          if (res?.candidates?.length) {
            return {
              text: `Saya menemukan beberapa lokasi yang cocok dengan "${name}". Pilih salah satu untuk mengarahkan kamera peta.`,
              candidates: res.candidates,
            };
          }
          return `Tidak dapat menemukan informasi untuk "${name}".`;
        }
        return `Fitur detail belum terhubung.`;
      }

      case 'refresh_map': {
        if (onRefreshMap) {
          onRefreshMap();
          return 'Mereset peta ke tampilan awal.';
        }
        return `Fitur refresh belum terhubung.`;
      }

      default:
        return `Tool "${toolName}" tidak dikenali.`;
    }
  }, [onToggleLayer, onSetLayerVisibility, onSearchDisplayLocation, onRefreshMap]);

  // Mengirimkan pesan user dan menerima output tool call dari LLM dan mengirim hasil eksekusi kembali ke LLM.
  const processUserPrompt = useCallback(async (userText) => {
    setIsProcessing(true);
    try {
      let result = await sendMapAssistantMessage(userText, sessionIdRef.current);
      let lastToolResult = null;
      let firstToolCall = null;

      while (result.toolCalls?.length) {
        const toolCall = result.toolCalls[0];
        firstToolCall ||= toolCall;

        let params;
        let executionResult;
        try {
          params = JSON.parse(toolCall.function.arguments || '{}');
          executionResult = executeToolCall(toolCall.function.name, params);
        } catch (error) {
          console.error('Invalid map tool call:', error);
          executionResult = `Tool ${toolCall.function.name} gagal dijalankan.`;
        }

        lastToolResult = executionResult;
        const toolContent = typeof executionResult === 'string'
          ? executionResult
          : JSON.stringify(executionResult);

        result = await sendMapAssistantMessage(null, sessionIdRef.current, {
          toolCallId: toolCall.id,
          name: toolCall.function.name,
          content: toolContent,
        });
      }

      const assistantResponse = getAssistantResponse(result);
      const displayText = typeof lastToolResult === 'object'
        ? lastToolResult.text
        : lastToolResult;
      setMessages((prev) => [...prev, { // Tampilkan jawaban pada chat
        id: Date.now(),
        sender: 'bot',
        text: assistantResponse || displayText || 'Permintaan peta diproses.',
        candidates: lastToolResult?.candidates || [],
        toolCall: firstToolCall ? {
          name: firstToolCall.function.name,
          params: JSON.parse(firstToolCall.function.arguments || '{}'),
        } : null,
        timestamp: new Date(),
      }]);
    } catch (error) { // Fallback ke local parser 
      const localCommand = parseLocalMapCommand(userText);
      if (localCommand) {
        const toolResult = executeToolCall(localCommand.name, localCommand.params);
        setMessages((prev) => [...prev, {
          id: Date.now(),
          sender: 'bot',
          text: `${localCommand.message} (Mode lokal)`,
          candidates: toolResult?.candidates || [],
          toolCall: { name: localCommand.name, params: localCommand.params },
          timestamp: new Date(),
        }]);
        return;
      }

      // Pesan ketika LLM & localparser sama sekali tidak ada 
      setMessages((prev) => [...prev, {
        id: Date.now(), sender: 'bot',
        text: error.message || 'Asisten peta sedang tidak tersedia.', timestamp: new Date(),
      }]);
    } finally {
      setIsProcessing(false);
    }
  }, [executeToolCall]);

  const handleCandidateSelect = (candidate) => {
    onSelectSearchLocation?.(candidate);
    setMessages((prev) => [...prev, {
      id: Date.now(),
      sender: 'bot',
      text: `Mengarahkan kamera ke "${candidate.label}".`,
      timestamp: new Date(),
    }]);
  };

  const handleSendMessage = (textToSend) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isProcessing) return;

    // Tambah pesan user lalu proses
    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        sender: 'user',
        text,
        timestamp: new Date(),
      },
    ]);
    setInputValue('');

    processUserPrompt(text);
  };

  return (
    <>
      {/* Collapsed State: Floating Action Button yang diletakkan di atas Buruan SAE badge */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="absolute bottom-[5.5rem] right-4 z-20 group flex items-center gap-2 px-3.5 py-2.5 rounded-full transition-all duration-200 shadow-xl cursor-pointer"
          style={{
            background: 'var(--bg-glass)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: '1px solid var(--border-subtle)',
            borderTop: '1px solid rgba(255, 255, 255, 0.25)',
            color: 'var(--text-primary)',
          }}
          title="Buka Asisten Navigasi AI"
        >
          {/* Chat Icon */}
          <div className="relative flex items-center justify-center w-6 h-6 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white shadow-md">
            <svg className="w-3.5 h-3.5 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <span className="text-xs font-bold tracking-wide pr-1">Tanya Peta</span>
        </button>
      )}

      {/* Expanded State: Jendela Floating Chat */}
      {isOpen && (
        <div
          className="absolute bottom-[5.5rem] right-4 z-30 flex flex-col rounded-3xl overflow-hidden shadow-2xl transition-all duration-300"
          style={{
            width: 'min(340px, calc(100vw - 32px))',
            height: '460px',
            background: 'var(--bg-glass)',
            backdropFilter: 'blur(24px) saturate(180%)',
            WebkitBackdropFilter: 'blur(24px) saturate(180%)',
            border: '1px solid var(--border-subtle)',
            borderTop: '1px solid rgba(255, 255, 255, 0.28)',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.25), 0 4px 12px rgba(0, 0, 0, 0.1)',
          }}
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3.5 border-b select-none flex-shrink-0"
            style={{
              background: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center shadow-md">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs font-bold leading-none" style={{ color: 'var(--text-primary)' }}>
                    NavHelper AI
                  </h3>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                </div>
                <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Asisten Peta Interaktif
                </p>
              </div>
            </div>

            {/* Tombol Minimize / Collapse */}
            <button
              onClick={() => setIsOpen(false)}
              className="w-7 h-7 rounded-full flex items-center justify-center transition-colors"
              style={{
                background: 'rgba(0, 0, 0, 0.08)',
                color: 'var(--text-secondary)',
              }}
              title="Ciutkan (Collapse)"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>

          {/* Message Container */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-sm ${
                    msg.sender === 'user'
                      ? 'bg-blue-600 text-white rounded-br-xs font-medium'
                      : 'rounded-bl-xs'
                  }`}
                  style={
                    msg.sender === 'bot'
                      ? {
                          background: 'var(--bg-elevated)',
                          color: 'var(--text-primary)',
                          border: '1px solid var(--border-subtle)',
                        }
                      : {}
                  }
                >
                  {msg.text}

                  {msg.candidates?.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {msg.candidates.map((candidate) => (
                        <button
                          key={`${candidate.type}:${candidate.item?.id || candidate.label}`}
                          onClick={() => handleCandidateSelect(candidate)}
                          className="w-full rounded-lg px-2.5 py-2 text-left transition-colors"
                          style={{ background: 'var(--bg-glass)', border: '1px solid var(--border-subtle)' }}
                        >
                          <span className="block text-[9px] font-black uppercase tracking-wider text-blue-500">
                            {candidate.type}
                          </span>
                          <span className="block truncate text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                            {candidate.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Badge indikator tool call */}
                  {msg.toolCall && (
                    <div className="mt-2 pt-1.5 border-t border-black/10 dark:border-white/10 flex items-center gap-1.5 text-[9px] font-bold text-blue-500 dark:text-blue-400">
                      <span>⚙️ Tool:</span>
                      <code className="px-1 py-0.5 rounded bg-black/5 dark:bg-white/10 font-mono">
                        {msg.toolCall.name}()
                      </code>
                    </div>
                  )}
                </div>
                <span className="text-[9px] px-1 mt-1" style={{ color: 'var(--text-muted)' }}>
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}

            {isProcessing && (
              <div className="flex items-center gap-2 text-xs py-1 px-2" style={{ color: 'var(--text-muted)' }}>
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-ping" />
                <span className="text-[11px] font-medium">Memproses perintah...</span>
              </div>
            )}

            <div 
              ref={chatListRef}
              className="flex-1 overflow-y-auto p-3.5 space-y-3"
            />
          </div>

          {/* Quick Suggestions Chips */}
          <div className="px-3 py-1.5 flex gap-1.5 overflow-x-auto no-scrollbar flex-shrink-0 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            {SUGGESTIONS.map((s, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(s.prompt)}
                disabled={isProcessing}
                className="text-[10px] font-semibold whitespace-nowrap px-2.5 py-1 rounded-full transition-all"
                style={{
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
                onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'rgba(59, 130, 246, 0.4)')}
                onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'var(--border-subtle)')}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Form input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="p-3 border-t flex items-center gap-2 flex-shrink-0"
            style={{
              background: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ketik perintah navigasi..."
              disabled={isProcessing}
              className="flex-1 text-xs px-3.5 py-2.5 rounded-xl outline-none transition-all shadow-inner"
              style={{
                background: 'var(--bg-glass)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            <button
              type="submit"
              disabled={!inputValue.trim() || isProcessing}
              className="w-9 h-9 rounded-xl flex items-center justify-center transition-all disabled:opacity-40 disabled:cursor-not-allowed bg-blue-600 hover:bg-blue-500 text-white shadow-md flex-shrink-0"
            >
              <svg className="w-4 h-4 translate-x-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </button>
          </form>
        </div>
      )}
    </>
  );
}
