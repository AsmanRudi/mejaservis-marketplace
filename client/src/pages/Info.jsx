import { MessageCircle } from 'lucide-react';
import { Clock3, Mail, MapPin } from '../icons.jsx';
import { useContext } from 'react';
import { providerPhone, waLink } from '../lib.js';
import { PageTitle, StoreContext } from '../ui.jsx';

export function InfoPage({ page, policies = {} }) {
  const store = useContext(StoreContext);
  const name = store.storeName || 'MejaServis';
  if (page === 'contact') return <Contact store={store} name={name} />;
  if (page === 'terms')
    return (
      <article className="page prose">
        <PageTitle title="Ketentuan layanan" description={`Berlaku untuk layanan ${name}.`} />
        <h2>Servis perangkat</h2>
        <p>
          Kisaran harga di situs ini adalah perkiraan. Biaya pasti ada pada penawaran teknisi, dan
          perbaikan berbayar baru dimulai setelah Anda menyetujuinya. Cadangkan data Anda sebelum
          menyerahkan perangkat.
        </p>
        <h2>Pembatalan</h2>
        <p>
          {policies.cancellationPolicy ||
            'Permintaan servis dapat dibatalkan selama diagnosis belum dimulai.'}
        </p>
        <h2>Garansi</h2>
        <p>
          Lama dan syarat garansi mengikuti penawaran yang Anda setujui. Garansi dihitung sejak
          perangkat diserahkan.
        </p>
        <h2>Pembelian, retur, dan pengembalian dana</h2>
        <p>
          Pesanan diproses setelah pembayaran diterima. Pesanan yang belum dibayar dapat Anda
          batalkan. {policies.returnPolicy}
        </p>
        <p>
          Retur dapat diajukan dalam {policies.returnWindowDays || 7} hari sejak barang diterima.{' '}
          {policies.refundPolicy}
        </p>
      </article>
    );
  return (
    <article className="page prose">
      <PageTitle title="Kebijakan privasi" description={`Cara ${name} memakai data Anda.`} />
      <h2>Data yang disimpan</h2>
      <p>
        Nama, email, nomor HP, alamat yang Anda isi, detail perangkat dan keluhan, foto kondisi
        perangkat, percakapan, penawaran, pesanan, serta catatan pembayaran. Kata sandi disimpan
        dalam bentuk acak yang tidak dapat dibaca kembali.
      </p>
      <h2>Untuk apa</h2>
      <p>
        Mengerjakan servis, mengirim pesanan, menerbitkan garansi, dan memberi kabar. Pesan WhatsApp
        hanya dikirim bila Anda menyetujuinya di halaman akun.
      </p>
      <h2>Siapa yang dapat melihat</h2>
      <p>
        Teknisi yang menangani tiket Anda, penjual pesanan Anda, dan admin {name}. Pesan yang Anda
        tulis kepada asisten dapat diproses penyedia AI, jadi jangan menulis PIN, kata sandi, atau
        kode OTP.
      </p>
      <h2>Permintaan Anda</h2>
      <p>
        Untuk melihat, memperbaiki, atau menghapus data, hubungi kami lewat{' '}
        <a href="#contact">halaman kontak</a>.
      </p>
    </article>
  );
}

function Contact({ store, name }) {
  // Situs MejaServis sendiri tidak punya profil toko.
  const phone = store.contactPhone || (!store.storeName && providerPhone);
  const rows = [
    [MessageCircle, 'WhatsApp', phone, phone && waLink(phone)],
    [Mail, 'Email', store.contactEmail, `mailto:${store.contactEmail}`],
    [MapPin, 'Alamat', store.contactAddress],
    [Clock3, 'Jam buka', store.openHours],
  ].filter((row) => row[2]);
  return (
    <div className="page">
      <PageTitle title={`Hubungi ${name}`} description="Pilih cara yang paling mudah untuk Anda." />
      {rows.map(([Icon, label, value, href]) => (
        <div className="row" key={label}>
          <span className="row-icon">
            <Icon size={21} />
          </span>
          <span className="row-main">
            <b>{label}</b>
            {href ? <a href={href}>{value}</a> : <span>{value}</span>}
          </span>
        </div>
      ))}
      {!rows.length && (
        <p>Kontak belum diisi. Admin dapat mengisinya di Kelola toko, bagian Profil toko.</p>
      )}
    </div>
  );
}
