import { useState } from 'react';
import { ArrowRight, Check, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { BarChart3, CalendarDays, CircleCheck, ClipboardPlus, ListChecks, LockKeyhole, MessageSquare, Pointer, ReceiptText, ShieldCheck, ShoppingCart } from '../icons.jsx';
import { date, money } from '../lib.js';

const cases = {
  layar: ['Layar retak', 'Samsung A54', 'Jatuh dari meja, sebagian layar tidak bisa disentuh.', 650000],
  baterai: ['Baterai boros', 'iPhone 11', 'Penuh di pagi hari, siang sudah mati.', 380000],
  cas: ['Tidak bisa dicas', 'Redmi Note 12', 'Kabel sudah diganti, tetap tidak mengisi.', 175000],
};
const stages = ['Diagnosis', 'Biaya disetujui', 'Sedang diperbaiki', 'Pemeriksaan kualitas', 'Siap diambil'];
const methods = { cash: 'Tunai', transfer: 'Transfer', qris: 'QRIS' };
const sample = [
  ['Ganti baterai, Oppo A58', 'Tunai', 240000],
  ['Ganti konektor, Vivo Y22', 'QRIS', 150000],
];
const start = { kind: 'layar', ticket: false, price: 650000, quote: 'draft', stage: 1, claim: false, paid: '' };

const menu = [
  {
    id: 'biaya',
    label: 'Kirim biaya',
    icon: ReceiptText,
    title: 'Pelanggan menyetujui biaya sebelum perbaikan',
    text: 'Teknisi mengirim biaya komponen dan pengerjaan. Pelanggan menekan Setujui atau Tolak di HP-nya, dan jawabannya tersimpan di tiket.',
    before: 'Biaya disebut lewat telepon. Saat HP diambil, pelanggan merasa angkanya berbeda.',
    after: 'Kedua pihak membaca angka yang sama, lengkap dengan waktu persetujuannya.',
    points: ['Biaya yang ditolak bisa direvisi dan dikirim lagi', 'Lama garansi ikut tertulis di penawaran'],
  },
  {
    id: 'pantau',
    label: 'Pantau',
    icon: ListChecks,
    title: 'Tahap perbaikan terlihat dari HP pelanggan',
    text: 'Setiap kali teknisi memindahkan tahap, halaman pelanggan ikut berubah dan pemberitahuan masuk ke akunnya.',
    before: 'Teknisi berhenti bekerja untuk membalas pertanyaan “sudah selesai belum?”.',
    after: 'Pelanggan membuka tiketnya dan melihat HP sedang diperbaiki atau siap diambil.',
    points: ['Percakapan dan foto berada di tiket yang sama', 'Riwayat tahap menyimpan tanggal dan jam'],
  },
  {
    id: 'terima',
    label: 'Terima servis',
    icon: ClipboardPlus,
    title: 'Perangkat masuk langsung punya nomor tiket',
    text: 'Pilih merek, tulis keluhan, lalu tambahkan foto kondisi perangkat. Pelanggan juga bisa mengisinya dari rumah sebelum datang.',
    before: 'Keluhan ditulis di nota. Tulisan pudar, nota hilang, dan kondisi awal HP diperdebatkan.',
    after: 'Merek, keluhan, dan foto tersimpan di satu tiket yang bisa dibuka lagi.',
    points: ['Bisa datang ke toko, dijemput, atau teknisi ke lokasi', 'Teknisi melihat tiket baru di daftar tugasnya'],
  },
  {
    id: 'garansi',
    label: 'Garansi',
    icon: ShieldCheck,
    title: 'Garansi terbit saat perangkat diserahkan',
    text: 'Tanggal berakhir dihitung dari lama garansi di penawaran. Pelanggan menyimpannya di akun dan bisa mengajukan klaim dari sana.',
    before: 'Kartu garansi hilang, lalu toko dan pelanggan menebak tanggal servisnya.',
    after: 'Tanggal, perangkat, dan syaratnya terbaca oleh toko dan pelanggan.',
    points: ['Klaim diterima atau ditolak dengan alasan tertulis', 'Garansi terhubung ke tiket servis asalnya'],
  },
  {
    id: 'laporan',
    label: 'Laporan',
    icon: BarChart3,
    title: 'Pembayaran servis masuk ke laporan toko',
    text: 'Teknisi mencatat cara bayar saat perangkat diambil. Pemilik toko melihat jumlahnya bersama penjualan dan kinerja teknisi.',
    before: 'Uang di laci dihitung ulang setiap malam sambil mengingat siapa saja yang membayar.',
    after: 'Setiap pembayaran tercatat dengan tiket, jumlah, dan cara bayarnya.',
    points: ['Tunai, transfer, dan QRIS milik toko Anda', 'Perangkat baru bisa diserahkan setelah pembayaran dicatat'],
  },
];

const more = [[MessageSquare, 'Pesan di tiket'], [CalendarDays, 'Jadwal teknisi'], [ShoppingCart, 'Toko online'], [LockKeyhole, 'Hak akses karyawan']];

export function Simulation({ action }) {
  const [tab, setTab] = useState('terima');
  const [touched, setTouched] = useState(false);
  const [s, setS] = useState(start);
  const set = (values) => setS((old) => ({ ...old, ...values }));
  const open = (id) => {
    setTab(id);
    setTouched(true);
  };
  const reset = () => {
    setS(start);
    open('terima');
  };
  const button = (id) => {
    const { label, icon: Icon } = menu.find((m) => m.id === id);
    return (
      <button
        key={id}
        className={!touched && id === 'biaya' ? 'sim-nudge' : undefined}
        aria-pressed={tab === id}
        onClick={() => open(id)}
      >
        <i>
          <Icon size={40} />
        </i>
        <span>{label}</span>
      </button>
    );
  };
  const [problem, device, complaint] = cases[s.kind];
  const current = menu.find((m) => m.id === tab);
  const next = (id, label) => (
    <button className="btn btn-full" onClick={() => open(id)}>
      {label} <ArrowRight size={18} />
    </button>
  );
  const rows = s.paid ? [[`${problem}, ${device}`, methods[s.paid], s.price], ...sample] : sample;

  const screens = {
    terima: () =>
      s.ticket ? (
        <>
          <div className="mini-card mini-ok">
            <CircleCheck size={22} />
            <span>
              <b>Tiket MS-024 dibuat</b>
              {device}, {problem.toLowerCase()}
            </span>
          </div>
          <p className="mini-card">{complaint}</p>
          {next('biaya', 'Kirim biayanya')}
        </>
      ) : (
        <>
          <p>Seorang pelanggan datang. Pilih kerusakannya.</p>
          <div className="mini-choices" role="radiogroup" aria-label="Kerusakan">
            {Object.entries(cases).map(([id, row]) => (
              <button
                key={id}
                role="radio"
                aria-checked={s.kind === id}
                onClick={() => set({ kind: id, price: row[3], quote: 'draft', stage: 1, claim: false, paid: '' })}
              >
                <b>{row[0]}</b>
                <span>{row[1]}</span>
              </button>
            ))}
          </div>
          <button className="btn btn-primary btn-full" onClick={() => set({ ticket: true })}>
            Buat tiket
          </button>
        </>
      ),
    biaya: () => (
      <>
        <div className="mini-card">
          <b>{device}</b>
          <span>{problem}. Garansi 30 hari.</span>
        </div>
        {s.quote === 'draft' || s.quote === 'rejected' ? (
          <>
            {s.quote === 'rejected' && <p className="mini-bad">Pelanggan menolak. Ubah biayanya, lalu kirim lagi.</p>}
            <div className="mini-price">
              <button aria-label="Kurangi Rp 25.000" disabled={s.price <= 25000} onClick={() => set({ price: s.price - 25000 })}>
                <Minus size={20} />
              </button>
              <output>{money(s.price)}</output>
              <button aria-label="Tambah Rp 25.000" onClick={() => set({ price: s.price + 25000 })}>
                <Plus size={20} />
              </button>
            </div>
            <button className="btn btn-primary btn-full" onClick={() => set({ quote: 'sent' })}>
              Kirim ke pelanggan
            </button>
          </>
        ) : s.quote === 'sent' ? (
          <>
            <p>
              Sekarang Anda jadi pelanggan. Biayanya <b>{money(s.price)}</b>.
            </p>
            <button className="btn btn-primary btn-full" onClick={() => set({ quote: 'approved' })}>
              <Check size={18} /> Setujui
            </button>
            <button className="btn btn-full" onClick={() => set({ quote: 'rejected' })}>
              <X size={18} /> Tolak
            </button>
          </>
        ) : (
          <>
            <div className="mini-card mini-ok">
              <CircleCheck size={22} />
              <span>
                <b>{money(s.price)} disetujui</b>
                Teknisi boleh mulai memperbaiki.
              </span>
            </div>
            {next('pantau', 'Mulai perbaikan')}
          </>
        )}
      </>
    ),
    pantau: () => (
      <>
        <b>{device}</b>
        <ol className="mini-stages">
          {stages.map((label, i) => (
            <li key={label} className={i < s.stage ? 'done' : ''} aria-current={i === s.stage ? 'step' : undefined}>
              <i>{i < s.stage && <Check size={14} />}</i>
              {label}
            </li>
          ))}
        </ol>
        {s.stage < stages.length - 1 ? (
          <button className="btn btn-primary btn-full" onClick={() => set({ stage: s.stage + 1 })}>
            Pindah ke {stages[s.stage + 1].toLowerCase()}
          </button>
        ) : (
          next('laporan', 'Catat pembayarannya')
        )}
      </>
    ),
    garansi: () => (
      <>
        <div className="mini-warranty">
          <ShieldCheck size={30} />
          <b>{device}</b>
          <span>{problem}</span>
          <span>Berlaku sampai {date(Date.now() + 30 * 86400000)}</span>
        </div>
        {s.claim ? (
          <>
            <div className="mini-card mini-ok">
              <CircleCheck size={22} />
              <span>
                <b>Klaim terkirim</b>
                Toko membalas dari tiket servis yang sama.
              </span>
            </div>
            <button className="btn btn-full" onClick={reset}>
              <RotateCcw size={18} /> Ulangi simulasi
            </button>
          </>
        ) : (
          <button className="btn btn-primary btn-full" onClick={() => set({ claim: true })}>
            Ajukan klaim
          </button>
        )}
      </>
    ),
    laporan: () => (
      <>
        <div className="mini-total">
          <span>Servis hari ini (contoh)</span>
          <output>{money(rows.reduce((sum, r) => sum + r[2], 0))}</output>
        </div>
        <ul className="mini-rows">
          {rows.map(([name, how, amount]) => (
            <li key={name}>
              <span>
                {name}
                <small>{how}</small>
              </span>
              <b>{money(amount)}</b>
            </li>
          ))}
        </ul>
        {s.paid ? (
          next('garansi', 'Lihat garansinya')
        ) : (
          <>
            <p>
              {device} dibayar {money(s.price)} lewat:
            </p>
            <div className="mini-methods">
              {Object.entries(methods).map(([id, label]) => (
                <button className="btn" key={id} onClick={() => set({ paid: id })}>
                  {label}
                </button>
              ))}
            </div>
          </>
        )}
      </>
    ),
  };

  return (
    <div className="sim">
      <div className="sim-stage">
        <p className="sim-hint">
          <Pointer size={18} /> Tekan salah satu menu
        </p>
        <div className="sim-top" role="group" aria-label="Menu simulasi, urut dari perangkat masuk sampai garansi">
          {['terima', 'biaya', 'pantau', 'laporan', 'garansi'].map(button)}
        </div>
        <div className="sim-more">
          <p>Fitur lain di dalam aplikasi:</p>
          {more.map(([Icon, label]) => (
            <button key={label} onClick={() => document.getElementById('fitur').scrollIntoView({ behavior: 'smooth' })}>
              <i aria-hidden="true"><Icon /></i> {label}
            </button>
          ))}
          <button className="sim-reset" onClick={reset}>
            <RotateCcw size={17} /> Ulangi dari awal
          </button>
        </div>
      </div>
      <div className="sim-panel" key={tab}>
        <div className="sim-text">
          <span className="l-tag">{current.label}</span>
          <h3>{current.title}</h3>
          <p>{current.text}</p>
          <p className="sim-before">
            <i aria-hidden="true"><X size={20} /></i>
            <span>
              <b>Dengan nota.</b> {current.before}
            </span>
          </p>
          <p className="sim-after">
            <i aria-hidden="true"><Check size={20} /></i>
            <span>
              <b>Dengan MejaServis.</b> {current.after}
            </span>
          </p>
          <b>Yang didapat toko:</b>
          <ul className="ticks">
            {current.points.map((point) => (
              <li key={point}>
                <Check size={16} /> {point}
              </li>
            ))}
          </ul>
          <div className="sim-action">{action}</div>
        </div>
        <div className="sim-side">
          <div className="phone">
            <div className="phone-bar">
              <b className="l-tag">{current.label}</b>
              <span>Simulasi</span>
            </div>
            <div className="phone-body" aria-live="polite">
              {screens[tab]()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
