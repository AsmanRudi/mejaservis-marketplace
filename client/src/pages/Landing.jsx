import { ArrowRight, Check, MessageCircle, Plus, X } from 'lucide-react';
import { AppWindow, BarChart3, BatteryCharging, Building2, CalendarDays, CalendarX, Camera, CircleCheck, CircleDollarSign, CircleHelp, ClipboardList, ClipboardPlus, FileX, Globe, Headphones, Laptop, LayoutGrid, LockKeyhole, MessageSquare, Package, PhoneCall, Pointer, ReceiptText, Route, Scale, ShieldCheck, ShoppingBag, ShoppingCart, Smartphone, Store, Tablet, TriangleAlert, User, UserCog, Users, Wrench, Gift } from '../icons.jsx';
import { useState } from 'react';
import { billings, money, planNames, planPrice, providerPhone, waLink } from '../lib.js';
import { CatTechnician } from '../CatTechnician.jsx';
import { Simulation } from './Simulation.jsx';
import '../landing.css';

const trades = [
  [Smartphone, 'Servis HP'], [Laptop, 'Servis laptop'], [Tablet, 'Servis tablet'], [AppWindow, 'Ganti layar'],
  [BatteryCharging, 'Ganti baterai'], [Headphones, 'Jual aksesori'], [ShoppingBag, 'Jual HP bekas'], [Building2, 'Perangkat kantor'],
];
const benefits = [
  [Smartphone, 'Pesan dan pantau dari HP', 'Pelanggan melihat sendiri tahap servisnya, jadi toko tidak terus ditanya "sudah jadi belum?".', 'Semua paket'],
  [ShieldCheck, 'Bukti kalau ada komplain', 'Biaya disetujui pelanggan, kondisi HP ditandatangani, dan garansi tercatat.', 'Semua paket'],
  [Store, 'Website toko sendiri', 'Pelanggan melihat nama dan logo toko Anda, lengkap dengan barang yang dijual.', 'Semua paket'],
  [CircleDollarSign, 'Untung tiap servis kelihatan', 'Biaya dikurangi modal suku cadang. Stok dan komisi teknisi ikut terhitung.', 'Paket Lengkap'],
];
const problems = [
  [FileX, 'Nota hilang atau tidak terbaca', 'HP sudah selesai, tetapi catatan pemilik dan keluhannya tidak ketemu.'],
  [CircleDollarSign, 'Biaya diperdebatkan saat pengambilan', 'Angka di telepon dan angka di kasir berbeda, tanpa bukti siapa yang setuju.'],
  [PhoneCall, 'Pelanggan menelepon setiap hari', 'Teknisi meletakkan obeng untuk menjawab apakah HP-nya sudah jadi.'],
  [CalendarX, 'Garansi tanpa tanggal', 'Pelanggan datang lagi, dan toko tidak tahu kapan servis terakhirnya.'],
];
const answers = [
  ['Tiket bernomor', 'berisi merek, keluhan, dan foto kondisi perangkat.'],
  ['Persetujuan tertulis', 'dari HP pelanggan sebelum teknisi mulai bekerja.'],
  ['Halaman status', 'yang bisa dibuka pelanggan kapan saja.'],
  ['Garansi digital', 'dengan tanggal berakhir dan syarat klaim.'],
];
const features = [
  [Camera, 'Tiket servis dan foto', 'Merek, tipe, keluhan, dan foto tersimpan di satu tiket. Pelanggan bisa membuatnya dari rumah.'],
  [ReceiptText, 'Penawaran biaya', 'Kirim rincian komponen dan ongkos kerja. Pelanggan menyetujui, menolak, atau menunggu revisi.'],
  [Wrench, 'Cek status lewat QR', 'Pelanggan memindai QR di nota atau membuka tautan, lalu melihat tahap perbaikannya tanpa akun.'],
  [MessageSquare, 'Pesan di dalam tiket', 'Tanya jawab dengan pelanggan menempel pada perangkatnya. Teknisi pengganti bisa membaca dari awal.'],
  [ShieldCheck, 'Garansi dan klaim', 'Garansi terbit saat perangkat diserahkan. Klaim masuk beserta alasannya, lalu toko memutuskan.'],
  [ShoppingCart, 'Toko online', 'Jual HP bekas dan aksesori dengan foto, stok, ongkir, dan pembayaran transfer.'],
  [CalendarDays, 'Jadwal teknisi', 'Jadwal yang bertabrakan ditolak. Setiap teknisi melihat tugasnya sendiri.'],
  [BarChart3, 'Laporan pemilik', 'Pendapatan servis, penjualan produk, dan kinerja teknisi ada di satu halaman.'],
  [LockKeyhole, 'Hak akses karyawan', 'Teknisi, penjual, dan admin punya halaman berbeda. Perubahan oleh admin tercatat.'],
];
const steps = [
  [Store, 'Isi profil toko', 'Masukkan nama, logo, alamat, jam buka, dan rekening. Pelanggan langsung melihatnya di halaman depan toko Anda.'],
  [UserCog, 'Daftarkan teknisi dan harga acuan', 'Pemilik menambahkan karyawan dari menu Karyawan. Kisaran harga membantu pelanggan memperkirakan biaya sebelum datang.'],
  [ClipboardPlus, 'Terima perangkat pertama', 'Buat tiketnya, kirim biaya, lalu mulai bekerja setelah pelanggan setuju.'],
];
const views = [
  [Wrench, 'Teknisi', 'Meja servis', 'Daftar tugas hari ini, keluhan, foto perangkat, dan pesan pelanggan. Biaya dikirim dari tiket yang sama.'],
  [Store, 'Pemilik toko', 'Ruang admin', 'Pendapatan servis, penjualan produk, kinerja teknisi, dan klaim garansi yang menunggu jawaban.'],
  [User, 'Pelanggan', 'HP sendiri', 'Rincian biaya untuk disetujui, tahap perbaikan, dan kartu garansi setelah perangkat diambil.'],
];
const compare = [
  ['Perangkat masuk', 'Tiket dengan foto dan nomor', 'Tulisan tangan di nota'],
  ['Persetujuan biaya', 'Tombol Setujui di HP pelanggan', 'Telepon atau chat pribadi'],
  ['Kabar perbaikan', 'Pelanggan memindai QR di nota', 'Pelanggan bertanya ke teknisi'],
  ['Garansi', 'Terbit dengan tanggal berakhir', 'Kartu kertas'],
  ['Pembayaran servis', 'Tercatat per tiket', 'Dihitung dari isi laci'],
];
const plans = [
  {
    id: 'basic',
    badge: 'Untuk mulai rapi',
    text: 'Pelanggan tenang dan toko punya bukti.',
    yes: [
      ['Pesan dan pantau dari HP', 'Pelanggan memindai QR di nota, dan pesan WhatsApp siap kirim di tiap tahap'],
      ['Bukti kalau ada komplain', 'Persetujuan biaya, kondisi HP bertanda tangan, dan garansi'],
      ['Website toko sendiri', 'Nama dan logo Anda, plus jual HP dan aksesori'],
      ['Nota printer thermal', 'Kertas 58 atau 80 mm'],
      ['2 karyawan', 'Selain pemilik'],
    ],
    no: ['Untung tiap servis, kas, dan stok suku cadang', 'Komisi teknisi, uang muka, dan foto kondisi', 'Website tanpa iklan MejaServis'],
  },
  {
    id: 'full',
    badge: 'Disarankan',
    text: 'Semua itu, ditambah untung yang kelihatan.',
    yes: [
      ['Semua isi paket Dasar'],
      ['Untung tiap servis kelihatan', 'Biaya dikurangi modal suku cadang, dengan kas yang bisa diunduh ke Excel'],
      ['Stok suku cadang', 'Berkurang saat dipakai dan mengingatkan saat hampir habis'],
      ['Komisi teknisi', 'Terhitung dari servis yang sudah lunas'],
      ['Bukti lebih kuat', 'Foto kondisi HP saat diterima'],
      ['Uang muka', 'Langsung memotong tagihan pelanggan'],
      ['Karyawan tanpa batas', 'Website toko juga tanpa iklan MejaServis'],
    ],
    no: [],
  },
];
// Dibulatkan ke atas, jadi harga yang tertulis tidak pernah lebih murah dari sebenarnya.
const roundUp = (value, step) => Math.ceil(value / step) * step;
const questions = [
  ['Apakah data toko saya tercampur dengan toko lain?', 'Tidak. Setiap toko memakai database sendiri, jadi data pelanggan dan catatan keuangan Anda terpisah.'],
  ['Bagaimana membayar sewanya?', 'Pilih per bulan, 6 bulan dengan bayar 5 bulan, atau setahun dengan bayar 10 bulan. Tagihannya terbit sendiri di menu Tagihan sewa. Anda transfer, lalu kami tandai lunas setelah uangnya masuk.'],
  ['Bagaimana coba gratisnya?', 'Semua fitur paket Lengkap terbuka selama 1 hari sejak toko Anda aktif. Setelah itu berlaku paket yang Anda pilih dan tagihan pertama terbit.'],
  ['Apa yang terjadi kalau pindah dari Lengkap ke Dasar?', 'Suku cadang, kas, dan fitur Lengkap lainnya ditutup, tetapi catatannya tetap tersimpan dan terbuka lagi saat Anda kembali ke Lengkap.'],
  ['Apa yang terlihat di tautan status servis?', 'Hanya merek dan tipe perangkat, nomor tiket, tahap servis, dan masa garansi. Nama, nomor HP, biaya, foto, dan tanda tangan tidak ditampilkan.'],
  ['Apakah pesan WhatsApp terkirim sendiri?', 'Tidak. Teksnya sudah disiapkan sesuai tahap servis, lalu petugas toko menekan kirim di WhatsApp.'],
  ['Apakah pelanggan harus memasang aplikasi?', 'Tidak. Pelanggan membuka alamat toko Anda lewat browser di HP atau komputer.'],
  ['Bagaimana pelanggan membayar?', 'Servis dibayar tunai, transfer, atau QRIS toko Anda, lalu dicatat teknisi. Belanja produk dibayar dengan transfer ke rekening toko, lalu admin mengonfirmasi.'],
  ['Apakah bisa memakai nama dan logo toko sendiri?', 'Bisa. Nama, logo, alamat, jam buka, dan nomor WhatsApp diatur dari halaman admin.'],
  ['Apakah karyawan bisa melihat laporan keuangan?', 'Laporan toko hanya terbuka untuk admin. Teknisi melihat tugas dan pembayaran pada tiketnya.'],
];

