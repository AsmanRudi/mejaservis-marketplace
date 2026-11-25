import { useEffect, useState } from 'react';
import { BellRing, Check, MessageCircle, ShieldCheck } from 'lucide-react';

export default function WhatsAppSettings({ user, apiCall, notify, onSaved }) {
  const [phone, setPhone] = useState(user.phone || '');
  const [enabled, setEnabled] = useState(user.whatsappNotifications === true);
  const [configured, setConfigured] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:4000/api'}/whatsapp/status`)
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
    <details className="whatsapp-settings">
      <summary>
        <span className="whatsapp-settings-icon">
          <MessageCircle size={17} />
        </span>
        <span>
          <b>Notifikasi WhatsApp</b>
          <small>{enabled ? 'Persetujuan aktif' : 'Atur nomor dan persetujuan Anda'}</small>
        </span>
        <span className={`whatsapp-config-pill ${configured ? 'ready' : ''}`}>
          <i />
          {configured ? 'Kredensial siap' : 'Belum aktif'}
        </span>
      </summary>
      <form onSubmit={save} className="whatsapp-settings-body">
        <label className="whatsapp-phone-label" htmlFor="whatsapp-phone">
          Nomor WhatsApp
        </label>
        <input
          id="whatsapp-phone"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="Contoh: 0812 3456 7890"
          maxLength={30}
          autoComplete="tel"
        />
        <label className="whatsapp-consent">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)}
          />
          <span>
            Saya menggunakan nomor ini dan setuju menerima pembaruan servis, pesanan, serta akun
            MejaServis melalui WhatsApp.
          </span>
        </label>
        <p className="whatsapp-settings-note">
          <ShieldCheck size={14} />
          {configured
            ? 'Kredensial tersedia. Pengiriman juga memerlukan template Utility yang disetujui Meta.'
            : 'Persetujuan akan tersimpan. Pengiriman aktif setelah WhatsApp Business API dikonfigurasi oleh pengelola.'}
        </p>
        <button className="whatsapp-save" disabled={busy}>
          <BellRing size={14} />
          {busy ? 'Menyimpan…' : 'Simpan preferensi'} <Check size={14} />
        </button>
      </form>
    </details>
  );
}
