import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, BadgeCheck, Check, CreditCard, Heart, Plus, Search, Send, ShieldCheck, ShoppingBag, ShoppingCart, Store, Truck, X } from 'lucide-react';
import { money, statuses, paymentLabels } from '../lib.js';
import { Field, PageTitle, Empty } from '../ui.jsx';
import { ApplyModal } from './Dashboard.jsx';

export function Marketplace({
  products,
  categories,
  selectedCategory,
  onCategory,
  search,
  onSearch,
  onProduct,
  onAdd,
}) {
  const unique = [...new Set(categories)];
  const [sort, setSort] = useState('featured');
  const sorted = [...products].sort((a, b) =>
    sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : b.stock - a.stock
  );
  return (
    <div className="inner-page marketplace-page">
      <PageTitle
        kicker="TOKO PILIHAN MEJASERVIS"
        title={
          <>
            Dipilih dengan cermat.
            <br />
            <em>Dikirim dengan perhatian.</em>
          </>
        }
        description="Perangkat dan aksesori pilihan dari seller Padang tepercaya. Harga jelas dan pilihan pengiriman terlihat sebelum checkout."
        action={
          <div className="seller-prompt">
            <span>Jual di MejaServis</span>
            <button onClick={() => window.dispatchEvent(new Event('open-seller-apply'))}>
              Gabung seller <ArrowRight size={14} />
            </button>
          </div>
        }
      />
      <div className="market-banner">
        <span className="market-banner-icon">
          <ShieldCheck size={24} />
        </span>
        <span>
          <b>Seller terverifikasi. Pengiriman transparan.</b>
          <small>Pilih seller tepercaya, lihat biaya kirim, lalu bayar di sandbox demo.</small>
        </span>
        <span className="market-banner-locations">
          PADANG & SEKITARNYA <ArrowUpRight size={14} />
        </span>
      </div>
      <div className="market-toolbar">
        <div className="category-tabs">
          <button
            className={selectedCategory === 'Semua' ? 'active' : ''}
            onClick={() => onCategory('Semua')}
          >
            Semua pilihan <span>{products.length}</span>
          </button>
          {unique.map((c) => (
            <button
              className={selectedCategory === c ? 'active' : ''}
              key={c}
              onClick={() => onCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="market-controls">
          <label className="market-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Cari perangkat..."
            />
            <kbd>/</kbd>
          </label>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="featured">Pilihan kami</option>
            <option value="low">Harga terendah</option>
            <option value="high">Harga tertinggi</option>
          </select>
        </div>
      </div>
      <div className="market-heading">
        <div>
          <span className="tiny-label">KATALOG PADANG</span>
          <h2>Temukan yang pas.</h2>
        </div>
        <span>
          {sorted.length} produk tersedia <span className="online-dot" />
        </span>
      </div>
      {sorted.length ? (
        <div className="product-grid">
          {sorted.map((p, i) => (
            <ProductCard
              key={p._id}
              product={p}
              index={i}
              onClick={() => onProduct(p)}
              onAdd={() => onAdd(p)}
            />
          ))}
        </div>
      ) : (
        <Empty
          icon={Search}
          title="Belum ada yang cocok"
          text="Coba kategori atau kata kunci lain."
        />
      )}
      <div className="market-bottom-note">
        <span>
          <BadgeCheck size={16} /> Produk baru dilengkapi garansi seller
        </span>
        <span>
          <Truck size={16} /> Ongkir transparan sebelum checkout
        </span>
        <span>
          <ShieldCheck size={16} /> Pembayaran sandbox untuk demo
        </span>
      </div>
      <SellerApplicationListener />
    </div>
  );
}

export function SellerApplicationListener() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const cb = () => setShow(true);
    window.addEventListener('open-seller-apply', cb);
    return () => window.removeEventListener('open-seller-apply', cb);
  }, []);
  return show ? <ApplyModal role="seller" onClose={() => setShow(false)} /> : null;
}

export function ProductCard({ product: p, index, onClick, onAdd }) {
  const agotado = p.stock < 1;
  return (
    <article className="product-card">
      <button className={`product-art product-art-${index % 5}`} onClick={onClick}>
        <span className="product-icon-emoji">{p.image || '📦'}</span>
        <span className="product-art-glow" />
        <span className="product-condition-label">
          {p.condition === 'used' ? 'BEKAS TERPILIH' : 'BARU'}
        </span>
        <span className="product-heart">
          <Heart size={17} />
        </span>
        <span className="product-art-category">{p.category.toUpperCase()}</span>
      </button>
      <div className="product-card-copy">
        <span className="product-meta">
          {p.category} <i>·</i> {p.sellerId?.name || 'Seller Padang'} <BadgeCheck size={12} />
        </span>
        <button className="product-name" onClick={onClick}>
          {p.name}
        </button>
        <p>{p.description}</p>
        {p.condition === 'used' && (
          <span className="used-product-note">
            <Check size={12} /> Checklist kondisi tersedia
          </span>
        )}
        <div className="product-price-row">
          <div>
            <b>{money(p.price)}</b>
            <small>{p.stock > 0 ? `${p.stock} tersedia` : 'Stok habis'}</small>
          </div>
          <button
            className="add-cart-button"
            disabled={agotado}
            onClick={onAdd}
            aria-label="Tambah ke keranjang"
          >
            <Plus size={17} />
          </button>
        </div>
      </div>
    </article>
  );
}

export function ProductModal({ apiCall, product: p, onClose, onAdd }) {
  const [qty, setQty] = useState(1),
    [reviews, setReviews] = useState([]);
  useEffect(() => {
    apiCall(`/products/${p._id}/reviews`)
      .then(setReviews)
      .catch(() => setReviews([]));
  }, [apiCall, p._id]);
  const average = reviews.length
    ? reviews.reduce((sum, row) => sum + row.rating, 0) / reviews.length
    : 0;
  return (
    <div className="product-modal">
      <button className="modal-x" onClick={onClose}>
        <X size={18} />
      </button>
      <div className="product-modal-art">
        <span>{p.image || '📦'}</span>
        <div className="product-modal-stamp">
          <ShieldCheck size={16} /> PILIHAN MEJASERVIS
        </div>
      </div>
      <div className="product-modal-copy">
        <span className="tiny-label">
          {p.category} · {p.condition === 'used' ? 'BEKAS TERPILIH' : 'KONDISI BARU'}
        </span>
        <h2>{p.name}</h2>
        <p>{p.description}</p>
        {p.condition === 'used' && (
          <div className="condition-detail">
            <b>YANG TELAH DIPERIKSA SELLER</b>
            <ul>
              {p.conditionChecklist?.map((item) => (
                <li key={item}>
                  <Check size={14} />
                  {item}
                </li>
              ))}
            </ul>
            <small>{p.damageNotes}</small>
          </div>
        )}
        <div className="product-modal-price">
          {money(p.price)}
          <small>{p.stock} unit tersedia</small>
        </div>
        <label className="field-label">
          Jumlah
          <div className="quantity-stepper">
            <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
            <span>{qty}</span>
            <button disabled={qty >= p.stock} onClick={() => setQty(Math.min(p.stock, qty + 1))}>
              +
            </button>
          </div>
        </label>
        <div className="product-modal-shipping">
          <Truck size={17} />
          <span>
            <b>Opsi pengiriman di checkout</b>
            <small>Seller memilih kurir manual atau simulasi logistik otomatis.</small>
          </span>
        </div>
        <div className="product-reviews">
          <b>
            Ulasan pelanggan{' '}
            {reviews.length ? `· ${average.toFixed(1)} / 5 (${reviews.length})` : ''}
          </b>
          {reviews.slice(0, 5).map((row) => (
            <article key={row._id}>
              <span>
                {'★'.repeat(row.rating)}
                {'☆'.repeat(5 - row.rating)}
              </span>
              <p>{row.review}</p>
              <small>
                {row.customerName} · {new Date(row.createdAt).toLocaleDateString('id-ID')}
              </small>
            </article>
          ))}
          {!reviews.length && (
            <small>Belum ada ulasan. Pembeli dapat memberi ulasan setelah pesanan diterima.</small>
          )}
        </div>
        <button
          className="button button-dark button-full"
          disabled={p.stock < 1}
          onClick={() => onAdd({ ...p, _quantity: qty })}
        >
          Tambah ke keranjang <ShoppingCart size={16} />
        </button>
      </div>
    </div>
  );
}

export function CartPage({ cart, onRemove, onCheckout, onShop }) {
  const sub = cart.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  return (
    <div className="inner-page cart-page">
      <PageTitle
        kicker="KERANJANG ANDA"
        title={
          <>
            Sedikit lagi.
            <br />
            <em>Siap untuk checkout.</em>
          </>
        }
        description="Periksa pilihan Anda. Metode dan biaya pengiriman akan dikonfirmasi sebelum pembayaran."
      />
      <div className="cart-layout">
        <div className="cart-items">
          {cart.length ? (
            cart.map((i) => (
              <article className="cart-item" key={i._id}>
                <div className="cart-item-art">{i.product.image || '📱'}</div>
                <div className="cart-item-info">
                  <span className="tiny-label">
                    {i.product.category} ·{' '}
                    {i.product.condition === 'used' ? 'BEKAS TERPILIH' : 'BARU'}
                  </span>
                  <b>{i.product.name}</b>
                  <small>
                    Jumlah {i.quantity} <i>·</i> Seller lokal Padang
                  </small>
                </div>
                <strong>{money(i.product.price * i.quantity)}</strong>
                <button className="cart-remove" onClick={() => onRemove(i)}>
                  Hapus
                </button>
              </article>
            ))
          ) : (
            <div className="empty-cart">
              <div className="empty-cart-icon">
                <ShoppingBag size={26} />
              </div>
              <h3>Keranjang Anda masih kosong.</h3>
              <p>Temukan aksesori dan perangkat pilihan dari seller tepercaya.</p>
              <button className="button button-dark" onClick={onShop}>
                Lihat marketplace <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>
        {cart.length > 0 && (
          <aside className="cart-summary">
            <span className="tiny-label">RINGKASAN PESANAN</span>
            <div>
              <span>Jumlah produk</span>
              <b>{cart.reduce((s, i) => s + i.quantity, 0)}</b>
            </div>
            <div>
              <span>Subtotal barang</span>
              <b>{money(sub)}</b>
            </div>
            <div>
              <span>Pengiriman</span>
              <b>Dikonfirmasi checkout</b>
            </div>
            <div className="summary-rule" />
            <div className="cart-total">
              <span>Subtotal produk</span>
              <b>{money(sub)}</b>
            </div>
            <button className="button button-dark button-full" onClick={onCheckout}>
              Lanjut ke pengiriman <ArrowRight size={15} />
            </button>
            <small>
              <ShieldCheck size={13} /> Pembayaran sandbox · tidak ada dana nyata
            </small>
          </aside>
        )}
      </div>
    </div>
  );
}

export function CheckoutModal({ cart, apiCall, onClose, onDone }) {
  const [address, setAddress] = useState(''),
    [shippingChoice, setChoice] = useState('automatic'),
    [paymentMethod, setPayment] = useState('sandbox_transfer'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [preview, setPreview] = useState(null);
  const subtotal = cart.reduce((s, i) => s + i.product.price * i.quantity, 0);
  useEffect(() => {
    if (shippingChoice !== 'automatic' || address.length < 5) return;
    let cancelled = false;
    const timer = setTimeout(
      () =>
        apiCall('/shipping/quote', {
          method: 'POST',
          body: { productIds: cart.map((i) => i.product._id), address },
        })
          .then((x) => !cancelled && setPreview(x))
          .catch(() => {}),
      400
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [shippingChoice, address, cart, apiCall]);
  const shippingCost =
    shippingChoice === 'manual' ? cart[0]?.product?.manualShippingCost : preview?.cost;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiCall('/checkout', {
        method: 'POST',
        body: { address, shippingChoice, paymentMethod },
      });
      onDone();
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="checkout-modal">
      <button className="modal-x" onClick={onClose}>
        <X size={18} />
      </button>
      <span className="tiny-label">CHECKOUT AMAN</span>
      <h2>Ke mana kami mengirim?</h2>
      <p>Biaya pengiriman ini akan dikunci bersama pesanan Anda.</p>
      <form onSubmit={submit} className="stack-form">
        <Field
          label="Alamat lengkap"
          value={address}
          onChange={setAddress}
          placeholder="Jalan, nomor, kelurahan, Padang"
          required
          maxLength={240}
        />
        <div className="checkout-shipping-label">
          <b>Metode pengiriman</b>
          <small>Pilihan seller dan ongkir disimpan bersama pesanan.</small>
        </div>
        <div className="shipping-choices">
          <button
            type="button"
            className={`shipping-choice ${shippingChoice === 'automatic' ? 'selected' : ''}`}
            onClick={() => setChoice('automatic')}
          >
            <Truck size={18} />
            <span>
              <b>Logistik otomatis</b>
              <small>{preview?.carrier || 'Bandingkan kurir simulasi'}</small>
            </span>
            <i />
          </button>
          <button
            type="button"
            className={`shipping-choice ${shippingChoice === 'manual' ? 'selected' : ''}`}
            onClick={() => setChoice('manual')}
          >
            <Store size={18} />
            <span>
              <b>Kurir seller</b>
              <small>Pilih biaya yang ditampilkan seller</small>
            </span>
            <i />
          </button>
        </div>
        {shippingChoice === 'manual' ? (
          <div className="shipping-estimate">
            <Store size={16} />
            <span>
              <b>{cart[0]?.product?.manualCourier || 'Kurir ditetapkan seller'}</b> ·{' '}
              {money(cart[0]?.product?.manualShippingCost)} · Ongkir dikunci dari konfigurasi seller
            </span>
          </div>
        ) : (
          <div className="shipping-estimate">
            <Truck size={16} />
            <span>
              {preview
                ? `${preview.carrier}: ${money(preview.cost)} · ${preview.eta}`
                : 'Estimasi pengiriman Padang tersedia setelah alamat diisi.'}
            </span>
          </div>
        )}
        <label className="checkout-payment">
          <CreditCard size={17} />
          <span>
            <b>Pembayaran sandbox</b>
            <small>Simulasi transfer bank · tidak ada dana nyata</small>
          </span>
          <select value={paymentMethod} onChange={(e) => setPayment(e.target.value)}>
            <option value="sandbox_transfer">Transfer</option>
            <option value="sandbox_card">Kartu</option>
          </select>
        </label>
        <div className="checkout-total">
          <span>Subtotal barang</span>
          <b>{money(subtotal)}</b>
        </div>
        <div className="checkout-total">
          <span>Ongkos kirim</span>
          <b>{shippingCost == null ? 'Isi alamat dahulu' : money(shippingCost)}</b>
        </div>
        <div className="checkout-total">
          <span>Total bayar</span>
          <b>{shippingCost == null ? '—' : money(subtotal + shippingCost)}</b>
        </div>
        <p className="checkout-lock-note">
          <ShieldCheck size={14} /> Metode dan ongkir dikunci pada pesanan. Perubahan sepihak tidak
          diperbolehkan.
        </p>
        {error && <p className="form-error">{error}</p>}
        <button className="button button-dark button-full" disabled={busy}>
          {busy ? 'Membuat pesanan...' : 'Buat pesanan'} <ArrowRight size={15} />
        </button>
      </form>
    </div>
  );
}

export function OrdersPage({ user, orders, apiCall, refresh, onLogin, onDetail }) {
  const [busy, setBusy] = useState('');
  if (!user)
    return (
      <div className="inner-page">
        <PageTitle
          kicker="PESANAN ANDA"
          title={
            <>
              Setiap pesanan.
              <br />
              <em>Terpantau sampai tiba.</em>
            </>
          }
          description="Masuk untuk melihat status pembayaran, seller, dan pelacakan pengiriman."
        />
        <button className="button button-dark" onClick={onLogin}>
          Masuk ke akun <ArrowRight size={15} />
        </button>
      </div>
    );
  async function pay(id) {
    setBusy(id);
    try {
      await apiCall(`/orders/${id}/pay`, { method: 'POST', body: {} });
      await refresh();
    } catch (e) {
      alert(e.message);
    } finally {
      setBusy('');
    }
  }
  return (
    <div className="inner-page orders-page">
      <PageTitle
        kicker="RIWAYAT PESANAN"
        title={
          <>
            Semua berjalan
            <br />
            <em>setransparan mungkin.</em>
          </>
        }
        description="Status pembayaran dan pengiriman tersimpan bersama setiap pesanan Anda."
      />
      <div className="orders-list">
        {orders.length ? (
          orders.map((o) => (
            <article className="order-card" key={o._id}>
              <div className="order-card-header">
                <div>
                  <span className="tiny-label">
                    PESANAN #{String(o._id).slice(-6).toUpperCase()}
                  </span>
                  <small>
                    {new Date(o.createdAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </small>
                </div>
                <div>
                  <span
                    className={`status-pill ${o.paymentStatus === 'paid' ? 'status-delivered' : 'status-awaiting_approval'}`}
                  >
                    {paymentLabels[o.paymentStatus]}
                  </span>
                </div>
              </div>
              <div className="order-items-preview">
                {o.items.map((i) => (
                  <div key={i.productId}>
                    <span>📦</span>
                    <b>{i.name}</b>
                    <small>× {i.quantity}</small>
                  </div>
                ))}
              </div>
              <div className="order-card-footer">
                <span>
                  <Truck size={16} /> {o.shipping?.carrier} <i>·</i>{' '}
                  {statuses[o.status] || o.status}
                </span>
                <b>{money(o.total)}</b>
              </div>
              {o.paymentStatus === 'pending' && String(o.userId) === user.id && (
                <button
                  className="button button-dark"
                  disabled={busy === o._id}
                  onClick={() => pay(o._id)}
                >
                  {busy === o._id ? 'Memproses...' : 'Bayar dengan sandbox'}{' '}
                  <ArrowRight size={14} />
                </button>
              )}
              <button className="text-link" onClick={() => onDetail(o)}>
                Lihat detail <ArrowRight size={14} />
              </button>
            </article>
          ))
        ) : (
          <Empty
            icon={ShoppingBag}
            title="Belum ada pesanan"
            text="Pilihan perangkat dan aksesori lokal menunggu Anda di toko."
          />
        )}
      </div>
    </div>
  );
}

export function OrderDetail({ order: o, apiCall, refresh, user, onClose, notify }) {
  const [ship, setShip] = useState(null),
    [messages, setMessages] = useState([]),
    [returns, setReturns] = useState([]),
    [text, setText] = useState(''),
    [tracking, setTracking] = useState(''),
    [note, setNote] = useState(''),
    [status, setStatus] = useState('in_transit');
  const isSeller = o.items?.some((i) => String(i.sellerId) === user?.id),
    isBuyer = String(o.userId) === user?.id,
    returnRows = returns.filter((row) => String(row.orderId) === o._id);
  const canReview = isBuyer && o.paymentStatus === 'paid' && ship?.status === 'delivered';
  async function syncAutomaticShipment() {
    try {
      const updated = await apiCall(`/shipments/${ship._id}/sync`, { method: 'POST', body: {} });
      setShip(updated);
      await refresh();
      notify('Status logistik simulasi diperbarui.');
    } catch (error) {
      notify(error.message);
    }
  }
  const loadReturns = useCallback(
    () =>
      apiCall('/returns')
        .then(setReturns)
        .catch(() => setReturns([])),
    [apiCall]
  );
  useEffect(() => {
    Promise.all([
      apiCall('/shipments'),
      apiCall(`/orders/${o._id}/messages`).catch(() => []),
      apiCall('/returns').catch(() => []),
    ]).then(([shipments, chat, returnData]) => {
      setShip(shipments.find((s) => String(s.orderId) === o._id) || null);
      setMessages(chat);
      setReturns(returnData);
    });
  }, [apiCall, o._id]);
  async function updateShipment(e) {
    e.preventDefault();
    try {
      const x = await apiCall(`/shipments/${ship._id}`, {
        method: 'PATCH',
        body: { status, trackingNumber: tracking || undefined, note },
      });
      setShip(x);
      await refresh();
      notify('Pelacakan pengiriman diperbarui.');
    } catch (error) {
      notify(error.message);
    }
  }
  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      const message = await apiCall(`/orders/${o._id}/messages`, {
        method: 'POST',
        body: { text },
      });
      setMessages([...messages, message]);
      setText('');
    } catch (error) {
      notify(error.message);
    }
  }
  async function reviewProduct(item) {
    const score = Number(prompt('Beri rating 1 sampai 5'));
    if (!Number.isInteger(score) || score < 1 || score > 5) return;
    const review = prompt('Tulis ulasan (minimal 5 karakter)');
    if (!review?.trim()) return;
    try {
      await apiCall(`/orders/${o._id}/reviews`, {
        method: 'POST',
        body: { productId: item.productId, rating: score, review },
      });
      notify('Ulasan terkirim.');
    } catch (error) {
      notify(error.message);
    }
  }
  async function requestReturn(item) {
    const quantity = Number(
      prompt(`Jumlah yang ingin diretur (maksimal ${item.quantity})`, String(item.quantity))
    );
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > item.quantity) return;
    const reason = prompt('Jelaskan alasan retur (minimal 10 karakter)');
    if (!reason?.trim()) return;
    try {
      await apiCall(`/orders/${o._id}/returns`, {
        method: 'POST',
        body: { productId: item.productId, quantity, reason },
      });
      notify('Permintaan retur dikirim ke seller.');
      await loadReturns();
    } catch (error) {
      notify(error.message);
    }
  }
  async function decideReturn(row, decision) {
    const reason = prompt(
      decision === 'approved' ? 'Catatan persetujuan retur' : 'Alasan penolakan retur'
    );
    if (!reason?.trim()) return;
    try {
      await apiCall(`/returns/${row._id}`, { method: 'PATCH', body: { decision, reason } });
      notify('Permintaan retur diperbarui.');
      await loadReturns();
    } catch (error) {
      notify(error.message);
    }
  }
  return (
    <div className="order-detail-modal">
      <button className="modal-x" onClick={onClose}>
        <X size={18} />
      </button>
      <span className="tiny-label">PESANAN #{String(o._id).slice(-6).toUpperCase()}</span>
      <h2>Detail pesanan</h2>
      <p>{new Date(o.createdAt).toLocaleString('id-ID')}</p>
      <div className="order-detail-products">
        {o.items?.map((item) => (
          <div key={item.productId}>
            <span>📦</span>
            <b>{item.name}</b>
            <small>
              {item.quantity} × {money(item.unitPrice)}
            </small>
            {canReview && (
              <button className="auth-back-link" onClick={() => reviewProduct(item)}>
                Beri ulasan
              </button>
            )}
            {canReview && (
              <button className="auth-back-link" onClick={() => requestReturn(item)}>
                Ajukan retur
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="order-detail-total">
        <span>Subtotal</span>
        <b>{money(o.subtotal)}</b>
      </div>
      <div className="order-detail-total">
        <span>Pengiriman · {o.shipping?.carrier}</span>
        <b>{money(o.shippingCostSnapshot)}</b>
      </div>
      <div className="order-detail-total total">
        <span>Total</span>
        <b>{money(o.total)}</b>
      </div>
      <div className="tracking-card">
        <div className="tracking-title">
          <Truck size={18} />
          <span>
            <b>{ship?.carrier || o.shipping?.carrier}</b>
            <small>
              {ship?.trackingNumber || 'Nomor resi belum tersedia'} ·{' '}
              {statuses[ship?.status] || ship?.status}
            </small>
          </span>
          <span className={`status-pill status-${ship?.status}`}>
            {ship?.method === 'automatic' ? 'OTOMATIS' : 'MANUAL'}
          </span>
        </div>
        {ship?.tracking?.map((event, i) => (
          <div className="tracking-event" key={i}>
            <span />
            <b>{statuses[event.status] || event.status}</b>
            <small>
              {event.note} · {new Date(event.at).toLocaleString('id-ID')}
            </small>
          </div>
        ))}
      </div>
      {isSeller &&
        ship?.method === 'automatic' &&
        ['picked_up', 'in_transit'].includes(ship.status) && (
          <button className="button button-cream button-full" onClick={syncAutomaticShipment}>
            Sinkronkan status logistik simulasi <Truck size={15} />
          </button>
        )}
      {returnRows.length > 0 && (
        <div className="order-chat">
          <b>Permintaan retur</b>
          {returnRows.map((row) => (
            <div className="order-chat-message" key={row._id}>
              <span>
                {o.items.find((item) => String(item.productId) === String(row.productId))?.name} ·{' '}
                {row.quantity} unit — {row.reason}
              </span>
              <small>
                <span className={`status-pill status-${row.status}`}>
                  {{ requested: 'Menunggu tinjauan', approved: 'Disetujui', rejected: 'Ditolak' }[row.status]}
                </span>
                {row.decisionReason && ` · ${row.decisionReason}`}
              </small>
              {isSeller && row.status === 'requested' && (
                <div>
                  <button className="approve-button" onClick={() => decideReturn(row, 'approved')}>
                    Setujui
                  </button>{' '}
                  <button className="reject-button" onClick={() => decideReturn(row, 'rejected')}>
                    Tolak
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {isSeller && ship?.method === 'manual' && (
        <form className="seller-tracking-form" onSubmit={updateShipment}>
          <b>Perbarui pengiriman manual</b>
          <div className="form-row">
            <Field label="Status" value={status} onChange={setStatus}>
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="awaiting_seller">Menunggu seller</option>
                <option value="picked_up">Dijemput kurir</option>
                <option value="in_transit">Dalam perjalanan</option>
                <option value="delivered">Tiba di pembeli</option>
                <option value="exception">Ada kendala</option>
              </select>
            </Field>
            <Field
              label="Nomor resi (opsional)"
              value={tracking}
              onChange={setTracking}
              placeholder="Nomor resi"
              maxLength={100}
            />
          </div>
          <Field
            label="Catatan untuk pembeli"
            value={note}
            onChange={setNote}
            placeholder="Contoh: Paket sudah diserahkan ke kurir."
            maxLength={300}
          />
          <button className="button button-dark">
            Simpan pembaruan <ArrowRight size={14} />
          </button>
        </form>
      )}
      {o.paymentStatus === 'pending' && isBuyer && (
        <button
          className="button button-dark button-full"
          onClick={async () => {
            try {
              await apiCall(`/orders/${o._id}/pay`, { method: 'POST', body: {} });
              await refresh();
              notify('Pembayaran sandbox berhasil.');
            } catch (error) {
              notify(error.message);
            }
          }}
        >
          Bayar dengan sandbox <CreditCard size={15} />
        </button>
      )}
      <div className="order-chat">
        <b>Pesan terkait pesanan</b>
        {messages.map((message) => (
          <div className="order-chat-message" key={message._id}>
            <span>{message.text}</span>
            <small>{new Date(message.createdAt).toLocaleString('id-ID')}</small>
          </div>
        ))}
        <form onSubmit={send}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tulis pesan untuk pembeli / seller..."
          />
          <button>
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}
