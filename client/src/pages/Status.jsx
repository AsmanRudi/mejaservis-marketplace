import { useContext } from 'react';
import { Check } from 'lucide-react';
import { date, dateTime, serviceFlow, statuses, waLink } from '../lib.js';
import { Empty, Loading, PageTitle, Pill, StoreContext, deviceName, useLoad } from '../ui.jsx';

const meaning = {
  requested: 'Permintaan sudah masuk dan menunggu teknisi.',
  confirmed: 'Teknisi sudah ditentukan dan segera memeriksa perangkat Anda.',
  diagnosing: 'Teknisi sedang mencari penyebab kerusakannya.',
  awaiting_approval: 'Toko menunggu persetujuan Anda soal biaya.',
  approved: 'Biaya sudah disetujui. Pengerjaan segera dimulai.',
  in_progress: 'Perangkat Anda sedang diperbaiki.',
  quality_check: 'Perbaikan selesai dan hasilnya sedang diuji.',
  completed: 'Perangkat Anda sudah bisa diambil.',
  delivered: 'Perangkat sudah Anda terima. Terima kasih.',
  cancelled: 'Servis ini dibatalkan.',
  disputed: 'Toko sedang meninjau laporan masalah pada servis ini.',
};

export function Timeline({ status, times }) {
  const now = serviceFlow.indexOf(status);
  return (
    <ol className="timeline">
      {serviceFlow.map((step, i) => (
        <li key={step} className={i < now ? 'done' : ''} aria-current={i === now ? 'step' : undefined}>
          <span>{i < now && <Check size={15} />}</span>
          <b>{statuses[step]}</b>
          {times[step] && i <= now && <small>{dateTime(times[step])}</small>}
        </li>
      ))}
    </ol>
  );
}

// Dibuka pelanggan dari tautan atau QR di nota, tanpa akun.
export function StatusPage({ apiCall }) {
  const store = useContext(StoreContext);
  const key = window.location.hash.split('/')[1] || '';
  const { data: s, error } = useLoad(apiCall, `/status?key=${encodeURIComponent(key)}`);
  if (error)
    return (
      <div className="page">
        <Empty title="Status belum bisa ditampilkan" text={`${error} Buka lagi tautan dari pesan WhatsApp atau pindai QR di nota Anda.`} />
      </div>
    );
  if (!s) return <div className="page"><Loading text="Memuat status servis" /></div>;
  return (
    <div className="page status-page">
      <PageTitle title={deviceName(s)} description={`Tiket ${s.ticket}, diterima ${date(s.receivedAt)}.`} />
      <div className="split">
        <div className="note">
          <Pill status={s.status} />
          <h2>{meaning[s.status]}</h2>
          <p>Terakhir diperbarui {dateTime(s.updatedAt)}.</p>
          {s.warrantyUntil && <p>Garansi sampai {date(s.warrantyUntil)}.</p>}
          {store.contactPhone && (
            <a className="btn btn-primary" target="_blank" rel="noreferrer" href={waLink(store.contactPhone, `Halo, saya mau bertanya soal servis ${deviceName(s)}, tiket ${s.ticket}.`)}>
              Tanya toko lewat WhatsApp
            </a>
          )}
        </div>
        <Timeline status={s.status} times={s.times} />
      </div>
    </div>
  );
}