function Heading({ icon: Icon, label, first, second, children }) {
  return (
    <div className="l-head">
      <span className="l-tag">
        <i aria-hidden="true"><Icon /></i> {label}
      </span>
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
      <CatTechnician />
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
    </div>
  );
}

export function Landing({ prices, onSignup, onDemo }) {
  const [billing, setBilling] = useState('month');
  const { months, paid, label } = billings[billing];
  const wa = waLink(providerPhone, 'Halo, saya ingin memakai MejaServis untuk toko servis saya.');
  const goTo = (id) => document.getElementById(id).scrollIntoView({ behavior: 'smooth' });
  const demo = (className) => (
    <button className={`btn btn-large ${className}`} onClick={() => (onSignup || onDemo)()}>
      {onSignup ? 'Daftarkan toko' : 'Lihat contoh toko'}
    </button>
  );
  const ask = (className) => (
    <a className={`btn btn-large ${className}`} href={wa}>
      <MessageCircle size={20} /> Tanya lewat WhatsApp
    </a>
  );
  return (
    <div className="landing">
      <section className="l-hero">
        <div className="wrap">
          <span className="l-tag l-tag-dark">
            <i className="dot" /> Untuk toko servis HP dan laptop
          </span>
          <h1>
            Pelanggan tenang,
            <br /> toko aman dari komplain, <em>untung kelihatan.</em>
          </h1>
          <p>
            Pelanggan memantau servis dari HP-nya. Toko memegang bukti biaya, kondisi, dan garansi.
          </p>
          <div className="actions">
            {onSignup ? (
              <button className="hero-trial" onClick={() => onSignup({ plan: 'full', billing })}>
                <Gift size={44} />
                <span>
                  <b>Coba gratis 1 hari</b>
                  Semua fitur paket Lengkap, sejak toko Anda aktif
                </span>
                <ArrowRight size={22} />
              </button>
            ) : (
              demo('btn-primary')
            )}
            <button className="btn btn-large l-ghost" onClick={() => goTo('simulasi')}>
              Coba simulasi
            </button>
          </div>
        </div>
        <HeroScene />
      </section>

      <div className="wrap offers">
        <div>
          <i>
            <ClipboardList size={24} />
          </i>
          <span>
            <b>{onSignup ? 'Daftarkan toko' : 'Contoh toko'}</b>
            {onSignup ? `Mulai ${money(prices.basic)} per bulan, 1 hari pertama gratis` : 'Masuk sebagai admin, teknisi, atau pelanggan'}
          </span>
          <button className="btn btn-primary" onClick={() => (onSignup || onDemo)()}>
            {onSignup ? 'Daftar' : 'Buka contoh'}
          </button>
        </div>
        <div>
          <i>
            <Globe size={24} />
          </i>
          <span>
            <b>Tanpa pasang aplikasi</b>
            Dibuka lewat browser di HP atau laptop
          </span>
          <button className="btn" onClick={() => goTo('cara-kerja')}>
            Cara kerja
          </button>
        </div>
      </div>

      <div className="ticker">
        <div>
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1 || undefined}>
              {trades.map(([Icon, name]) => (
                <li key={name}>
                  <i aria-hidden="true"><Icon /></i> {name}
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>

      <section className="l-section" id="manfaat">
        <div className="wrap">
          <Heading icon={CircleCheck} label="Manfaat" first="Empat hal yang berubah" second="di toko Anda" />
          <ul className="facts-row">
            {benefits.map(([Icon, title, text, plan]) => (
              <li key={title}>
                <i aria-hidden="true"><Icon /></i>
                <h3>{title}</h3>
                <span>{text}</span>
                <button className="link" onClick={() => goTo('paket')}>
                  {plan}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="l-section l-tinted" id="simulasi">
        <div className="wrap">
          <Heading icon={Pointer} label="Coba sendiri" first="Tekan tombol menunya," second="selesaikan satu servis">
            Contoh ini memakai urutan kerja yang sama dengan aplikasinya. Tidak ada data yang disimpan.
          </Heading>
          <Simulation action={demo('btn-primary')} />
        </div>
      </section>

      <section className="l-section l-night">
        <div className="wrap pain">
          <div>
            <span className="l-tag l-tag-dark">
              <i aria-hidden="true"><TriangleAlert /></i> Masalah di toko servis
            </span>
            <h2>
              Servis ramai, <em>catatannya tercecer</em>
            </h2>
            <ul>
              {problems.map(([Icon, title, text]) => (
                <li key={title}>
                  <i aria-hidden="true"><Icon /></i>
                  <span>
                    <b>{title}:</b> {text}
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
                  <Check size={20} />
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
          <Heading icon={LayoutGrid} label="Fitur lengkap" first="Fitur untuk meja depan," second="meja teknisi, dan pemilik toko" />
          <ul className="feature-grid">
            {features.map(([Icon, title, text]) => (
              <li key={title}>
                <i aria-hidden="true"><Icon /></i>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="l-section l-tinted" id="cara-kerja">
        <div className="wrap">
          <Heading icon={Route} label="Cara kerja" first="Tiga langkah" second="sampai servis pertama" />
          <ol className="how">
            {steps.map(([Icon, title, text], i) => (
              <li key={title}>
                <div>
                  <span className="how-number" aria-hidden="true">
                    0{i + 1}
                  </span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
                <div className="how-art" aria-hidden="true">
                  <Icon />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="l-section">
        <div className="wrap">
          <Heading icon={Users} label="Tiga tampilan" first="Satu tiket" second="dibuka dari tiga sisi" />
          <ul className="views">
            {views.map(([Icon, who, where, text]) => (
              <li key={who}>
                <p>{text}</p>
                <i aria-hidden="true"><Icon /></i>
                <span>
                  <b>{who}</b>
                  {where}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="l-section l-night l-versus">
        <div className="wrap">
          <Heading icon={Scale} label="Perbandingan" first="MejaServis" second="dan nota kertas" />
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
                      <i aria-hidden="true"><Check /></i> {after}
                    </span>
                  </td>
                  <td>
                    <span>
                      <i aria-hidden="true"><X /></i> {before}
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
          <Heading icon={Package} label="Paket" first="Pilih paket" second="sesuai besar toko Anda">
            Di kedua paket, pelanggan bisa memesan servis dan mengecek statusnya dari HP sendiri.
          </Heading>
          <div className="plan-switch" role="group" aria-label="Lama sewa">
            {Object.entries(billings).map(([id, b]) => (
              <button key={id} aria-pressed={billing === id} onClick={() => setBilling(id)}>
                {b.label} {b.paid < b.months && <em>Gratis {b.months - b.paid} bulan</em>}
              </button>
            ))}
          </div>
          <div className="plans">
            {plans.map(({ id, badge, text, yes, no }) => (
              <div className={`plan plan-${id}`} key={id}>
                <span className="plan-badge">{badge}</span>
                <h3>Paket {planNames[id]}</h3>
                <p>{text}</p>
                <strong>
                  {months > 1 && <small>setara</small>} {money(roundUp(planPrice(prices, id, billing) / months, 1000))} <small>per bulan</small>
                </strong>
                <div className="plan-save">
                  {months > 1 ? (
                    <>
                      <p>
                        Dibayar <b>{money(planPrice(prices, id, billing))}</b> untuk {label}
                      </p>
                      <p>
                        <s>{money(prices[id] * months)}</s> <b className="plan-cut">Hemat {money(prices[id] * (months - paid))}</b>
                      </p>
                    </>
                  ) : (
                    <>
                      <p>Sekitar {money(roundUp(prices[id] / 30, 100))} per hari untuk satu toko</p>
                      <p>{id === 'full' ? `Tambah ${money(prices.full - prices.basic)} per bulan, untung tiap servis kelihatan` : 'Tanpa biaya per transaksi'}</p>
                    </>
                  )}
                </div>
                <button className={`btn btn-large btn-full ${id === 'full' ? 'btn-primary' : 'l-dark'}`} onClick={() => (onSignup || onDemo)({ plan: id, billing })}>
                  {onSignup ? `Pilih ${planNames[id]}` : 'Lihat contoh toko'}
                </button>
                <ul>
                  {yes.map(([title, detail]) => (
                    <li key={title}>
                      <Check size={20} />
                      <span>
                        {title}
                        {detail && <small>{detail}</small>}
                      </span>
                    </li>
                  ))}
                  {no.map((item) => (
                    <li className="plan-no" key={item}>
                      <X size={20} role="img" aria-label="Tidak termasuk" /> {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="trial">
            <Gift size={64} />
            <div>
              <h3>Coba paket Lengkap gratis 1 hari</h3>
              <p>Dihitung sejak toko Anda aktif, jadi waktunya tidak habis saat tokonya masih kami siapkan.</p>
            </div>
            <button className="btn btn-large l-dark" onClick={() => (onSignup || onDemo)({ plan: 'full', billing })}>
              {onSignup ? 'Coba gratis' : 'Lihat contoh toko'}
            </button>
          </div>
        </div>
      </section>

      <section className="l-section l-tinted" id="tanya">
        <div className="wrap">
          <Heading icon={CircleHelp} label="Tanya jawab" first="Pertanyaan" second="dari pemilik toko" />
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
          <img src="/mejaservis-mark.svg" alt="" />
          <h2>Coba dengan satu HP yang masuk hari ini</h2>
          <p>{onSignup ? 'Daftarkan toko Anda, lalu catat HP itu sebagai tiket pertama.' : 'Buka contoh toko sebagai admin, teknisi, atau pelanggan.'}</p>
          <div className="actions">
            {demo('l-dark')}
            {ask('l-white')}
          </div>
        </div>
      </section>
      <a className="wa-float" href={wa} aria-label="Tanya lewat WhatsApp">
        <MessageCircle size={30} />
      </a>
    </div>
  );
}
