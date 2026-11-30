import React, { useState } from 'react';
import { Bot, Mic, MicOff, Volume2, VolumeX, Send, Sparkles } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useSpeech } from '../hooks/useSpeech';
import { ALL_LANGUAGES } from '../translations';

interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  sourceMode?: 'gemini' | 'simulated_engine';
  recommendations?: Array<{
    marketName: string;
    latestObservedPrice: number;
    predictedPricePerKg: number;
    netEstimatedRevenue: number;
    distanceKm: number;
  }>;
  disclaimer?: string;
}

const SAMPLE_PROMPTS = [
  'I have 500 kg of tomatoes. Where can I get a better price?',
  'Compare active buyer bids on my listings.',
  'How do I earn and redeem farmer reward points for equipment?',
  'ನನ್ನ ಬಳಿ 500 ಕೆಜಿ ಟೊಮ್ಯಾಟೊ ಇದೆ. ಉತ್ತಮ ಬೆಲೆ ಎಲ್ಲಿ ಸಿಗುತ್ತದೆ?',
  'मेरे पास 500 किलो टमाटर हैं। मुझे बेहतर भाव कहाँ मिलेगा?',
];

export function AgriBotPage() {
  const { language, setLanguage, apiFetch, t } = useAuth();
  const { isListening, isSpeaking, speechError, startListening, stopListening, speak, stopSpeaking } =
    useSpeech(language);

  const [query, setQuery] = useState('');
  const [modePreference, setModePreference] = useState<'auto' | 'simulated'>('auto');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Namaskara! I am AgriBot, your multilingual agricultural market assistant. Ask about tomato or paddy prices, compare buyer bids, or tap the microphone to speak in any of India’s 22 scheduled languages.',
      sourceMode: 'simulated_engine',
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;

    setError(null);
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuery('');
    setLoading(true);

    try {
      const res = await apiFetch('/api/agribot/chat', {
        method: 'POST',
        body: JSON.stringify({
          query: trimmed,
          language,
          modePreference,
        }),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.reply,
          sourceMode: res.sourceMode,
          recommendations: res.recommendations,
          disclaimer: res.disclaimer,
        },
      ]);
    } catch (err: any) {
      setError(err.message || 'AgriBot could not complete the request.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(query);
  };

  return (
    <AppLayout title={t('agribotTitle')}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Controls & Voice Language Settings */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Bot className="w-5 h-5 text-emerald-700" />
              <span>Voice & Language Settings</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Response & Speech Language (22 Scheduled Languages)
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {ALL_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native} — {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Inference Engine Mode</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setModePreference('auto')}
                  className={`py-2 px-2.5 text-xs font-semibold rounded-lg border ${
                    modePreference === 'auto'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  Auto (Gemini / Local)
                </button>
                <button
                  type="button"
                  onClick={() => setModePreference('simulated')}
                  className={`py-2 px-2.5 text-xs font-semibold rounded-lg border ${
                    modePreference === 'simulated'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  Simulated Rules
                </button>
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Uses Google Gemini on the backend when configured; automatically operates in DB-grounded Simulated Agricultural Rules mode otherwise.
              </p>
            </div>

            {speechError && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                {speechError}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
            <p className="text-xs font-bold text-slate-900">Quick Farmer Questions</p>
            {SAMPLE_PROMPTS.map((sp) => (
              <button
                key={sp}
                onClick={() => sendMessage(sp)}
                className="w-full text-left p-2.5 text-xs text-slate-700 bg-slate-50 hover:bg-emerald-50 border border-slate-200 rounded-lg transition-colors"
              >
                {sp}
              </button>
            ))}
          </div>
        </div>

        {/* Right Conversational Feed */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col h-[640px]">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-700" />
              <span className="font-display text-sm font-bold text-slate-900">AgriBot Live Advisory</span>
            </div>
            {isSpeaking && (
              <button
                onClick={stopSpeaking}
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-600"
              >
                <VolumeX className="w-3.5 h-3.5" />
                <span>Stop Speech</span>
              </button>
            )}
          </div>

          <div className="flex-1 p-5 overflow-y-auto space-y-4">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl p-4 text-sm ${
                    m.role === 'user'
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-900'
                  }`}
                >
                  <p className="whitespace-pre-line leading-relaxed">{m.text}</p>

                  {m.recommendations && m.recommendations.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {m.recommendations.map((rec) => (
                        <div key={rec.marketName} className="bg-white border border-slate-200 rounded-lg p-2.5 text-xs">
                          <p className="font-semibold text-slate-900 truncate">{rec.marketName}</p>
                          <p className="font-mono text-emerald-700 font-bold mt-0.5">
                            ₹{rec.latestObservedPrice}/kg (ML: ₹{rec.predictedPricePerKg})
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {rec.distanceKm} km · Net ₹{rec.netEstimatedRevenue.toLocaleString('en-IN')}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {m.role === 'assistant' && (
                    <div className="mt-3 pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span>
                        {m.sourceMode === 'gemini' ? 'Gemini AI (Live)' : 'Simulated DB-Grounded Engine'}
                      </span>
                      <button
                        type="button"
                        onClick={() => speak(m.text)}
                        className="inline-flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{t('listenReply')}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-xs text-slate-500 italic">AgriBot is analyzing database listings and market prices...</div>
            )}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{error}</div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 flex items-center gap-2">
            <button
              type="button"
              onClick={() => (isListening ? stopListening() : startListening((txt) => setQuery(txt)))}
              className={`p-3 rounded-xl border transition-colors shrink-0 ${
                isListening
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
              title={isListening ? t('listeningPrompt') : t('speakPrompt')}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isListening ? t('listeningPrompt') : 'Ask about prices, best markets, bids, or rewards...'}
              className="flex-1 px-4 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />

            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">{t('sendQuery')}</span>
            </button>
          </form>
        </div>
      </div>
    </AppLayout>
  );
}
