import { useContext } from 'react';
import {
  ArrowRight, BarChart3, CalendarDays, Check, CircleCheck, CircleX, ClipboardList, ClipboardPlus, Database,
  FileQuestion, HandCoins, Landmark, ListChecks, MessageCircle, MessagesSquare, PhoneCall, Plus, ReceiptText,
  ShieldCheck, ShoppingBag, Smartphone, Store, TicketX, UserCog, Wrench,
} from 'lucide-react';
import { money, waLink } from '../lib.js';
import { StoreContext } from '../ui.jsx';
import { Simulation } from './Simulation.jsx';
import '../landing.css';

const trades = ['Servis HP', 'Servis laptop', 'Servis tablet', 'Ganti layar', 'Ganti baterai', 'Jual aksesori', 'Jual HP bekas', 'Perangkat kantor'];
const facts = [
  [Smartphone, 'Cukup browser', 'Dibuka di HP, tablet, atau laptop.'],
  [Database, 'Database sendiri', 'Data toko Anda terpisah dari toko lain.'],
  [Landmark, 'Rekening Anda', 'Pelanggan membayar langsung ke toko.'],
  [Store, 'Nama toko Anda', 'Pelanggan melihat nama dan logo toko Anda.'],
];
const problems = [
  [FileQuestion, 'Nota hilang atau tidak terbaca', 'HP sudah selesai, tetapi catatan pemilik dan keluhannya tidak ketemu.'],
  [HandCoins, 'Biaya diperdebatkan saat pengambilan', 'Angka di telepon dan angka di kasir berbeda, tanpa bukti siapa yang setuju.'],
  [PhoneCall, 'Pelanggan menelepon setiap hari', 'Teknisi meletakkan obeng untuk menjawab apakah HP-nya sudah jadi.'],
  [TicketX, 'Garansi tanpa tanggal', 'Pelanggan datang lagi, dan toko tidak tahu kapan servis terakhirnya.'],
];
const answers = [
  ['Tiket bernomor', 'berisi merek, keluhan, dan foto kondisi perangkat.'],
  ['Persetujuan tertulis', 'dari HP pelanggan sebelum teknisi mulai bekerja.'],
  ['Halaman status', 'yang bisa dibuka pelanggan kapan saja.'],
  ['Garansi digital', 'dengan tanggal berakhir dan syarat klaim.'],
];
const features = [
  [ClipboardList, 'Tiket servis dan foto', 'Merek, tipe, keluhan, dan foto tersimpan di satu tiket. Pelanggan bisa membuatnya dari rumah.'],
  [ReceiptText, 'Penawaran biaya', 'Kirim rincian komponen dan ongkos kerja. Pelanggan menyetujui, menolak, atau menunggu revisi.'],
  [ListChecks, 'Tahap perbaikan', 'Tiket bergerak dari permintaan baru, diagnosis, perbaikan, sampai sudah diserahkan.'],
  [MessagesSquare, 'Pesan di dalam tiket', 'Tanya jawab dengan pelanggan menempel pada perangkatnya. Teknisi pengganti bisa membaca dari awal.'],
  [ShieldCheck, 'Garansi dan klaim', 'Garansi terbit saat perangkat diserahkan. Klaim masuk beserta alasannya, lalu toko memutuskan.'],
  [ShoppingBag, 'Toko online', 'Jual HP bekas dan aksesori dengan foto, stok, ongkir, dan pembayaran transfer.'],
  [CalendarDays, 'Jadwal teknisi', 'Jadwal yang bertabrakan ditolak. Setiap teknisi melihat tugasnya sendiri.'],
  [BarChart3, 'Laporan pemilik', 'Pendapatan servis, penjualan produk, dan kinerja teknisi ada di satu halaman.'],
  [UserCog, 'Hak akses karyawan', 'Teknisi, penjual, dan admin punya halaman berbeda. Perubahan oleh admin tercatat.'],
];
const compare = [
  ['Perangkat masuk', 'Tiket dengan foto dan nomor', 'Tulisan tangan di nota'],
  ['Persetujuan biaya', 'Tombol Setujui di HP pelanggan', 'Telepon atau chat pribadi'],
  ['Kabar perbaikan', 'Pelanggan membuka halaman status', 'Pelanggan bertanya ke teknisi'],
  ['Garansi', 'Terbit dengan tanggal berakhir', 'Kartu kertas'],
  ['Pembayaran servis', 'Tercatat per tiket', 'Dihitung dari isi laci'],
];
const included = [
  'Semua fitur di halaman ini', 'Akun untuk teknisi, penjual, dan admin', 'Database terpisah untuk toko Anda',
  'Nama, logo, dan rekening toko sendiri', 'Halaman servis dan toko online untuk pelanggan',
];
const questions = [
  ['Apakah data toko saya tercampur dengan toko lain?', 'Tidak. Setiap toko memakai database sendiri, jadi data pelanggan dan catatan keuangan Anda terpisah.'],
  ['Apakah pelanggan harus memasang aplikasi?', 'Tidak. Pelanggan membuka alamat toko Anda lewat browser di HP atau komputer.'],
  ['Bagaimana pelanggan membayar?', 'Servis dibayar tunai, transfer, atau QRIS toko Anda, lalu dicatat teknisi. Belanja produk dibayar dengan transfer ke rekening toko, lalu admin mengonfirmasi.'],
  ['Apakah bisa memakai nama dan logo toko sendiri?', 'Bisa. Nama, logo, alamat, jam buka, dan nomor WhatsApp diatur dari halaman admin.'],
  ['Apakah karyawan bisa melihat laporan keuangan?', 'Laporan toko hanya terbuka untuk admin. Teknisi melihat tugas dan pembayaran pada tiketnya.'],
];

