import { ArrowDownLeft, ArrowRight, ArrowUpRight, BadgeCheck, Box, BriefcaseBusiness, Check, ChevronRight, Cpu, Heart, MessageCircle, PackageCheck, ShieldCheck, Smartphone, Sparkles, Star, Wrench } from 'lucide-react';
import { money } from '../lib.js';

export function Home({ products, onStart, onShop, onProduct, apiUp, onDemo }) {
  const productChips = products.slice(0, 3);
  return (
    <>
      <section className="hero-grid">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="live-dot" /> REPARASI YANG TERASA MANUSIAWI
          </div>
          <h1>
            Semua perangkat.
            <br />
            Satu <span className="serif-accent">tangan ahli.</span>
          </h1>
          <p className="hero-description">
            Dari layar retak sampai laptop yang melambat, kami bantu setiap langkah—dengan teknisi
            tepercaya, harga transparan, dan kabar yang jelas.
          </p>
          <div className="hero-actions">
            <button className="button button-dark" onClick={onStart}>
              Perlu servis? Mulai di sini <ArrowRight size={16} />
            </button>
            <button className="text-link" onClick={onShop}>
              Jelajahi toko <ArrowUpRight size={16} />
            </button>
          </div>
          <div className="trust-strip">
            <div className="trust-avatars">
              <span>RA</span>
              <span>DS</span>
              <span>IF</span>
              <span>+</span>
            </div>
            <div>
              <b>1.200+ Padang tersenyum</b>
              <small>dan perangkatnya berfungsi kembali</small>
            </div>
            <span className="trust-divider" />
            <div className="rating-stars">
              <div>★★★★★</div>
              <span>4,9 dari 5</span>
            </div>
          </div>
        </div>
        <div className="hero-visual">
          <img
            className="hero-photo"
            src="https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=1500&q=85"
            alt="Teknisi memeriksa dan memperbaiki perangkat elektronik"
          />
          <div className="photo-wash" />
          <div className="hero-image-label">
            <span className="label-icon">
              <Wrench size={15} />
            </span>
            <span>
              <b>Dirawat oleh ahli</b>
              <small>Teknisi terverifikasi di Padang</small>
            </span>
            <span className="label-check">
              <BadgeCheck size={19} />
            </span>
          </div>
          <div className="floating-repair-card">
            <span className="repair-pictogram">
              <Smartphone size={21} />
            </span>
            <span>
              <small>PERBAIKAN TERBARU</small>
              <b>Layar kembali bening</b>
              <small>
                iPhone 13 <i>·</i> Padang Barat
              </small>
            </span>
            <div className="mini-avatars">
              <span>R</span>
              <span>D</span>
            </div>
          </div>
          <div className="hero-photo-counter">
            <span>01</span> <i /> 03
          </div>
        </div>
        <aside className="hero-side-note">
          <span className="side-rule" />
          PERCAYA PROSESNYA
          <br />
          <b>01 / 03</b>
        </aside>
      </section>
      <div className="marquee-bar">
        <span>✳ &nbsp;Perbaikan dengan penuh perhatian</span>
        <i />
        <span>Teknisi berpengalaman di kota sendiri</span>
        <i />
        <span>Biaya jelas sebelum kami mulai</span>
        <i />
        <span>Garansi tertulis. Hati lebih tenang.</span>
      </div>
      <section className="trust-metrics">
        <div>
          <span className="metric-overline">SUDAH DIPERCAYA</span>
          <b>
            4,9<span className="gold-dot">★</span>
          </b>
          <small>rata-rata ulasan servis</small>
        </div>
        <div className="metric-divider" />
        <div>
          <span className="metric-overline">HATI-HATI DITANGANI</span>
          <b>
            98<span className="metric-unit">%</span>
          </b>
          <small>pelanggan datang dari rekomendasi</small>
        </div>
        <div className="metric-divider" />
        <div>
          <span className="metric-overline">GARANSI SERVIS</span>
          <b>
            30<span className="metric-unit"> hari</span>
          </b>
          <small>dukungan setelah perbaikan</small>
        </div>
        <div className="metric-divider" />
        <div className="location-metric">
          <span className="location-icon">
            <ArrowDownLeft size={19} />
          </span>
          <span>
            <b>Dari Kota Padang</b>
            <small>Jangkauan lokal, perhatian personal</small>
          </span>
          <ChevronRight size={16} />
        </div>
      </section>
      <section className="section service-intro">
        <div className="section-index">01 / LAYANAN</div>
        <div className="section-content">
          <div className="section-heading-row">
            <div>
              <h2>
                Perangkat bermasalah?
                <br />
                <span className="serif-accent">Kami mulai dari sini.</span>
              </h2>
              <p>
                Ceritakan yang Anda alami. Kami urus sisanya,
                <br className="desktop-break" /> dari diagnosis sampai perangkat kembali.
              </p>
            </div>
            <button className="button button-cream" onClick={onStart}>
              Lihat semua layanan <ArrowRight size={15} />
            </button>
          </div>
          <div className="service-cards">
            <button className="service-card repair-card" onClick={onStart}>
              <div className="service-card-top">
                <span className="service-icon">
                  <Smartphone size={23} />
                </span>
                <span className="service-number">01</span>
              </div>
              <div>
                <span className="tiny-label">PRAKTIS DARI AWAL</span>
                <h3>Servis HP</h3>
                <p>Layar, baterai, port, perangkat lunak, dan berbagai masalah lainnya.</p>
              </div>
              <span className="round-arrow">
                <ArrowUpRight size={15} />
              </span>
              <div className="card-decoration decoration-phone">
                <Smartphone size={103} />
              </div>
            </button>
            <button className="service-card laptop-card" onClick={onStart}>
              <div className="service-card-top">
                <span className="service-icon light-icon">
                  <BriefcaseBusiness size={22} />
                </span>
                <span className="service-number">02</span>
              </div>
              <div>
                <span className="tiny-label">KEMBALI FOKUS KERJA</span>
                <h3>Servis laptop</h3>
                <p>Laptop yang lambat, panas, atau butuh perhatian lebih.</p>
              </div>
              <span className="round-arrow light-arrow">
                <ArrowUpRight size={15} />
              </span>
              <div className="card-decoration decoration-laptop">
                <Cpu size={95} />
              </div>
            </button>
            <button className="service-card business-card" onClick={onStart}>
              <div className="service-card-top">
                <span className="service-icon">
                  <BriefcaseBusiness size={22} />
                </span>
                <span className="service-number">03</span>
              </div>
              <div>
                <span className="tiny-label">UNTUK TIM ANDA</span>
                <h3>Servis bisnis</h3>
                <p>Kelola kebutuhan servis beberapa perangkat dalam satu tempat.</p>
              </div>
              <span className="round-arrow">
                <ArrowUpRight size={15} />
              </span>
              <div className="card-decoration decoration-business">
                <Box size={96} />
              </div>
            </button>
          </div>
        </div>
      </section>
      <section className="section process-section">
        <div className="section-index">02 / PROSES</div>
        <div className="section-content">
          <div className="section-heading-row">
            <div>
              <h2>
                Jelas di setiap <span className="serif-accent">langkah.</span>
              </h2>
              <p>Tanpa kejutan. Anda tetap pegang kendali sejak awal.</p>
            </div>
            <span className="process-caption">
              <ShieldCheck size={17} /> Harga disetujui sebelum pengerjaan
            </span>
          </div>
          <div className="process-steps">
            <div className="process-step">
              <span className="step-id">A</span>
              <div className="step-glyph">
                <MessageCircle size={22} />
              </div>
              <div>
                <small>LANGKAH PERTAMA</small>
                <h3>Ceritakan masalahnya</h3>
                <p>Pilih perangkat, metode servis, dan jadwal yang cocok.</p>
              </div>
              <ArrowRight className="step-arrow" size={18} />
            </div>
            <div className="process-step">
              <span className="step-id">B</span>
              <div className="step-glyph">
                <Sparkles size={22} />
              </div>
              <div>
                <small>DIAGNOSIS AWAL</small>
                <h3>Teknisi periksa, Anda menyetujui</h3>
                <p>Estimasi dan penawaran perlu persetujuan sebelum perbaikan.</p>
              </div>
              <ArrowRight className="step-arrow" size={18} />
            </div>
            <div className="process-step">
              <span className="step-id">C</span>
              <div className="step-glyph">
                <PackageCheck size={22} />
              </div>
              <div>
                <small>SELESAI DENGAN TENANG</small>
                <h3>Terima perangkat & garansi</h3>
                <p>Pantau prosesnya dan simpan bukti garansi di akun Anda.</p>
              </div>
              <Check className="step-arrow last-step" size={18} />
            </div>
          </div>
        </div>
      </section>
      <section className="section technicians-section">
        <div className="section-index">03 / ORANG DI BALIK LAYANAN</div>
        <div className="section-content">
          <div className="section-heading-row">
            <div>
              <h2>
                Dikenal. Dipercaya.
                <br />
                <span className="serif-accent">Bekerja sepenuh hati.</span>
              </h2>
              <p>
                Teknisi terverifikasi yang benar-benar
                <br className="desktop-break" /> peduli dengan perangkat Anda.
              </p>
            </div>
            <button className="text-link" onClick={onStart}>
              Temukan teknisi <ArrowRight size={15} />
            </button>
          </div>
          <div className="tech-story-row">
            <div className="tech-story-photo">
              <img
                src="https://images.unsplash.com/photo-1581092795360-fd1ca04f0952?auto=format&fit=crop&w=1050&q=82"
                alt="Teknisi lokal memperbaiki komputer di meja kerjanya"
              />
              <div className="tech-photo-caption">
                <span className="verified-badge">
                  <BadgeCheck size={16} />
                </span>
                <span>
                  <b>Teknisi terverifikasi</b>
                  <small>Identitas dan pengalaman telah ditinjau</small>
                </span>
              </div>
            </div>
            <div className="tech-stories">
              {[
                {
                  name: 'Dimas Saputra',
                  skill: 'Spesialis layar & baterai',
                  city: 'Padang Barat',
                  rating: '4.9',
                  avatar: 'D',
                  className: 'avatar-olive',
                  jobs: '128 servis selesai',
                },
                {
                  name: 'Intan Fitria',
                  skill: 'Spesialis perangkat lunak',
                  city: 'Kuranji',
                  rating: '4.8',
                  avatar: 'I',
                  className: 'avatar-lilac',
                  jobs: '96 servis selesai',
                },
                {
                  name: 'Rizky Pratama',
                  skill: 'Teknisi laptop & data',
                  city: 'Padang Timur',
                  rating: '5.0',
                  avatar: 'R',
                  className: 'avatar-peach',
                  jobs: '201 servis selesai',
                },
              ].map((t) => (
                <div className="technician-row" key={t.name}>
                  <div className={`tech-avatar ${t.className}`}>{t.avatar}</div>
                  <div className="tech-name">
                    <b>
                      {t.name} <BadgeCheck size={14} />
                    </b>
                    <small>
                      {t.skill} <i>·</i> {t.city}
                    </small>
                  </div>
                  <span className="tech-jobs">{t.jobs}</span>
                  <span className="tech-rating">
                    <Star size={13} fill="currentColor" />
                    {t.rating}
                  </span>
                  <ChevronRight size={16} />
                </div>
              ))}
              <div className="technician-bottom-note">
                <span className="online-dot" /> Semua teknisi kami lolos verifikasi & pemeriksaan
                latar
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="shop-preview">
        <div className="section-index">04 / PILIHAN TOKO</div>
        <div className="shop-content">
          <div className="section-heading-row">
            <div>
              <span className="tiny-label">DIPILIH DENGAN CERMAT</span>
              <h2>
                Yang dibutuhkan.
                <br />
                <span className="serif-accent">Dari seller tepercaya.</span>
              </h2>
              <p>
                Perangkat dan aksesori pilihan, diperiksa oleh seller
                <br className="desktop-break" /> lokal yang kami percaya.
              </p>
            </div>
            <button className="button button-dark" onClick={onShop}>
              Ke toko online <ArrowRight size={16} />
            </button>
          </div>
          <div className="product-preview-grid">
            {productChips.map((p, i) => (
              <ProductPreview key={p._id} product={p} index={i} onClick={() => onProduct(p)} />
            ))}
          </div>
        </div>
      </section>
      <section className="bottom-cta">
        <span className="cta-ornament">✳</span>
        <div>
          <span className="tiny-label">KAMI SIAP MEMBANTU</span>
          <h2>
            Perangkat Anda layak
            <br />
            ditangani dengan <span className="serif-accent">baik.</span>
          </h2>
          <p>Tim lokal yang peduli. Proses yang jujur. Hasil yang bisa Anda andalkan.</p>
        </div>
        <button className="button button-light" onClick={onStart}>
          Buat permintaan servis <ArrowRight size={16} />
        </button>
        <span className="cta-decoration">✳</span>
      </section>
      <section className="faq-band">
        <span className="tiny-label">JAWABAN YANG ANDA CARI</span>
        <b>Masih ada yang ingin ditanyakan?</b>
        <button onClick={onStart}>
          Kami senang membantu <ArrowUpRight size={14} />
        </button>
      </section>
      <div className="visually-hidden" aria-hidden>
        {apiUp ? 'Layanan tersambung' : 'Layanan luring'}
      </div>
    </>
  );
}

export function ProductPreview({ product, index, onClick }) {
  return (
    <button className={`product-preview product-preview-${index + 1}`} onClick={onClick}>
      <div className="preview-art">
        <span>{product.image || '📱'}</span>
        <span className="preview-heart">
          <Heart size={16} />
        </span>
        {product.condition === 'used' && (
          <span className="preview-condition">TERPILIH · BEKAS</span>
        )}
      </div>
      <div className="preview-details">
        <span>
          {product.category} <i>·</i>{' '}
          {product.condition === 'used' ? 'Bekas terverifikasi' : 'Garansi seller'}
        </span>
        <b>{product.name}</b>
        <div>
          <strong>{money(product.price)}</strong>
          <small>
            <Star size={11} fill="currentColor" /> 4.8
          </small>
        </div>
      </div>
    </button>
  );
}
