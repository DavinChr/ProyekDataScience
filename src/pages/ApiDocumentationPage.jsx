import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch, API_BASE } from '../api/apiClient';
import { useAuth } from '../context/AuthContext';
import { usePageSEO } from '../hooks/usePageSEO';

function resolveSchema(schema, schemas, depth = 0) {
  if (!schema || depth > 5) return schema;
  if (schema.$ref) {
    const name = schema.$ref.replace('#/components/schemas/', '');
    return resolveSchema(schemas?.[name], schemas, depth + 1);
  }
  if (schema.type === 'array' && schema.items) {
    return { ...schema, items: resolveSchema(schema.items, schemas, depth + 1) };
  }
  if (schema.properties) {
    const resolvedProps = {};
    for (const [k, v] of Object.entries(schema.properties)) {
      resolvedProps[k] = resolveSchema(v, schemas, depth + 1);
    }
    return { ...schema, properties: resolvedProps };
  }
  return schema;
}

function buildExampleFromSchema(schema, schemas, depth = 0) {
  const resolved = resolveSchema(schema, schemas, depth);
  if (!resolved || depth > 5) return null;
  if ('example' in resolved) return resolved.example;
  if (resolved.type === 'array') {
    const item = buildExampleFromSchema(resolved.items, schemas, depth + 1);
    return item !== null ? [item] : [];
  }
  if (resolved.type === 'object' || resolved.properties) {
    const obj = {};
    for (const [key, prop] of Object.entries(resolved.properties || {})) {
      obj[key] = buildExampleFromSchema(prop, schemas, depth + 1);
    }
    return obj;
  }
  if (resolved.type === 'integer' || resolved.type === 'number') return 0;
  if (resolved.type === 'boolean') return true;
  return 'string';
}

const METHOD_STYLES = {
  get: 'bg-blue-600 text-white',
  post: 'bg-emerald-600 text-white',
  put: 'bg-amber-600 text-white',
  patch: 'bg-violet-600 text-white',
  delete: 'bg-rose-600 text-white',
};

const STATUS_BADGE = (status) => {
  if (status >= 200 && status < 300) return 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30';
  if (status === 401 || status === 403) return 'bg-rose-500/15 text-rose-500 border-rose-500/30';
  if (status === 429) return 'bg-amber-500/15 text-amber-500 border-amber-500/30';
  return 'bg-slate-500/15 text-slate-400 border-slate-500/30';
};

