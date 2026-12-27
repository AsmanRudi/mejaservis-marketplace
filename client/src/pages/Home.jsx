import { useContext } from 'react';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { Wrench } from '../icons.jsx';
import { deviceTypes, money, waLink } from '../lib.js';
import { ProductCard } from './Shop.jsx';
import { BenchScene } from '../BenchScene.jsx';
import { StoreContext } from '../ui.jsx';

export function StoreHome({ products, categories, technicians, onStart, onShop, onProduct, onAdd }) {
  const store = useContext(StoreContext);
  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <h1>Servis HP dan laptop</h1>
            <p>Ceritakan rusaknya, setujui biayanya, baru kami perbaiki.</p>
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
          </div>
          <BenchScene />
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
