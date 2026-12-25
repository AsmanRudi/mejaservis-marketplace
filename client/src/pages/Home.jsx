import { useContext, useRef } from 'react';
import { ArrowRight, MessageCircle, Wrench } from 'lucide-react';
import { deviceTypes, money, waLink } from '../lib.js';
import { ProductCard } from './Shop.jsx';
import { StoreContext } from '../ui.jsx';
import { Simulation } from './Simulation.jsx';

export function StoreHome({ products, categories, technicians, onStart, onShop, onProduct, onAdd }) {
  const store = useContext(StoreContext);
  return (
    <>
      <section className="hero">
        <div className="wrap hero-copy">
          <h1>Servis HP dan laptop, biayanya Anda setujui dulu.</h1>
          <p>
            Ceritakan kerusakannya. Teknisi {store.storeName || 'kami'} memeriksa dan mengirim rincian biaya.
            Perbaikan baru dimulai setelah Anda setuju.
          </p>
          <div className="actions">
            <button className="btn btn-ink btn-large" onClick={onStart}>
              Buat permintaan servis <ArrowRight size={20} />
            </button>
            {store.contactPhone && (
              <a className="btn btn-large btn-on-coral" href={waLink(store.contactPhone)}>
                <MessageCircle size={20} /> Tanya lewat WhatsApp
              </a>
            )}
          </div>
        </div>
      </section>
      {categories.length > 0 && (
        <section className="wrap section">
          <h2>Kisaran biaya servis</h2>
          <p className="lead">Harga pasti ada di penawaran teknisi setelah perangkat diperiksa.</p>
          <div className="price-list">
            {categories.map((c) => (
              <div key={c._id}>
                <span>
                  <b>{c.name}</b>
                  <small>
                    {c.description}. {deviceTypes[c.deviceType] || 'HP dan laptop'}, garansi minimal{' '}
                    {c.warrantyMinimumDays} hari.
                  </small>
                </span>
                <strong>
                  {money(c.minPrice)} sampai {money(c.maxPrice)}
                </strong>
              </div>
            ))}
          </div>
        </section>
      )}
      {technicians.length > 0 && (
        <section className="wrap section">
          <h2>Teknisi yang siap membantu</h2>
          <div className="people">
            {technicians.slice(0, 6).map((t) => (
              <div key={t._id}>
                <Wrench size={22} />
                <span>
                  <b>{t.user?.name || 'Teknisi'}</b>
                  <small>{t.skills?.join(', ')}</small>
                  {t.reviewCount > 0 && (
                    <small>
                      Nilai {t.rating} dari {t.reviewCount} ulasan
                    </small>
                  )}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
      {products.length > 0 && (
        <section className="wrap section">
          <div className="section-head">
            <h2>Perangkat dan aksesori</h2>
            <button className="link" onClick={onShop}>
              Lihat semua <ArrowRight size={18} />
            </button>
          </div>
          <div className="product-grid">
            {products.slice(0, 4).map((p) => (
              <ProductCard key={p._id} product={p} onClick={() => onProduct(p)} onAdd={() => onAdd(p)} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}

const compare = [
  ['Perangkat masuk', 'Ditulis di nota, tulisannya sering sulit dibaca.', 'Tiket berisi merek, keluhan, foto, dan nomor yang bisa dicari.'],
  ['Biaya', 'Disampaikan lewat telepon, lalu diperdebatkan saat diambil.', 'Rincian tertulis. Pelanggan menekan Setujui sebelum dikerjakan.'],
  ['Kabar', 'Pelanggan bertanya terus, teknisi berhenti kerja untuk membalas.', 'Pelanggan melihat sendiri tahap servisnya.'],
  ['Garansi', 'Kertas hilang, tanggalnya tidak jelas.', 'Garansi terbit otomatis dengan tanggal berakhir dan syaratnya.'],
  ['Uang masuk', 'Dihitung ulang dari laci dan ingatan.', 'Setiap pembayaran servis dan penjualan tercatat.'],
];
const features = [
  [
    'Pemilik toko',
    ['Laporan servis, penjualan, dan kinerja teknisi', 'Nama, logo, kontak, dan rekening toko sendiri', 'Pengaturan harga acuan, garansi, dan hak akses', 'Catatan siapa mengubah apa'],
  ],
  [
    'Teknisi',
    ['Daftar tugas dan jadwal tanpa bentrok', 'Penawaran biaya dan revisinya', 'Percakapan dan foto di tiket yang sama', 'Catatan pembayaran saat perangkat diambil'],
  ],
  [
    'Pelanggan',
    ['Kirim keluhan dan foto dari HP', 'Setujui atau tolak biaya', 'Pantau tahap servis dan pesanan', 'Simpan dan klaim garansi'],
  ],
];
const questions = [
  ['Apakah data toko saya tercampur dengan toko lain?', 'Tidak. Setiap toko memakai database sendiri, jadi pelanggan dan catatan keuangan Anda terpisah dari toko lain.'],
  ['Apakah pelanggan harus memasang aplikasi?', 'Tidak. MejaServis dibuka lewat browser di HP atau komputer.'],
  ['Bagaimana pelanggan membayar?', 'Untuk servis: tunai, transfer, atau QRIS toko Anda, lalu dicatat teknisi. Untuk belanja produk: transfer ke rekening toko, lalu admin mengonfirmasi. Uangnya langsung ke rekening Anda.'],
  ['Apakah bisa memakai nama dan logo toko sendiri?', 'Bisa. Nama, logo, alamat, jam buka, dan nomor WhatsApp diatur dari halaman admin.'],
  ['Berapa biayanya?', 'Langganan bulanan per toko. Tanyakan harganya langsung kepada kami.'],
];

export function Landing({ onDemo }) {
  const store = useContext(StoreContext);
  const simulation = useRef(null);
  const contact = store.contactPhone ? (
    <a
      className="btn btn-large btn-on-coral"
      href={waLink(store.contactPhone, 'Halo, saya ingin memakai MejaServis untuk toko servis saya.')}
    >
      <MessageCircle size={20} /> Tanya lewat WhatsApp
    </a>
  ) : (
    <button className="btn btn-large btn-on-coral" onClick={onDemo}>
      Lihat contoh toko
    </button>
  );
  return (
    <>
      <section className="hero hero-landing">
        <div className="wrap hero-copy">
          <h1>Pelanggan tahu kabar servisnya tanpa harus bertanya.</h1>
          <p>
            MejaServis mencatat perangkat masuk, mengirim rincian biaya untuk disetujui, dan
            menerbitkan garansi. Satu aplikasi untuk toko servis HP dan laptop Anda.
          </p>
          <div className="actions">
            <button
              className="btn btn-ink btn-large"
              onClick={() => simulation.current.scrollIntoView({ behavior: 'smooth' })}
            >
              Coba simulasinya <ArrowRight size={20} />
            </button>
            {contact}
          </div>
        </div>
      </section>
      <div className="wrap" id="simulasi" ref={simulation}>
        <Simulation />
      </div>
      <section className="wrap section">
        <h2>Yang berubah di toko Anda</h2>
        <table className="compare">
          <thead>
            <tr>
              <td />
              <th scope="col">Dengan nota dan chat</th>
              <th scope="col">Dengan MejaServis</th>
            </tr>
          </thead>
          <tbody>
            {compare.map(([topic, before, after]) => (
              <tr key={topic}>
                <th scope="row">{topic}</th>
                <td data-label="Dengan nota dan chat">{before}</td>
                <td data-label="Dengan MejaServis">{after}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="band" id="fitur">
        <div className="wrap section">
          <h2>Setiap orang mendapat halaman yang ia perlukan</h2>
          <div className="features">
            {features.map(([who, items]) => (
              <div key={who}>
                <h3>{who}</h3>
                <ul>
                  {items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>
      <section className="wrap section faq" id="tanya">
        <h2>Pertanyaan yang sering muncul</h2>
        <div>
          {questions.map(([question, answer]) => (
            <details key={question}>
              <summary>{question}</summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="hero hero-closing">
        <div className="wrap">
          <h2>Coba dengan servis yang masuk hari ini.</h2>
          <div className="actions">{contact}</div>
        </div>
      </section>
    </>
  );
}