export default function ApiDocumentationPage() {
  const { user } = useAuth();
  usePageSEO({
    title: 'Dokumentasi API (OpenAPI)',
    description: 'Dokumentasi OpenAPI 3.0.3 External Integration API MBG Kota Bandung — Akses Terbatas Admin & Super Admin.',
  });

  const [spec, setSpec] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('ALL');
  const [expandedKeys, setExpandedKeys] = useState({});
  const [apiKey, setApiKey] = useState('');
  const [showApiKey, setShowApiKey] = useState(false);
  const [paramValues, setParamValues] = useState({});
  const [execState, setExecState] = useState({});
  const [copiedId, setCopiedId] = useState(null);
  const [showSchemas, setShowSchemas] = useState(false);

  const loadSpec = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch('/v1/integration/openapi.json');
      setSpec(data);
    } catch (err) {
      setError(err.message || 'Gagal memuat spesifikasi OpenAPI.');
      setSpec(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadSpec(); }, [loadSpec]);

  const endpoints = useMemo(() => {
    if (!spec?.paths) return [];
    const list = [];
    for (const [path, methods] of Object.entries(spec.paths)) {
      for (const [method, op] of Object.entries(methods)) {
        list.push({
          id: `${method.toUpperCase()} ${path}`,
          method: method.toLowerCase(),
          path,
          tags: op.tags || ['General'],
          summary: op.summary || '',
          description: op.description || '',
          parameters: op.parameters || [],
          responses: op.responses || {},
        });
      }
    }
    return list;
  }, [spec]);

  const allTags = useMemo(() => {
    const set = new Set();
    endpoints.forEach((ep) => ep.tags.forEach((t) => set.add(t)));
    return ['ALL', ...Array.from(set)];
  }, [endpoints]);

  const filteredEndpoints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return endpoints.filter((ep) => {
      const matchTag = selectedTag === 'ALL' || ep.tags.includes(selectedTag);
      const matchQuery = !q || ep.path.toLowerCase().includes(q) || ep.summary.toLowerCase().includes(q)
        || ep.description.toLowerCase().includes(q) || ep.tags.some((t) => t.toLowerCase().includes(q));
      return matchTag && matchQuery;
    });
  }, [endpoints, selectedTag, searchQuery]);

  const toggleEndpoint = (id) => setExpandedKeys((prev) => ({ ...prev, [id]: !prev[id] }));

  const setParam = (epId, paramName, value) => {
    setParamValues((prev) => ({ ...prev, [epId]: { ...(prev[epId] || {}), [paramName]: value } }));
  };

  const buildRequestUrl = (ep) => {
    const base = `${API_BASE}/v1/integration${ep.path}`;
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(paramValues[ep.id] || {})) {
      if (v !== '' && v !== undefined && v !== null) qs.set(k, v);
    }
    const queryStr = qs.toString();
    return queryStr ? `${base}?${queryStr}` : base;
  };

  const buildCurlCommand = (ep) => {
    const relUrl = buildRequestUrl(ep);
    const fullUrl = relUrl.startsWith('http') ? relUrl : `${window.location.origin}${relUrl}`;
    const keyPlaceholder = apiKey.trim() || '<MASUKKAN_API_KEY_ANDA>';
    return `curl -X ${ep.method.toUpperCase()} "${fullUrl}" \\\n  -H "X-API-Key: ${keyPlaceholder}"`;
  };

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExecute = async (ep) => {
    const url = buildRequestUrl(ep);
    setExecState((prev) => ({ ...prev, [ep.id]: { loading: true } }));
    const started = performance.now();
    try {
      const headers = { 'bypass-tunnel-reminder': 'true', 'ngrok-skip-browser-warning': 'true' };
      if (apiKey.trim()) headers['X-API-Key'] = apiKey.trim();
      const res = await fetch(url, { method: ep.method.toUpperCase(), headers });
      const durationMs = Math.round(performance.now() - started);
      const rawText = await res.text();
      let parsed = rawText;
      try { parsed = JSON.parse(rawText); } catch { /* raw text */ }
      setExecState((prev) => ({ ...prev, [ep.id]: { loading: false, status: res.status, durationMs, body: parsed } }));
    } catch (err) {
      setExecState((prev) => ({ ...prev, [ep.id]: { loading: false, status: 0, durationMs: 0, error: err.message || 'Gagal menghubungi server' } }));
    }
  };

  const handleDownloadSpec = () => {
    if (!spec) return;
    const blob = new Blob([JSON.stringify(spec, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mbg-bandung-openapi-${spec.info?.version || '1.0.0'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen py-6 px-4 sm:px-6 lg:px-8" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Bar Navigasi & Status RBAC */}
        <div className="glass-card rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4" style={{ border: '1px solid var(--border-subtle)' }}>
          <div className="flex items-start sm:items-center gap-3">
            <Link
              to="/admin"
              className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors hover:opacity-85 shrink-0"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <span>←</span>
              <span>Dashboard</span>
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                  Dokumentasi OpenAPI Integrasi
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                  RBAC: {user?.role || 'Admin'}
                </span>
              </div>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                Akses internal khusus Admin &amp; Super Admin — spesifikasi OpenAPI 3.0.3 &amp; sandbox uji endpoint
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadSpec}
              disabled={loading}
              className="px-3.5 py-2 rounded-xl text-xs font-bold transition-colors"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              {loading ? 'Memuat...' : 'Muat Ulang'}
            </button>
            {spec && (
              <button
                type="button"
                onClick={handleDownloadSpec}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm transition-transform hover:scale-[1.02]"
                style={{ background: 'var(--accent-blue)' }}
              >
                Unduh openapi.json
              </button>
            )}
          </div>
        </div>

        {loading && (
          <div className="glass-card rounded-2xl p-12 text-center" style={{ border: '1px solid var(--border-subtle)' }}>
            <div className="inline-block w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Memuat spesifikasi OpenAPI terproteksi...
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="glass-card rounded-2xl p-6 border border-rose-500/30 bg-rose-500/10 text-rose-500 space-y-2">
            <h2 className="text-sm font-bold">Gagal Mengakses Dokumentasi API</h2>
            <p className="text-xs">{error}</p>
          </div>
        )}

        {!loading && !error && spec && (
          <>
            <div className="glass-card rounded-2xl p-6 space-y-4" style={{ border: '1px solid var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{spec.info?.title}</h2>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-blue-500/10 text-blue-500">v{spec.info?.version}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-500/10" style={{ color: 'var(--text-secondary)' }}>
                    OpenAPI {spec.openapi}
                  </span>
                </div>
                {spec.servers?.[0]?.url && (
                  <code className="px-3 py-1 rounded-lg text-xs font-mono" style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                    Base URL: {spec.servers[0].url}
                  </code>
                )}
              </div>

              {spec.info?.description && (
                <div className="text-xs leading-relaxed whitespace-pre-line p-4 rounded-xl" style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                  {spec.info.description}
                </div>
              )}

              <div className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center gap-3" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="shrink-0">
                  <span className="text-xs font-bold block" style={{ color: 'var(--text-primary)' }}>Authorize Sandbox (X-API-Key)</span>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>Opsional untuk uji langsung endpoint di bawah</span>
                </div>
                <div className="flex-1 flex items-center gap-2">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="mbg_xxxxxxxxxxxxxxxxxxxxxxxx..."
                    autoComplete="off"
                    className="flex-1 px-3 py-2 rounded-xl text-xs font-mono outline-none border"
                    style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey((v) => !v)}
                    className="px-3 py-2 rounded-xl text-xs font-semibold"
                    style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}
                  >
                    {showApiKey ? 'Sembunyikan' : 'Tampilkan'}
                  </button>
                  {apiKey && (
                    <button type="button" onClick={() => setApiKey('')} className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10">
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setSelectedTag(tag)}
                    className="px-3 py-1.5 rounded-full text-xs font-bold transition-colors"
                    style={{
                      background: selectedTag === tag ? 'var(--accent-blue)' : 'var(--bg-surface)',
                      color: selectedTag === tag ? '#fff' : 'var(--text-secondary)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {tag === 'ALL' ? `Semua (${endpoints.length})` : tag}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari endpoint (/sppg, sekolah, ...)"
                className="w-full sm:w-64 px-3.5 py-2 rounded-xl text-xs outline-none border"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>
            <div className="space-y-3">
              {filteredEndpoints.map((ep) => {
                const isOpen = !!expandedKeys[ep.id];
                const exec = execState[ep.id];
                const curlCmd = buildCurlCommand(ep);

                return (
                  <div key={ep.id} className="glass-card rounded-2xl overflow-hidden" style={{ border: '1px solid var(--border-subtle)' }}>
                    <button
                      type="button"
                      onClick={() => toggleEndpoint(ep.id)}
                      className="w-full p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left transition-colors hover:bg-slate-500/5"
                    >
                      <div className="flex flex-wrap items-center gap-3">
                        <span className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold uppercase tracking-wider ${METHOD_STYLES[ep.method] || 'bg-slate-600 text-white'}`}>
                          {ep.method}
                        </span>
                        <code className="text-sm font-mono font-bold" style={{ color: 'var(--text-primary)' }}>
                          /api/v1/integration{ep.path}
                        </code>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold" style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>
                          {ep.tags.join(', ')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3">
                        <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{ep.summary}</span>
                        <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>{isOpen ? '▲' : '▼'}</span>
                      </div>
                    </button>

                    {isOpen && (
                      <div className="p-5 border-t space-y-5" style={{ borderColor: 'var(--border-subtle)' }}>
                        {ep.description && <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{ep.description}</p>}
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Parameters &amp; Uji Endpoint</h3>
                            <button
                              type="button"
                              onClick={() => handleExecute(ep)}
                              disabled={exec?.loading}
                              className="px-4 py-1.5 rounded-xl text-xs font-bold text-white shadow transition-transform hover:scale-[1.02]"
                              style={{ background: 'var(--accent-blue)' }}
                            >
                              {exec?.loading ? 'Menjalankan...' : 'Execute (Try it out)'}
                            </button>
                          </div>

                          {ep.parameters.length === 0 ? (
                            <p className="text-xs italic" style={{ color: 'var(--text-muted)' }}>Tidak ada parameter query opsional.</p>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {ep.parameters.map((param) => {
                                const val = paramValues[ep.id]?.[param.name] ?? '';
                                return (
                                  <div key={param.name} className="p-3 rounded-xl space-y-1.5" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
                                    <div className="flex items-center justify-between">
                                      <code className="text-xs font-mono font-bold" style={{ color: 'var(--text-primary)' }}>
                                        {param.name}{param.required && <span className="text-rose-500 ml-1">*</span>}
                                      </code>
                                      <span className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>{param.in} · {param.schema?.type || 'string'}</span>
                                    </div>
                                    <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{param.description}</p>
                                    {param.schema?.enum ? (
                                      <select
                                        value={val}
                                        onChange={(e) => setParam(ep.id, param.name, e.target.value)}
                                        className="w-full px-2.5 py-1.5 rounded-lg text-xs border outline-none"
                                        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                                      >
                                        <option value="">-- kosongkan --</option>
                                        {param.schema.enum.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                                      </select>
                                    ) : (
                                      <input
                                        type={param.schema?.type === 'integer' ? 'number' : 'text'}
                                        value={val}
                                        onChange={(e) => setParam(ep.id, param.name, e.target.value)}
                                        placeholder={`Nilai ${param.name} (opsional)`}
                                        className="w-full px-2.5 py-1.5 rounded-lg text-xs border outline-none"
                                        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                                      />
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Contoh cURL</span>
                            <button type="button" onClick={() => handleCopy(`curl-${ep.id}`, curlCmd)} className="text-[11px] font-bold text-blue-500 hover:underline">
                              {copiedId === `curl-${ep.id}` ? 'Tersalin!' : 'Salin cURL'}
                            </button>
                          </div>
                          <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto">{curlCmd}</pre>
                        </div>

                        {exec && !exec.loading && (
                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Hasil Eksekusi</span>
                                <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold border ${STATUS_BADGE(exec.status)}`}>
                                  HTTP {exec.status || 'ERR'}
                                </span>
                                {exec.durationMs > 0 && <span className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>{exec.durationMs} ms</span>}
                              </div>
                              {exec.body && (
                                <button
                                  type="button"
                                  onClick={() => handleCopy(`res-${ep.id}`, typeof exec.body === 'string' ? exec.body : JSON.stringify(exec.body, null, 2))}
                                  className="text-[11px] font-bold text-blue-500 hover:underline"
                                >
                                  {copiedId === `res-${ep.id}` ? 'Tersalin!' : 'Salin Response'}
                                </button>
                              )}
                            </div>
                            <pre className="p-3 rounded-xl bg-slate-900 text-emerald-300 text-[11px] font-mono max-h-80 overflow-auto">
                              {exec.error ? exec.error : (typeof exec.body === 'string' ? exec.body : JSON.stringify(exec.body, null, 2))}
                            </pre>
                          </div>
                        )}

                        <div className="space-y-2">
                          <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Spesifikasi Response</h3>
                          <div className="space-y-2">
                            {Object.entries(ep.responses).map(([code, resObj]) => {
                              const schema = resObj?.content?.['application/json']?.schema;
                              const example = schema ? buildExampleFromSchema(schema, spec.components?.schemas) : null;
                              return (
                                <div key={code} className="p-3 rounded-xl space-y-2" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold border ${STATUS_BADGE(Number(code))}`}>{code}</span>
                                    <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{resObj.description}</span>
                                  </div>
                                  {example && (
                                    <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-200 text-[11px] font-mono max-h-56 overflow-auto">
                                      {JSON.stringify(example, null, 2)}
                                    </pre>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            {spec.components?.schemas && (
              <div className="glass-card rounded-2xl overflow-hidden" style={{ border: '1px solid var(--border-subtle)' }}>
                <button
                  type="button"
                  onClick={() => setShowSchemas((v) => !v)}
                  className="w-full p-4 flex items-center justify-between text-left hover:bg-slate-500/5"
                >
                  <div>
                    <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                      Schemas / DTO Models ({Object.keys(spec.components.schemas).length})
                    </h2>
                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Struktur payload JSON standar OpenAPI 3.0.3
                    </p>
                  </div>
                  <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                    {showSchemas ? '▲' : '▼'}
                  </span>
                </button>

                {showSchemas && (
                  <div className="p-5 border-t grid grid-cols-1 md:grid-cols-2 gap-4" style={{ borderColor: 'var(--border-subtle)' }}>
                    {Object.entries(spec.components.schemas).map(([name, schema]) => (
                      <div key={name} className="p-3.5 rounded-xl space-y-2" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
                        <code className="text-xs font-mono font-bold text-blue-500">{name}</code>
                        <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-200 text-[11px] font-mono max-h-60 overflow-auto">
                          {JSON.stringify(buildExampleFromSchema(schema, spec.components.schemas), null, 2)}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}