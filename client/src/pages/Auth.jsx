import { useEffect, useState } from 'react';
import { ArrowRight, Cpu } from 'lucide-react';
import { roles, demoAccounts } from '../lib.js';
import { Field } from '../ui.jsx';

export function AuthModal({ mode, email, onMode, onSubmit, onDemo }) {
  const [form, setForm] = useState({
    name: '',
    email: email || '',
    password: '',
    phone: '',
    token: '',
  });
  const [resetMode, setResetMode] = useState(false),
    [resetStage, setResetStage] = useState('request'),
    [busy, setBusy] = useState(false);
  useEffect(() => setForm((old) => ({ ...old, email: email || old.email })), [email]);
  async function submit(e) {
    e.preventDefault();
    if (resetMode) {
      setBusy(true);
      try {
        await onSubmit(
          resetStage === 'request'
            ? { email: form.email }
            : { email: form.email, token: form.token, password: form.password },
          resetStage === 'request' ? 'reset' : 'reset-confirm'
        );
        setResetStage(resetStage === 'request' ? 'confirm' : 'done');
      } catch {
      } finally {
        setBusy(false);
      }
      return;
    }
    onSubmit(form, mode);
  }
  return (
    <div className="auth-modal">
      <div className="modal-kicker">
        <span className="brand-glyph">
          <Cpu size={18} />
        </span>{' '}
        AKUN MEJASERVIS
      </div>
      <h2>
        {resetMode
          ? resetStage === 'done'
            ? 'Kata sandi diperbarui.'
            : 'Pulihkan akses Anda.'
          : mode === 'register'
            ? 'Mulai dengan tenang.'
            : 'Selamat datang kembali.'}
      </h2>
      <p>
        {resetMode
          ? resetStage === 'request'
            ? 'Kami akan mengirim token reset melalui adapter email demo.'
            : 'Masukkan token dari log server demo dan kata sandi baru Anda.'
          : 'Kelola servis, pembelian, dan garansi Anda di satu tempat.'}
      </p>
      {resetMode ? (
        resetStage === 'done' ? (
          <div className="stack-form">
            <p>Silakan masuk kembali menggunakan kata sandi baru.</p>
            <button
              className="button button-dark button-full"
              onClick={() => {
                setResetMode(false);
                setResetStage('request');
                onMode('login');
              }}
            >
              Kembali ke masuk <ArrowRight size={15} />
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="stack-form">
            <Field
              label="Alamat email"
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
              type="email"
              placeholder="nama@email.com"
              required
            />
            {resetStage === 'confirm' && (
              <>
                <Field
                  label="Token reset dari log server"
                  value={form.token}
                  onChange={(v) => setForm({ ...form, token: v })}
                  minLength={64}
                  maxLength={64}
                  required
                />
                <Field
                  label="Kata sandi baru"
                  value={form.password}
                  onChange={(v) => setForm({ ...form, password: v })}
                  type="password"
                  placeholder="Minimal 8 karakter"
                  minLength={8}
                  required
                />
              </>
            )}
            {resetStage === 'confirm' && (
              <small>
                Jika email terdaftar, token sudah dicetak oleh adapter email demo pada terminal
                server.
              </small>
            )}
            <button className="button button-dark button-full" disabled={busy}>
              {busy
                ? 'Memproses...'
                : resetStage === 'request'
                  ? 'Kirim instruksi reset'
                  : 'Simpan kata sandi baru'}{' '}
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="auth-back-link"
              onClick={() => {
                setResetMode(false);
                setResetStage('request');
              }}
            >
              Kembali ke masuk
            </button>
          </form>
        )
      ) : (
        <>
          <form onSubmit={submit} className="stack-form">
            {mode === 'register' && (
              <Field
                label="Nama lengkap"
                value={form.name}
                onChange={(v) => setForm({ ...form, name: v })}
                placeholder="Nama Anda"
                required
              />
            )}
            <Field
              label="Alamat email"
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
              type="email"
              placeholder="nama@email.com"
              required
            />
            {mode === 'register' && (
              <Field
                label="Nomor telepon (opsional)"
                value={form.phone}
                onChange={(v) => setForm({ ...form, phone: v })}
                placeholder="08..."
              />
            )}
            <Field
              label="Kata sandi"
              value={form.password}
              onChange={(v) => setForm({ ...form, password: v })}
              type="password"
              placeholder="Minimal 8 karakter"
              minLength={8}
              required
            />
            <button className="button button-dark button-full" type="submit">
              {mode === 'register' ? 'Buat akun gratis' : 'Masuk ke akun'} <ArrowRight size={15} />
            </button>
          </form>
          {mode === 'login' && demoAccounts.length > 0 && (
            <button className="auth-back-link" onClick={() => setResetMode(true)}>
              Lupa kata sandi?
            </button>
          )}
          <div className="auth-switch">
            {mode === 'register' ? 'Sudah punya akun?' : 'Belum pernah ke sini?'}{' '}
            <button onClick={() => onMode(mode === 'register' ? 'login' : 'register')}>
              {mode === 'register' ? 'Masuk' : 'Buat akun'}
            </button>
          </div>
          {mode === 'login' && demoAccounts.length > 0 && (
            <>
              <div className="demo-divider">
                <span /> ATAU COBA AKUN DEMO <span />
              </div>
              <div className="demo-account-list">
                {demoAccounts.map((a) => (
                  <button key={a.role} onClick={() => onDemo(a.email)}>
                    <span>{roles[a.role]}</span>
                    <span>Akun demo</span>
                    <ArrowRight size={13} />
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