function Heading({ first, second, children }) {
  return (
    <div className="l-head">
      <h2>
        {first} <em>{second}</em>
      </h2>
      {children && <p>{children}</p>}
    </div>
  );
}

function HeroScene() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="scene-lamp" />
      <div className="laptop">
        <div className="laptop-screen">
          <div className="laptop-top">
            <img src="/mejaservis-mark.svg" alt="" />
            <b>Tugas hari ini</b>
            <span>3 perangkat</span>
          </div>
          {[
            ['Samsung A54', 'Layar retak', 'Disetujui', 'ok'],
            ['iPhone 11', 'Baterai boros', 'Diagnosis', 'work'],
            ['Redmi Note 12', 'Tidak bisa dicas', 'Permintaan baru', 'wait'],
          ].map(([name, issue, status, tone]) => (
            <div className="laptop-row" key={name}>
              <i>
                <Smartphone size={18} />
              </i>
              <span>
                <b>{name}</b>
                {issue}
              </span>
              <em className={`tone-${tone}`}>{status}</em>
            </div>
          ))}
        </div>
        <div className="laptop-base" />
      </div>
      <div className="hero-phone">
        <span>Rincian biaya</span>
        <b>Samsung A54</b>
        <dl>
          <div>
            <dt>Layar</dt>
            <dd>{money(500000)}</dd>
          </div>
          <div>
            <dt>Pengerjaan</dt>
            <dd>{money(150000)}</dd>
          </div>
        </dl>
        <strong>{money(650000)}</strong>
        <div className="hero-phone-button">
          <Check size={17} /> Setujui
        </div>
      </div>
      <div className="hero-note">
        <CircleCheck size={22} />
        <span>
          <b>Biaya disetujui</b>
          Perbaikan boleh dimulai
        </span>
      </div>
      <svg className="scene-tools" viewBox="0 0 220 120" fill="none">
        <path d="M14 92 96 60" stroke="#d9c7c2" strokeWidth="5" strokeLinecap="round" />
        <path d="M92 53q-5 3-3 9l4 9q3 6 9 3l70-28q9-4 5-13l-3-7q-4-9-13-5z" fill="#ed5b40" />
        <path d="m112 58 52-21M116 66l52-21" stroke="#982a13" strokeWidth="3" strokeLinecap="round" />
        <circle cx="188" cy="94" r="7" stroke="#d9c7c2" strokeWidth="4" />
        <circle cx="160" cy="104" r="5" stroke="#d9c7c2" strokeWidth="4" />
        <path d="M184 94h8M157 104h6" stroke="#d9c7c2" strokeWidth="2.5" />
      </svg>
    </div>
  );
}

