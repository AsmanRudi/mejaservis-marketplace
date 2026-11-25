import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Bot, ChevronDown, Send, ShieldCheck, Sparkles } from 'lucide-react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const quickPrompts = ['HP tidak bisa dicas', 'Layar HP retak', 'Laptop cepat panas'];

export default function AssistantChat({ open, onOpen, onClose, onStartService }) {
  const [mode, setMode] = useState('demo');
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Halo! Saya bisa bantu memahami keluhan perangkat dan menyarankan langkah aman. Perangkat apa yang sedang bermasalah?',
    },
  ]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    fetch(`${API}/assistant/status`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.mode) setMode(data.mode);
      })
      .catch(() => setMode('demo'));
  }, []);
  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [open, messages, busy]);

  async function send(text = draft) {
    const content = text.trim();
    if (!content || busy) return;
    const nextMessages = [...messages, { role: 'user', content }];
    setMessages(nextMessages);
    setDraft('');
    setBusy(true);
    try {
      const response = await fetch(`${API}/assistant/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextMessages
            .slice(-8)
            .map(({ role, content: message }) => ({ role, content: message })),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Asisten belum bisa menjawab.');
      setMode(result.mode || 'demo');
      setMessages((current) => [...current, { role: 'assistant', content: result.reply }]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: `${error.message} Anda tetap bisa langsung membuat permintaan servis.`,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`assistant-widget${open ? ' is-open' : ''}`}>
      {!open && (
        <button
          className="assistant-launcher"
          onClick={onOpen}
          aria-label="Buka asisten MejaServis"
          aria-expanded={open}
          aria-controls="mejaservis-assistant"
        >
          <span className="assistant-launch-icon">
            <Sparkles size={20} />
          </span>
          <span>
            <b>Tanya Meja</b>
            <small>Bantu cek perangkat</small>
          </span>
          <span className="assistant-launch-dot" />
        </button>
      )}
      {open && (
        <section
          id="mejaservis-assistant"
          className="assistant-panel"
          role="dialog"
          aria-modal="false"
          aria-label="Asisten MejaServis"
          aria-live="polite"
        >
          <header className="assistant-header">
            <span className="assistant-avatar">
              <Bot size={20} />
            </span>
            <span className="assistant-heading">
              <b>Asisten MejaServis</b>
              <small>
                <i /> {mode === 'ai' ? 'AI aktif · Analisis awal' : 'Mode demo · Analisis contoh'}
              </small>
            </span>
            <button className="assistant-close" onClick={onClose} aria-label="Tutup asisten">
              <ChevronDown size={18} />
            </button>
          </header>
          <div className="assistant-intro">
            <span className="assistant-intro-icon">
              <Sparkles size={14} />
            </span>
            <span>Ceritakan gejalanya. Kami bantu tentukan langkah awal yang aman.</span>
          </div>
          <div className="assistant-messages" ref={listRef}>
            {messages.map((message, index) => (
              <div className={`assistant-message ${message.role}`} key={`${index}-${message.role}`}>
                <span className="assistant-message-avatar">
                  {message.role === 'assistant' ? <Bot size={14} /> : 'K'}
                </span>
                <p>{message.content}</p>
              </div>
            ))}
            {busy && (
              <div className="assistant-message assistant">
                <span className="assistant-message-avatar">
                  <Bot size={14} />
                </span>
                <p className="assistant-typing">
                  <i />
                  <i />
                  <i /> <span>Sedang menganalisis keluhan</span>
                </p>
              </div>
            )}
            {messages.length === 1 && (
              <div className="assistant-quick-prompts">
                {quickPrompts.map((prompt) => (
                  <button key={prompt} onClick={() => send(prompt)}>
                    {prompt}
                    <ArrowRight size={12} />
                  </button>
                ))}
              </div>
            )}
          </div>
          {messages.length > 1 && (
            <button
              className="assistant-service-cta"
              onClick={() =>
                onStartService(
                  messages
                    .filter((message) => message.role === 'user')
                    .map((message) => message.content)
                    .join('\n')
                )
              }
            >
              Buat permintaan servis <ArrowRight size={14} />
            </button>
          )}
          <form
            className="assistant-compose"
            onSubmit={(event) => {
              event.preventDefault();
              send();
            }}
          >
            <input
              ref={inputRef}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ceritakan keluhan perangkat…"
              maxLength={600}
              aria-label="Tulis keluhan"
            />
            <button type="submit" disabled={busy || !draft.trim()} aria-label="Kirim pesan">
              <Send size={16} />
            </button>
          </form>
          <div className="assistant-privacy">
            <ShieldCheck size={12} /> Jangan kirim PIN, kata sandi, OTP, atau IMEI.
          </div>
        </section>
      )}
    </div>
  );
}
