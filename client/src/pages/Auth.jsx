import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { roles, demoAccounts } from '../lib.js';
import { Field } from '../ui.jsx';

export function AuthModal({ mode, resetToken, canReset, onMode, onSubmit, onDemo }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    token: resetToken || '',
  });
  const [stage, setStage] = useState(resetToken ? 'confirm' : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const field = (name, props) => (
    <Field value={form[name]} onChange={(v) => setForm({ ...form, [name]: v })} {...props} />
  );
  const [title, text] = {
    request: ['Atur ulang kata sandi', 'Kami kirim tautannya ke email Anda. Berlaku 15 menit.'],
    confirm: ['Buat kata sandi baru', 'Isi email akun Anda dan kata sandi yang baru.'],
    sent: ['Periksa email Anda', 'Bila alamat itu terdaftar, tautannya sudah kami kirim.'],
    done: ['Kata sandi diperbarui', 'Silakan masuk dengan kata sandi baru.'],
  }[stage] || (mode === 'register'
    ? ['Buat akun', 'Satu akun untuk servis, pesanan, dan garansi Anda.']
    : ['Masuk', 'Lihat servis, pesanan, dan garansi Anda.']);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (stage === 'request') {
        await onSubmit({ email: form.email }, 'reset');
        // Pada mode demo tokennya tercetak di terminal server, bukan dikirim lewat email.
        setStage(import.meta.env.DEV ? 'confirm' : 'sent');
      } else if (stage === 'confirm') {
        await onSubmit(
          { email: form.email, token: form.token, password: form.password },
          'reset-confirm'
        );
        setStage('done');
      } else await onSubmit(form, mode);
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  }
  const back = (
    <button type="button" className="link" onClick={() => setStage('')}>
      Kembali ke halaman masuk
    </button>
  );
  return (
    <div className="stack">
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      {['sent', 'done'].includes(stage) ? (
        back
      ) : (
        <form onSubmit={submit} className="stack">
          {!stage &&
            mode === 'register' &&
            field('name', { label: 'Nama lengkap', autoComplete: 'name', minLength: 2, required: true })}
          {field('email', { label: 'Email', type: 'email', autoComplete: 'email', required: true })}
          {!stage &&
            mode === 'register' &&
            field('phone', {
              label: 'Nomor HP (boleh dikosongkan)',
              type: 'tel',
              autoComplete: 'tel',
              placeholder: '0812 3456 7890',
            })}
          {stage === 'confirm' &&
            !resetToken &&
            field('token', {
              label: 'Token dari terminal server (demo)',
              minLength: 64,
              maxLength: 64,
              required: true,
            })}
          {stage !== 'request' &&
            field('password', {
              label: stage === 'confirm' ? 'Kata sandi baru' : 'Kata sandi',
              type: 'password',
              autoComplete: stage || mode === 'register' ? 'new-password' : 'current-password',
              minLength: 8,
              required: true,
              hint: stage || mode === 'register' ? 'Minimal 8 karakter' : undefined,
            })}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-primary btn-full" disabled={busy}>
            {busy
              ? 'Memproses…'
              : stage === 'request'
                ? 'Kirim tautan'
                : stage
                  ? 'Simpan kata sandi'
                  : mode === 'register'
                    ? 'Buat akun'
                    : 'Masuk'}
          </button>
          {stage
            ? back
            : mode === 'login' &&
              canReset && (
                <button type="button" className="link" onClick={() => setStage('request')}>
                  Lupa kata sandi?
                </button>
              )}
        </form>
      )}
      {!stage && (
        <p>
          {mode === 'register' ? 'Sudah punya akun?' : 'Belum punya akun?'}{' '}
          <button
            className="link"
            onClick={() => {
              setError('');
              onMode(mode === 'register' ? 'login' : 'register');
            }}
          >
            {mode === 'register' ? 'Masuk' : 'Buat akun'}
          </button>
        </p>
      )}
      {!stage && mode === 'login' && demoAccounts.length > 0 && (
        <div className="demo-account-list">
          <b>Coba akun demo</b>
          {demoAccounts.map((account) => (
            <button key={account.role} onClick={() => onDemo(account.email)}>
              {roles[account.role]} <ArrowRight size={17} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
