import { useContext } from 'react';
import { ArrowRight, Check, MessageCircle } from 'lucide-react';
import { CircleDollarSign, Clock3, Laptop, MapPin, MessageSquare, ShieldCheck, ShoppingBag, Smartphone, Wrench } from '../icons.jsx';
import { deviceTypes, money, waLink } from '../lib.js';
import { categoriesFor } from './Services.jsx';
import { ProductCard } from './Shop.jsx';
import { BenchScene } from '../BenchScene.jsx';
import { StoreContext } from '../ui.jsx';

export function StoreHome({ products, categories, technicians, onStart, onShop, onProduct, onAdd }) {
  const store = useContext(StoreContext);
  const warranties = categories.map((c) => c.warrantyMinimumDays).filter(Boolean);
  const answers = [
    [CircleDollarSign, 'Takut biayanya membengkak?', 'Rincian biaya dikirim dulu. Kami mulai setelah Anda setuju.'],
    [MessageSquare, 'Tidak ada kabar setelah dititipkan?', 'Lihat tahap perbaikannya dan kirim pesan ke teknisi dari HP Anda.'],
    warranties.length > 0 && [ShieldCheck, 'Rusak lagi setelah diperbaiki?', `Garansi servis minimal ${Math.min(...warranties)} hari, lengkap dengan tanggal berakhirnya.`],
  ].filter(Boolean);
  const names = (type) => categoriesFor(categories, type).slice(0, 4).map((c) => c.name).join(', ');
  const audience = [
    [Smartphone, 'Pemilik HP', names('Phone')],
    [Laptop, 'Pemilik laptop', names('Laptop')],
    [ShoppingBag, 'Pencari perangkat dan aksesori', products.length > 0 && 'Harga, kondisi, dan stoknya terlihat sebelum membeli.'],
  ].filter(([, , text]) => text);
  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <h1>
              Servis HP dan laptop {store.storeName && <span>di {store.storeName}</span>}
            </h1>
            <p>{store.storeIntro}</p>
            <div className="actions">
              <button className="btn btn-gold btn-large" onClick={onStart}>
                Buat permintaan servis <ArrowRight size={20} />
              </button>
              {store.contactPhone && (
                <a className="btn btn-large btn-on-dark" href={waLink(store.contactPhone)}>
                  <MessageCircle size={20} /> Tanya lewat WhatsApp
                </a>
              )}
            </div>
            {(store.contactAddress || store.openHours) && (
              <ul className="hero-facts">
                {store.contactAddress && (
                  <li>
                    <MapPin size={22} />
                    <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${store.storeName} ${store.contactAddress}`)}`} target="_blank" rel="noreferrer">
                      {store.contactAddress}
                    </a>
                  </li>
                )}
                {store.openHours && (
                  <li>
                    <Clock3 size={22} /> {store.openHours}
                  </li>
                )}
              </ul>
            )}
          </div>
          <BenchScene />
        </div>
      </section>
      <section className="wrap section">
        <h2>Servis tanpa menebak-nebak</h2>
        <div className="answers">
          {answers.map(([Icon, title, text]) => (
            <article key={title}>
              <Icon size={44} />
              <h3>{title}</h3>
              <p>
                <Check size={20} aria-hidden="true" /> {text}
              </p>
            </article>
          ))}
        </div>
      </section>
      {audience.length > 0 && (
        <section className="wrap section">
          <h2>Siapa yang kami bantu</h2>
          <div className="people">
            {audience.map(([Icon, title, text]) => (
              <div key={title}>
                <Icon size={36} />
                <span>
                  <b>{title}</b>
                  <small>{text}</small>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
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
