import { useEffect, useState } from 'react';
import { API } from './lib.js';
import { Field } from './ui.jsx';

export default function WhatsAppSettings({ user, apiCall, notify, onSaved }) {
  const [phone, setPhone] = useState(user.phone || '');
  const [enabled, setEnabled] = useState(user.whatsappNotifications === true);
  const [configured, setConfigured] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`${API}/whatsapp/status`)
      .then((response) => response.json())
      .then((result) => setConfigured(result.configured === true))
      .catch(() => setConfigured(false));
  }, []);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await apiCall('/auth/profile', {
        method: 'PATCH',
        body: { phone: phone.trim(), whatsappNotifications: enabled },
      });
      setPhone(result.user.phone || '');
      setEnabled(result.user.whatsappNotifications === true);
      onSaved?.(result.user);
      notify(
        enabled ? 'Persetujuan notifikasi WhatsApp disimpan.' : 'Notifikasi WhatsApp dinonaktifkan.'
      );
    } catch (error) {
      notify(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack settings" onSubmit={save}>
      <h3>Kabar lewat WhatsApp</h3>
      <Field
        label="Nomor WhatsApp"
        type="tel"
        value={phone}
        onChange={setPhone}
        placeholder="0812 3456 7890"
        maxLength={30}
        autoComplete="tel"
        hint={configured ? undefined : 'Toko belum mengaktifkan WhatsApp. Pilihan Anda tetap tersimpan.'}
      />
      <Field
        type="checkbox"
        label="Kirimi saya kabar servis, pesanan, dan akun lewat nomor ini"
        value={enabled}
        onChange={setEnabled}
      />
      <button className="btn" disabled={busy}>
        {busy ? 'Menyimpan…' : 'Simpan nomor'}
      </button>
    </form>
  );
}
