import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';
import { EngineMode, LiveAIConfig, LiveAIProvider } from '../types';

interface LiveAISettingsModalProps {
  isOpen: boolean;
  config: LiveAIConfig;
  mode: EngineMode;
  onClose: () => void;
  onSave: (config: LiveAIConfig, switchToLive: boolean) => void;
  onClearKey: () => void;
}

export const LiveAISettingsModal: React.FC<LiveAISettingsModalProps> = ({
  isOpen,
  config,
  mode,
  onClose,
  onSave,
  onClearKey
}) => {
  const [provider, setProvider] = useState<LiveAIProvider>(config.provider);
  const [apiKey, setApiKey] = useState(config.apiKey);
  const [model, setModel] = useState(config.model);
  const [baseUrl, setBaseUrl] = useState(config.baseUrl);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setProvider(config.provider);
      setApiKey(config.apiKey);
      setModel(config.model);
      setBaseUrl(config.baseUrl);
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  const handleProviderChange = (next: LiveAIProvider) => {
    setProvider(next);
    if (next === 'gemini') {
      if (!model || model.startsWith('gpt-')) setModel('gemini-2.0-flash');
    } else {
      if (!model || model.startsWith('gemini-')) setModel('gpt-4o-mini');
      if (!baseUrl) setBaseUrl('https://api.openai.com/v1');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedKey = apiKey.trim();
    onSave(
      {
        provider,
        apiKey: cleanedKey,
        model: model.trim() || (provider === 'gemini' ? 'gemini-2.0-flash' : 'gpt-4o-mini'),
        baseUrl: baseUrl.trim() || 'https://api.openai.com/v1'
      },
      Boolean(cleanedKey)
    );
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-3 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-settings-title"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        className="animate-fade-in-up w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-elevated overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-teal-400">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 id="ai-settings-title" className="text-base font-bold text-brand-navy">
                Live AI Mode Configuration
              </h2>
              <p className="text-xs text-slate-500">
                Optional BYO API key &bull; Active mode: {mode === 'live' ? 'Live AI' : 'Demo Engine'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI settings"
            className="touch-target flex items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Security notice */}
          <div className="flex items-start gap-2.5 rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-xs text-teal-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
            <p className="leading-relaxed">
              Your API key is stored <strong>strictly in your browser&apos;s localStorage</strong> and never hardcoded or sent to any KeenStack server. If a Live AI request fails, times out, or returns invalid JSON, the app automatically falls back to the Deterministic Demo Engine.
            </p>
          </div>

          {/* Provider selector */}
          <div>
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Provider Format
            </span>
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: 'openai', label: 'OpenAI-Compatible' },
                { id: 'gemini', label: 'Google Gemini' }
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleProviderChange(opt.id)}
                  className={`touch-target rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    provider === opt.id
                      ? 'border-brand-navy bg-brand-navy text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* API Key */}
          <div>
            <label
              htmlFor="live-ai-key"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
            >
              API Key
            </label>
            <div className="relative">
              <input
                id="live-ai-key"
                type={showKey ? 'text' : 'password'}
                autoComplete="off"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={provider === 'gemini' ? 'AIza...' : 'sk-...'}
                className="touch-target w-full rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-11 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Model & Base URL */}
          <div className={`grid grid-cols-1 gap-3 ${provider === 'openai' ? 'sm:grid-cols-2' : ''}`}>
            <div>
              <label
                htmlFor="live-ai-model"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
              >
                Model Name
              </label>
              <input
                id="live-ai-model"
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder={provider === 'gemini' ? 'gemini-2.0-flash' : 'gpt-4o-mini'}
                className="touch-target w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            {provider === 'openai' && (
              <div>
                <label
                  htmlFor="live-ai-baseurl"
                  className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500"
                >
                  Base URL
                </label>
                <input
                  id="live-ai-baseurl"
                  type="url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder="https://api.openai.com/v1"
                  className="touch-target w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-900 focus:border-teal-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-5 py-3">
          {config.apiKey ? (
            <button
              type="button"
              onClick={onClearKey}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove Key
            </button>
          ) : (
            <span className="text-[11px] text-slate-500">Zero API key required in Demo mode</span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="touch-target rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="touch-target rounded-lg bg-brand-navy px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {apiKey.trim() ? 'Save & Enable Live AI' : 'Save Settings'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