export function Landing({ onDemo }) {
  const store = useContext(StoreContext);
  const wa = store.contactPhone && waLink(store.contactPhone, 'Halo, saya ingin memakai MejaServis untuk toko servis saya.');
  const goTo = (id) => document.getElementById(id).scrollIntoView({ behavior: 'smooth' });
  const demo = (className) => (
    <button className={`btn btn-large ${className}`} onClick={onDemo}>
      Lihat contoh toko
    </button>
  );
  const ask = (className) =>
    wa ? (
      <a className={`btn btn-large ${className}`} href={wa}>
        <MessageCircle size={20} /> Tanya lewat WhatsApp
      </a>
    ) : (
      demo(className)
    );
  return (
    <div className="landing">
      <section className="l-hero">
        <div className="wrap">
          <h1>
            Servis HP tercatat <em>dari masuk sampai garansi</em>
          </h1>
          <p>
            Aplikasi untuk toko servis HP dan laptop. Pelanggan menyetujui biaya dan melihat tahap perbaikan dari
            HP-nya sendiri.
          </p>
          <div className="actions">
            <button className="btn btn-large l-solid" onClick={() => goTo('simulasi')}>
              Coba simulasinya <ArrowRight size={20} />
            </button>
            {demo('l-ghost')}
          </div>
        </div>
        <HeroScene />
      </section>

      <div className="ticker">
        <div>
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1 || undefined}>
              {trades.map((name) => (
                <li key={name}>
                  <Wrench size={17} /> {name}
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>

      <section className="l-section l-tinted" id="simulasi">
        <div className="wrap">
          <Heading first="Tekan menunya," second="selesaikan satu servis">
            Contoh ini memakai urutan kerja yang sama dengan aplikasinya. Tidak ada data yang disimpan.
          </Heading>
          <Simulation action={<div className="actions">{demo('btn-primary')}</div>} />
        </div>
      </section>

      <section className="l-section">
        <div className="wrap">
          <Heading first="Toko Anda" second="memegang data dan uangnya" />
          <ul className="facts-row">
            {facts.map(([Icon, title, text]) => (
              <li key={title}>
                <Icon size={30} />
                <b>{title}</b>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="l-section l-night">
        <div className="wrap pain">
          <div>
            <h2>
              Servis ramai, <em>catatannya tercecer</em>
            </h2>
            <ul>
              {problems.map(([Icon, title, text]) => (
                <li key={title}>
                  <Icon size={24} />
                  <span>
                    <b>{title}</b>
                    {text}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="cure">
            <img src="/mejaservis-mark.svg" alt="" />
            <h3>Satu tiket untuk setiap perangkat</h3>
            <p>Pemilik toko, teknisi, dan pelanggan membuka catatan yang sama.</p>
            <ul>
              {answers.map(([title, text]) => (
                <li key={title}>
                  <CircleCheck size={22} />
                  <span>
                    <b>{title}</b> {text}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="l-section" id="fitur">
        <div className="wrap">
          <Heading first="Fitur untuk meja depan," second="meja teknisi, dan pemilik toko" />
          <ul className="feature-grid">
            {features.map(([Icon, title, text]) => (
              <li key={title}>
                <i>
                  <Icon size={26} />
                </i>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="l-section l-tinted" id="cara-kerja">
        <div className="wrap">
          <Heading first="Tiga langkah" second="sampai servis pertama" />
          <ol className="how">
            <li>
              <div>
                <span className="how-number">1</span>
                <h3>Isi profil toko</h3>
                <p>Masukkan nama, logo, alamat, jam buka, dan rekening. Pelanggan langsung melihatnya di halaman depan toko Anda.</p>
              </div>
              <div className="how-art how-profile" aria-hidden="true">
                <Store size={42} />
                <b>Nama toko Anda</b>
                <span>Buka Senin sampai Sabtu</span>
              </div>
            </li>
            <li>
              <div>
                <span className="how-number">2</span>
                <h3>Daftarkan teknisi dan harga acuan</h3>
                <p>Teknisi membuat akun, lalu admin menyetujuinya. Kisaran harga membantu pelanggan memperkirakan biaya sebelum datang.</p>
              </div>
              <div className="how-art" aria-hidden="true">
                <dl>
                  <div>
                    <dt>Ganti layar</dt>
                    <dd>{money(350000)}</dd>
                  </div>
                  <div>
                    <dt>Ganti baterai</dt>
                    <dd>{money(180000)}</dd>
                  </div>
                  <div>
                    <dt>Servis konektor</dt>
                    <dd>{money(120000)}</dd>
                  </div>
                </dl>
              </div>
            </li>
            <li>
              <div>
                <span className="how-number">3</span>
                <h3>Terima perangkat pertama</h3>
                <p>Buat tiketnya, kirim biaya, lalu mulai bekerja setelah pelanggan setuju.</p>
              </div>
              <div className="how-art how-profile" aria-hidden="true">
                <ClipboardPlus size={42} />
                <b>Tiket MS-001</b>
                <span>Menunggu persetujuan biaya</span>
              </div>
            </li>
          </ol>
        </div>
      </section>

      <section className="l-section l-night">
        <div className="wrap">
          <Heading first="MejaServis" second="dibanding nota dan chat" />
          <table className="versus">
            <thead>
              <tr>
                <th scope="col">Pekerjaan</th>
                <th scope="col">MejaServis</th>
                <th scope="col">Nota dan chat</th>
              </tr>
            </thead>
            <tbody>
              {compare.map(([topic, after, before]) => (
                <tr key={topic}>
                  <th scope="row">{topic}</th>
                  <td>
                    <span>
                      <CircleCheck size={20} aria-label="MejaServis" /> {after}
                    </span>
                  </td>
                  <td>
                    <span>
                      <CircleX size={20} aria-label="Nota dan chat" /> {before}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="l-section" id="paket">
        <div className="wrap">
          <Heading first="Satu paket" second="untuk satu toko" />
          <div className="plan">
            <div>
              <h3>Langganan bulanan</h3>
              <p>
                {wa
                  ? 'Tanyakan harga per bulan lewat WhatsApp. Ceritakan juga jumlah teknisi dan servis harian Anda.'
                  : 'Harga per bulan belum diumumkan. Sementara itu, semua halamannya bisa dicoba di contoh toko.'}
              </p>
              {ask('l-white')}
            </div>
            <ul className="ticks">
              {included.map((item) => (
                <li key={item}>
                  <Check size={16} /> {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="l-section l-tinted" id="tanya">
        <div className="wrap">
          <Heading first="Pertanyaan" second="dari pemilik toko" />
          <div className="faq">
            {questions.map(([question, answer]) => (
              <details key={question}>
                <summary>
                  {question}
                  <i>
                    <Plus size={20} />
                  </i>
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="l-close">
        <div className="wrap">
          <h2>Coba dengan satu HP yang masuk hari ini</h2>
          <p>Buka contoh toko sebagai admin, teknisi, atau pelanggan.</p>
          <div className="actions">
            {demo('l-white')}
            {wa ? (
              ask('l-ghost')
            ) : (
              <button className="btn btn-large l-ghost" onClick={() => goTo('simulasi')}>
                Ulangi simulasi
              </button>
            )}
          </div>
        </div>
      </section>
      {wa && (
        <a className="wa-float" href={wa} aria-label="Tanya lewat WhatsApp">
          <MessageCircle size={30} />
        </a>
      )}
    </div>
  );
}
