import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, X, Send, Sparkles, ArrowRight } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useApp } from '../context/AppContext';

export function NagrikAI() {
  const { lang, t } = useApp();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'bot',
      text: t.assistant.greeting,
      suggestions: [],
    },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const quickPrompts = lang === 'hi'
    ? ['इंदौर में पीने का पानी', 'उज्जैन कूलिंग सेंटर', 'बारिश में सुरक्षित शेल्टर', 'शिकायत कैसे करें?']
    : ['Drinking water in Indore', 'Cooling centres in Ujjain', 'Rain shelters', 'How to report an issue?'];

  const sendMessage = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setInput('');
    setSending(true);
    try {
      const data = await apiRequest('/api/assistant', {
        method: 'POST',
        body: { message: text, language: lang },
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'bot',
          text: data.reply,
          suggestions: data.suggestions || [],
          actionLink: data.actionLink,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          role: 'bot',
          text: lang === 'hi'
            ? 'सर्वर से कनेक्ट नहीं हो सका। कृपया जाँचें कि backend चल रहा है।'
            : 'Could not reach the local API server. Please ensure the backend is running.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        id="nagrik-ai-fab"
        className="ai-fab"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open Nagrik AI assistant"
      >
        {open ? <X size={18} /> : <MessageSquare size={18} />}
        <span>{t.assistant.title}</span>
      </button>

      {open && (
        <div className="ai-panel" role="dialog" aria-label="Nagrik AI Assistant">
          <div className="ai-head">
            <div className="row" style={{ gap: '0.5rem' }}>
              <Sparkles size={18} />
              <div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>{t.assistant.title}</div>
                <div style={{ fontSize: '0.72rem', opacity: 0.85 }}>{t.assistant.subtitle}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{ background: 'transparent', border: 'none', color: '#fff' }}
              aria-label="Close chat"
            >
              <X size={18} />
            </button>
          </div>

          <div className="ai-messages">
            {messages.map((m, i) => (
              <div key={i} className={`ai-bubble ${m.role}`}>
                <p>{m.text}</p>
                {m.suggestions && m.suggestions.length > 0 && (
                  <div className="stack-sm" style={{ marginTop: '0.6rem', gap: '0.4rem' }}>
                    {m.suggestions.map((s) => (
                      <Link
                        key={s.id}
                        to={`/facilities/${s.id}`}
                        onClick={() => setOpen(false)}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '0.5rem',
                          padding: '0.45rem 0.6rem',
                          borderRadius: 8,
                          background: 'var(--bg-subtle)',
                          fontSize: '0.79rem',
                        }}
                      >
                        <span>
                          <strong>{s.name}</strong> ({s.city})
                        </span>
                        <span className="mono" style={{ color: 'var(--brand)', fontWeight: 700 }}>
                          {s.healthScore}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
                {m.actionLink && (
                  <Link
                    to={m.actionLink}
                    onClick={() => setOpen(false)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.25rem',
                      marginTop: '0.55rem',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      color: 'var(--brand)',
                    }}
                  >
                    Open page <ArrowRight size={12} />
                  </Link>
                )}
              </div>
            ))}
            {messages.length <= 2 && (
              <div className="row" style={{ gap: '0.35rem', marginTop: '0.25rem' }}>
                {quickPrompts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ fontSize: '0.73rem', padding: '0.28rem 0.55rem' }}
                    onClick={() => sendMessage(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          <form
            className="ai-input-row"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            <input
              className="input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.assistant.placeholder}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={sending}>
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
