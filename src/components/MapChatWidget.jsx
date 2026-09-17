// MapChatWidget.jsx — Floating Collapsible Chat UI for Map Navigation
// Translates natural language requests / tool calls into interactive map operations

import React, { useState, useRef, useEffect, useCallback } from 'react';

// Quick suggestions chips
const SUGGESTIONS = [
  { label: '🏫 Hanya Sekolah', prompt: 'Hanya tampilkan layer sekolah' },
  { label: '🏭 Hanya SPPG', prompt: 'Hanya tampilkan layer SPPG' },
  { label: '🌿 Buruan SAE', prompt: 'Tampilkan Buruan SAE' },
  { label: '🔄 Reset Tampilan', prompt: 'Reset tampilan peta' },
];

export default function MapChatWidget({
  onToggleLayer,
  onSetOnlyLayer,
  onSearchLocation,
  onDisplayLocationInfo,
  onRefreshMap,
  isInfoPanelOpen,
  allEntities = [],
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: 'bot',
      text: 'Halo! Saya asisten navigasi NavHelper. Beritahu saya apa yang ingin Anda lihat di peta, misalnya mencari lokasi atau mengatur layer.',
      timestamp: new Date(),
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll to bottom of messages
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);


  // // Call backend
  // const response = await fetch('/api/map-assistant', {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/json' },
  //   body: JSON.stringify({ message: userText }),
  // });

  // const result = await response.json();

  // for (const toolCall of result.toolCalls) {
  //   const name = toolCall.function.name;
  //   const args = JSON.parse(toolCall.function.arguments);

  //   executeToolCall(name, args);
  // }

  /**
   * Controller that maps tool calls to map operations
   */
  const executeToolCall = useCallback((toolName, params = {}) => {
    switch (toolName) {
      case 'toggle_layer': {
        const { layer, state, only } = params;
        if (only && onSetOnlyLayer) {
          onSetOnlyLayer(layer);
          return `Menampilkan hanya layer ${layer} di peta.`;
        }
        if (onToggleLayer) {
          onToggleLayer(layer, state);
          return `Layer ${layer} telah diubah.`;
        }
        return `Gagal mengubah layer ${layer}.`;
      }

      case 'search_location': {
        const { name } = params;
        if (onSearchLocation) {
          const res = onSearchLocation(name);
          if (res?.found) {
            return `Menemukan "${res.item?.nama || name}" dan mengarahkan kamera peta ke sana.`;
          }
          return `Lokasi dengan nama "${name}" tidak ditemukan di peta.`;
        }
        return `Fitur pencarian belum terhubung.`;
      }

      case 'display_location_info': {
        const { name } = params;
        if (onDisplayLocationInfo) {
          const res = onDisplayLocationInfo(name);
          if (res?.success) {
            return `Membuka panel detail untuk "${res.item?.nama || name}".`;
          }
          return `Tidak dapat menemukan informasi untuk "${name}".`;
        }
        return `Fitur detail belum terhubung.`;
      }

      case 'refresh_map': {
        if (onRefreshMap) {
          onRefreshMap();
          return isInfoPanelOpen 
            ? 'Menutup panel detail info lokasi.' 
            : 'Mereset zoom dan sudut pandang peta ke tampilan awal.';
        }
        return `Fitur refresh belum terhubung.`;
      }

      default:
        return `Tool "${toolName}" tidak dikenali.`;
    }
  }, [onToggleLayer, onSetOnlyLayer, onSearchLocation, onDisplayLocationInfo, onRefreshMap, isInfoPanelOpen]);

  /**
   * Natural Language Intent Parser (fallback/mock controller before remote LLM is wired)
   */
  const processUserPrompt = useCallback(async (userText) => {
    const text = userText.toLowerCase().trim();
    setIsProcessing(true);

    // Simulate brief thinking delay
    await new Promise((r) => setTimeout(r, 400));

    let reply = '';
    let toolExecuted = null;

    // Pattern matching rules for tool invocation
    if (text.includes('reset') || text.includes('refresh') || text.includes('awal') || text.includes('tutup info') || text.includes('tutup panel')) {
      toolExecuted = { name: 'refresh_map', params: {} };
      reply = executeToolCall('refresh_map');
    } else if (text.includes('hanya') || text.includes('cuma')) {
      let layerKey = null;
      if (text.includes('sekolah')) layerKey = 'Sekolah';
      else if (text.includes('sppg')) layerKey = 'SPPG';
      else if (text.includes('buruan') || text.includes('sae')) layerKey = 'BuruanSae';
      else if (text.includes('pasar')) layerKey = 'Pasar';
      else if (text.includes('koperasi')) layerKey = 'Koperasi';
      else if (text.includes('pangan') || text.includes('fsva')) layerKey = 'FSVA';

      if (layerKey) {
        toolExecuted = { name: 'toggle_layer', params: { layer: layerKey, only: true } };
        reply = executeToolCall('toggle_layer', { layer: layerKey, only: true });
      } else {
        reply = 'Mohon sebutkan layer yang ingin ditampilkan (SPPG, Sekolah, Buruan SAE, Pasar, Koperasi, atau FSVA).';
      }
    } else if (text.startsWith('tampilkan') || text.startsWith('buka layer') || text.startsWith('nyalakan')) {
      let layerKey = null;
      if (text.includes('sekolah')) layerKey = 'Sekolah';
      else if (text.includes('sppg')) layerKey = 'SPPG';
      else if (text.includes('buruan') || text.includes('sae')) layerKey = 'BuruanSae';
      else if (text.includes('pasar')) layerKey = 'Pasar';
      else if (text.includes('koperasi')) layerKey = 'Koperasi';
      else if (text.includes('fsva') || text.includes('pangan')) layerKey = 'FSVA';

      if (layerKey) {
        toolExecuted = { name: 'toggle_layer', params: { layer: layerKey, state: true } };
        reply = executeToolCall('toggle_layer', { layer: layerKey, state: true });
      } else {
        reply = 'Layer tidak dikenali. Pilih: SPPG, Sekolah, Buruan SAE, Pasar, Koperasi, atau FSVA.';
      }
    } else if (text.includes('detail') || text.includes('informasi') || text.includes('info')) {
      // Extract target name
      const cleanName = userText.replace(/detail|informasi|info|tentang|mengenai/gi, '').trim();
      if (cleanName.length > 1) {
        toolExecuted = { name: 'display_location_info', params: { name: cleanName } };
        reply = executeToolCall('display_location_info', { name: cleanName });
      } else {
        reply = 'Sebutkan nama lokasi yang ingin Anda lihat informasinya.';
      }
    } else if (text.includes('cari') || text.includes('zoom') || text.includes('ke ') || text.includes('lokasi')) {
      const cleanName = userText.replace(/cari|zoom|tunjukkan|pergi ke|ke lokasi|ke/gi, '').trim();
      if (cleanName.length > 1) {
        toolExecuted = { name: 'search_location', params: { name: cleanName } };
        reply = executeToolCall('search_location', { name: cleanName });
      } else {
        reply = 'Ketikkan nama lokasi yang ingin Anda cari di peta.';
      }
    } else {
      // Default fallback: attempt location search
      const res = onSearchLocation ? onSearchLocation(userText) : null;
      if (res?.found) {
        toolExecuted = { name: 'search_location', params: { name: userText } };
        reply = `Menemukan "${res.item?.nama}" dan mengarahkan kamera peta ke titik tersebut.`;
      } else {
        reply = 'Saya dapat membantu Anda navigasi peta. Coba katakan "Hanya sekolah", "Cari SMPN 1", atau "Reset peta".';
      }
    }

    setMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        sender: 'bot',
        text: reply,
        toolCall: toolExecuted,
        timestamp: new Date(),
      },
    ]);
    setIsProcessing(false);
  }, [executeToolCall, onSearchLocation]);

  const handleSendMessage = (textToSend) => {
    const text = (textToSend || inputValue).trim();
    if (!text || isProcessing) return;

    // Add user message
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
      {/* Collapsed State: Floating Action Button placed right above Buruan SAE badge */}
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
          {/* Pulsing AI sparkle icon */}
          <div className="relative flex items-center justify-center w-6 h-6 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white shadow-md">
            <svg className="w-3.5 h-3.5 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <span className="text-xs font-bold tracking-wide pr-1">Tanya Peta</span>
        </button>
      )}

      {/* Expanded State: Floating Chat Window */}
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

            {/* Minimize / Collapse Button */}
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

          {/* Messages Container */}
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

                  {/* Tool call indicator badge */}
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

            <div ref={messagesEndRef} />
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

          {/* Input Form */}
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
