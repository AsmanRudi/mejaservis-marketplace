import { useContext, useEffect, useState } from 'react';
import { ArrowRight, Minus, Plus, Search } from 'lucide-react';
import { ShoppingBag, Truck } from '../icons.jsx';
import { attempt, date, dateTime, money, paymentLabels, paymentMethods, shortId, statuses } from '../lib.js';
import { Empty, Field, List, Loading, PageTitle, Panel, Pill, ProductPhoto, StoreContext, ask, isAdminRole, useLoad } from '../ui.jsx';
import { Chat } from './Services.jsx';

export function Marketplace({ products, loading, onProduct, onAdd, onApply, canApply }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('new');
  const categories = [...new Set(products.map((p) => p.category))];
  const words = search.trim().toLowerCase();
  const shown = products.filter(
    (p) =>
      (!category || p.category === category) &&
      `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(words)
  );
  if (sort !== 'new') shown.sort((a, b) => (sort === 'low' ? a.price - b.price : b.price - a.price));
  return (
    <div className="page">
      <PageTitle title="Perangkat dan aksesori" description="Harga, kondisi, dan ongkos kirim terlihat sebelum Anda membayar." />
      <div className="toolbar">
        <label className="search">
          <Search size={20} />
          <input type="search" aria-label="Cari produk" placeholder="Cari produk" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <Field label="Kategori" value={category} onChange={setCategory} options={{ '': 'Semua', ...Object.fromEntries(categories.map((c) => [c, c])) }} />
        <Field label="Urutkan" value={sort} onChange={setSort} options={{ new: 'Terbaru', low: 'Harga terendah', high: 'Harga tertinggi' }} />
      </div>
      {shown.length ? (
        <div className="product-grid">
          {shown.map((p) => (
            <ProductCard key={p._id} product={p} onClick={() => onProduct(p)} onAdd={() => onAdd(p)} />
          ))}
        </div>
      ) : loading ? (
        <Loading />
      ) : products.length ? (
        <Empty icon={Search} title="Tidak ada yang cocok" text="Coba kata lain atau pilih semua kategori." />
      ) : (
        <Empty icon={ShoppingBag} title="Belum ada produk" text="Produk akan muncul di sini setelah penjual menambahkannya." />
      )}
      {canApply && (
        <p className="page-foot">
          Punya barang untuk dijual?{' '}
          <button className="link" onClick={onApply}>
            Ajukan diri sebagai penjual
          </button>
        </p>
      )}
    </div>
  );
}

export function ProductCard({ product: p, onClick, onAdd }) {
  return (
    <article className="product">
      <button className="product-open" onClick={onClick}>
        <ProductPhoto product={p} />
        <b>{p.name}</b>
      </button>
      <span>{p.condition === 'used' ? 'Bekas' : 'Baru'}, {p.stock > 0 ? `${p.stock} tersedia` : 'stok habis'}</span>
      <div>
        <strong>{money(p.price)}</strong>
        <button className="icon-button icon-solid" disabled={p.stock < 1} onClick={onAdd} aria-label={`Tambah ${p.name} ke keranjang`}>
          <Plus size={22} />
        </button>
      </div>
    </article>
  );
}

export function ProductModal({ apiCall, product: p, onAdd }) {
  const [quantity, setQuantity] = useState(1);
  const reviews = useLoad(apiCall, `/products/${p._id}/reviews`);
  const rows = reviews.data || [];
  const average = rows.reduce((sum, r) => sum + r.rating, 0) / rows.length;
  const max = Math.min(p.stock, 30);
  return (
    <div className="split split-even">
      <ProductPhoto product={p} size={120} />
      <div className="stack">
        <div>
          <h2>{p.name}</h2>
          <p>{p.category}, {p.condition === 'used' ? 'bekas' : 'baru'}</p>
        </div>
        <strong className="price">{money(p.price)}</strong>
        <p>{p.description}</p>
        {p.condition === 'used' && (
          <div className="note">
            <h3>Kondisi menurut penjual</h3>
            <ul>
              {p.conditionChecklist?.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p>Kekurangan: {p.damageNotes}</p>
          </div>
        )}
        {p.shippingType === 'manual' && (
          <p>
            <Truck size={19} /> {p.manualCourier}, ongkir {money(p.manualShippingCost)}
          </p>
        )}
        <div className="actions">
          <div className="stepper" role="group" aria-label="Jumlah">
            <button aria-label="Kurangi" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}>
              <Minus size={18} />
            </button>
            <output>{quantity}</output>
            <button aria-label="Tambah" disabled={quantity >= max} onClick={() => setQuantity(quantity + 1)}>
              <Plus size={18} />
            </button>
          </div>
          <button className="btn btn-primary" disabled={p.stock < 1} onClick={() => onAdd(p, quantity)}>
            {p.stock < 1 ? 'Stok habis' : 'Tambah ke keranjang'}
          </button>
        </div>
        <div>
          <h3>Ulasan pembeli</h3>
          {rows.length > 0 && <p>Rata-rata {average.toFixed(1).replace('.', ',')} dari 5, {rows.length} ulasan.</p>}
          {rows.slice(0, 5).map((r) => (
            <p key={r._id}>
              <b>{r.rating} dari 5.</b> {r.review} <small>{date(r.createdAt)}</small>
            </p>
          ))}
          {reviews.data && !rows.length && <p>Belum ada ulasan.</p>}
          {reviews.error && <p>Ulasan belum dapat dimuat.</p>}
        </div>
      </div>
    </div>
  );
}

const subtotalOf = (cart) => cart.reduce((sum, i) => sum + i.product.price * i.quantity, 0);

export function CartPage({ cart, onRemove, onCheckout, onShop }) {
  return (
    <div className="page">
      <PageTitle title="Keranjang" />
      {cart.length ? (
        <div className="split">
          <div>
            {cart.map((i) => (
              <div className="row" key={i._id}>
                <ProductPhoto product={i.product} size={34} />
                <span className="row-main">
                  <b>{i.product.name}</b>
                  <span>{i.quantity} barang, {money(i.product.price)} per barang</span>
                </span>
                <span className="row-side">
                  <b>{money(i.product.price * i.quantity)}</b>
                  <button className="link" onClick={() => onRemove(i)}>
                    Hapus
                  </button>
                </span>
              </div>
            ))}
          </div>
          <aside className="note stack">
            <dl className="sums">
              <div className="total">
                <dt>Subtotal</dt>
                <dd>{money(subtotalOf(cart))}</dd>
              </div>
            </dl>
            <p>Ongkos kirim dihitung di langkah berikutnya.</p>
            <button className="btn btn-primary btn-full" onClick={onCheckout}>
              Lanjut ke pengiriman <ArrowRight size={18} />
            </button>
          </aside>
        </div>
      ) : (
        <Empty icon={ShoppingBag} title="Keranjang masih kosong" text="Pilih perangkat atau aksesori lebih dulu." action="Lihat produk" onAction={onShop} />
      )}
    </div>
  );
}

export function CheckoutModal({ cart, apiCall, demo, onDone }) {
  const store = useContext(StoreContext);
  const manualOk = cart.every((i) => i.product.shippingType === 'manual');
  const [address, setAddress] = useState('');
  const [shipping, setShipping] = useState(demo && !manualOk ? 'automatic' : 'manual');
  const [payment, setPayment] = useState(demo ? 'sandbox_transfer' : 'bank_transfer');
  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const subtotal = subtotalOf(cart);
  useEffect(() => {
    if (shipping !== 'automatic' || address.length < 5) return;
    let stale = false;
    const timer = setTimeout(
      () =>
        apiCall('/shipping/quote', {
          method: 'POST',
          body: { productIds: cart.map((i) => i.product._id), quantities: cart.map((i) => i.quantity), address },
        }).then(
          (x) => !stale && setQuote(x),
          (e) => !stale && setError(e.message)
        ),
      400
    );
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [shipping, address, cart, apiCall]);
  // Sama dengan server: satu paket memakai ongkir tertinggi dari produknya.
  const manual = cart.map((i) => i.product).reduce((a, p) => ((p.manualShippingCost ?? -1) > (a.manualShippingCost ?? -1) ? p : a));
  const cost = shipping === 'manual' ? manual.manualShippingCost : quote?.cost;
  const carrier = shipping === 'manual' ? manual.manualCourier : quote?.carrier;
  const blocked = !manualOk && !demo;
  const noBank = payment === 'bank_transfer' && !store.bankAccountNumber;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    await attempt(setError, async () => {
      await apiCall('/checkout', { method: 'POST', body: { address, shippingChoice: shipping, paymentMethod: payment } });
      await onDone();
    });
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className="stack">
      <h2>Pengiriman dan pembayaran</h2>
      <Field label="Alamat lengkap" value={address} onChange={setAddress} autoComplete="street-address" minLength={5} maxLength={240} required />
      {demo && (
        <Field
          label="Pengiriman"
          value={shipping}
          onChange={setShipping}
          options={{ automatic: 'Kurir otomatis (simulasi)', ...(manualOk ? { manual: 'Kurir penjual' } : {}) }}
        />
      )}
      {demo && (
        <Field
          label="Pembayaran"
          value={payment}
          onChange={setPayment}
          options={{ sandbox_transfer: 'Transfer simulasi', sandbox_card: 'Kartu simulasi', bank_transfer: 'Transfer ke rekening toko' }}
          hint={payment.startsWith('sandbox') ? 'Hanya percobaan, tidak ada uang yang berpindah.' : undefined}
        />
      )}
      {!demo && <p>Pembayaran lewat transfer ke rekening toko. Nomornya muncul setelah pesanan dibuat.</p>}
      <dl className="sums">
        <div>
          <dt>Barang</dt>
          <dd>{money(subtotal)}</dd>
        </div>
        <div>
          <dt>Ongkir{carrier && `, ${carrier}`}</dt>
          <dd>{cost == null ? 'Isi alamat dulu' : money(cost)}</dd>
        </div>
        <div className="total">
          <dt>Total</dt>
          <dd>{cost == null ? '–' : money(subtotal + cost)}</dd>
        </div>
      </dl>
      {blocked && <p className="error">Penjual belum mengatur kurir dan ongkir untuk salah satu barang. Hubungi toko untuk memesan.</p>}
      {noBank && <p className="error">Toko belum mengisi rekening pembayaran. Hubungi toko untuk memesan.</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary btn-full" disabled={busy || blocked || noBank}>
        {busy ? 'Membuat pesanan…' : 'Buat pesanan'}
      </button>
    </form>
  );
}

const orderPill = (o) =>
  o.paymentStatus === 'pending' && o.transferReportedAt ? (
    <Pill status="investigating">Transfer sedang diperiksa</Pill>
  ) : (
    <Pill status={o.paymentStatus}>{paymentLabels[o.paymentStatus]}</Pill>
  );

export function OrdersPage({ orders, loading, onDetail, onShop }) {
  return (
    <div className="page">
      <PageTitle title="Pesanan" description="Pembayaran, pengiriman, retur, dan percakapan ada di setiap pesanan." />
      {orders.map((o) => (
        <button className="row" key={o._id} onClick={() => onDetail(o)}>
          <span className="row-main">
            <b>{o.items.map((i) => `${i.name} (${i.quantity})`).join(', ')}</b>
            <span>
              Pesanan {shortId(o._id)}, {date(o.createdAt)}
            </span>
          </span>
          <span className="row-side">
            <b>{money(o.total)}</b>
            {orderPill(o)}
          </span>
        </button>
      ))}
      {!orders.length &&
        (loading ? (
          <Loading />
        ) : (
          <Empty icon={ShoppingBag} title="Belum ada pesanan" text="Pesanan muncul di sini setelah checkout." action="Lihat produk" onAction={onShop} />
        ))}
    </div>
  );
}

const shipmentOptions = {
  picked_up: 'Diserahkan ke kurir',
  in_transit: 'Dalam perjalanan',
  delivered: 'Sudah diterima pembeli',
  exception: 'Ada kendala',
};

export function OrderDetail({ order: o, apiCall, refresh, user, notify }) {
  const store = useContext(StoreContext);
  const shipments = useLoad(apiCall, '/shipments');
  const returns = useLoad(apiCall, '/returns');
  const messages = useLoad(apiCall, `/orders/${o._id}/messages`);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const ship = shipments.data?.find((s) => String(s.orderId) === o._id);
  const returnRows = returns.data?.filter((r) => String(r.orderId) === o._id) || [];
  const admin = user.roles.some(isAdminRole);
  const seller = o.items.some((i) => String(i.sellerId) === user.id);
  const buyer = String(o.userId) === user.id;
  const waiting = o.paymentStatus === 'pending';
  const bank = o.paymentMethod === 'bank_transfer';
  const received = buyer && o.paymentStatus === 'paid' && ship?.status === 'delivered';
  const itemName = (row) => o.items.find((i) => String(i.productId) === String(row.productId))?.name;

  async function act(path, options, success) {
    setBusy(true);
    const ok = await attempt(
      notify,
      async () => {
        await apiCall(path, options);
        await Promise.all([refresh(), shipments.reload(), returns.reload()]);
      },
      success
    );
    setBusy(false);
    return ok;
  }
  async function reportTransfer() {
    const values = await ask({
      title: 'Sudah transfer?',
      text: `Pastikan jumlahnya ${money(o.total)}. Toko akan mencocokkan dengan mutasi rekening.`,
      fields: [{ name: 'senderName', label: 'Nama pemilik rekening pengirim', minLength: 2, maxLength: 100, required: true }],
      confirm: 'Ya, saya sudah transfer',
    });
    if (values) act(`/orders/${o._id}/transfer`, { method: 'POST', body: values }, 'Laporan transfer dikirim ke toko.');
  }
  async function cancel() {
    if (await ask({ title: 'Batalkan pesanan ini?', text: 'Pesanan tidak dapat diaktifkan lagi. Anda dapat memesan ulang.', confirm: 'Batalkan pesanan', danger: true }))
      act(`/orders/${o._id}/cancel`, { method: 'POST', body: {} }, 'Pesanan dibatalkan.');
  }
  async function review(item) {
    const values = await ask({
      title: `Ulas ${item.name}`,
      fields: [
        { name: 'rating', label: 'Penilaian', value: '5', options: { 5: '5, sangat puas', 4: '4, puas', 3: '3, cukup', 2: '2, kurang puas', 1: '1, tidak puas' } },
        { name: 'review', label: 'Ulasan', type: 'textarea', minLength: 5, maxLength: 1000, required: true },
      ],
      confirm: 'Kirim ulasan',
    });
    if (values)
      act(`/orders/${o._id}/reviews`, { method: 'POST', body: { ...values, rating: Number(values.rating), productId: item.productId } }, 'Ulasan terkirim.');
  }
  async function requestReturn(item) {
    const values = await ask({
      title: `Retur ${item.name}`,
      fields: [
        { name: 'quantity', label: `Jumlah, paling banyak ${item.quantity}`, type: 'number', min: 1, max: item.quantity, value: item.quantity, required: true },
        { name: 'reason', label: 'Alasan', type: 'textarea', minLength: 10, maxLength: 1000, required: true },
      ],
      confirm: 'Ajukan retur',
    });
    if (values)
      act(`/orders/${o._id}/returns`, { method: 'POST', body: { ...values, quantity: Number(values.quantity), productId: item.productId } }, 'Permintaan retur dikirim.');
  }
  async function decideReturn(row, decision) {
    const values = await ask({
      title: decision === 'approved' ? 'Setujui retur' : 'Tolak retur',
      text: decision === 'approved' ? 'Admin akan mengembalikan dana pembeli.' : undefined,
      fields: [{ name: 'reason', label: 'Catatan untuk pembeli', type: 'textarea', minLength: 5, maxLength: 500, required: true }],
      confirm: decision === 'approved' ? 'Setujui retur' : 'Tolak retur',
      danger: decision === 'rejected',
    });
    if (values) act(`/returns/${row._id}`, { method: 'PATCH', body: { ...values, decision } }, 'Keputusan retur disimpan.');
  }
  async function updateShipment() {
    const values = await ask({
      title: 'Perbarui pengiriman',
      fields: [
        { name: 'status', label: 'Status', value: shipmentOptions[ship.status] ? ship.status : 'picked_up', options: shipmentOptions },
        { name: 'trackingNumber', label: 'Nomor resi (boleh dikosongkan)', value: ship.trackingNumber || '', maxLength: 100 },
        { name: 'note', label: 'Catatan untuk pembeli (boleh dikosongkan)', maxLength: 300 },
      ],
    });
    if (values)
      act(`/shipments/${ship._id}`, { method: 'PATCH', body: { ...values, trackingNumber: values.trackingNumber || undefined } }, 'Pengiriman diperbarui.');
  }
  return (
    <div className="stack">
      <div>
        <h2>Pesanan {shortId(o._id)}</h2>
        <p>
          {dateTime(o.createdAt)}
          {o.shippingChoice === 'in_store' && `. Dibeli di toko${o.buyerName ? ` oleh ${o.buyerName}` : ''}, ${paymentMethods[o.paymentMethod].toLowerCase()}`}
        </p>
        {orderPill(o)}
      </div>
      {buyer && waiting && !bank && (
        <div className="actions">
          <button className="btn btn-primary" disabled={busy} onClick={() => act(`/orders/${o._id}/pay`, { method: 'POST', body: {} }, 'Pembayaran simulasi berhasil.')}>
            Bayar {money(o.total)} (simulasi)
          </button>
          <button className="btn" onClick={cancel}>
            Batalkan pesanan
          </button>
        </div>
      )}
      {buyer && waiting && bank && (
        <div className="note">
          {o.transferReportedAt ? (
            <>
              <h3>Transfer sedang diperiksa</h3>
              <p>Toko mencocokkan transfer Anda dengan mutasi rekening. Anda diberi tahu setelah selesai.</p>
            </>
          ) : (
            <>
              <h3>Transfer {money(o.total)}</h3>
              <dl className="facts">
                <div>
                  <dt>Bank</dt>
                  <dd>{store.bankName}</dd>
                </div>
                <div>
                  <dt>Nomor rekening</dt>
                  <dd className="number">{store.bankAccountNumber}</dd>
                </div>
                <div>
                  <dt>Atas nama</dt>
                  <dd>{store.bankAccountHolder}</dd>
                </div>
              </dl>
              <div className="actions">
                <button className="btn btn-primary" disabled={busy} onClick={reportTransfer}>
                  Saya sudah transfer
                </button>
                <button className="btn" onClick={cancel}>
                  Batalkan pesanan
                </button>
              </div>
            </>
          )}
        </div>
      )}
      <div>
        {o.items.map((item) => (
          <div className="row" key={item.productId}>
            <span className="row-main">
              <b>{item.name}</b>
              <span>{item.quantity} barang, {money(item.unitPrice)} per barang</span>
            </span>
            {received && (
              <span className="row-side">
                <button className="link" onClick={() => review(item)}>
                  Beri ulasan
                </button>
                <button className="link" onClick={() => requestReturn(item)}>
                  Ajukan retur
                </button>
              </span>
            )}
          </div>
        ))}
      </div>
      <dl className="sums">
        <div>
          <dt>Barang</dt>
          <dd>{money(o.subtotal)}</dd>
        </div>
        {o.shippingChoice !== 'in_store' && (
          <div>
            <dt>Ongkir, {o.shipping?.carrier}</dt>
            <dd>{money(o.shippingCostSnapshot)}</dd>
          </div>
        )}
        <div className="total">
          <dt>Total</dt>
          <dd>{money(o.total)}</dd>
        </div>
        {o.refundedAmount > 0 && (
          <div>
            <dt>Dana dikembalikan</dt>
            <dd>{money(o.refundedAmount)}</dd>
          </div>
        )}
      </dl>
      {returnRows.length > 0 && (
        <Panel title="Retur">
          {returnRows.map((row) => (
            <div className="row" key={row._id}>
              <span className="row-main">
                <b>{itemName(row)}, {row.quantity} barang</b>
                <span>{row.reason}</span>
                {row.decisionReason && <span>Jawaban toko: {row.decisionReason}</span>}
              </span>
              <span className="row-side">
                <Pill status={row.status}>{row.status === 'requested' ? 'Menunggu tinjauan' : undefined}</Pill>
                {(seller || admin) && row.status === 'requested' && (
                  <>
                    <button className="link" onClick={() => decideReturn(row, 'approved')}>
                      Setujui
                    </button>
                    <button className="link link-danger" onClick={() => decideReturn(row, 'rejected')}>
                      Tolak
                    </button>
                  </>
                )}
              </span>
            </div>
          ))}
        </Panel>
      )}
      {o.shippingChoice !== 'in_store' && <Panel title="Pengiriman">
        <p>Ke {o.address}</p>
        {shipments.error && <p className="error">{shipments.error}</p>}
        {ship && (
          <>
            <p>
              {ship.carrier}
              {ship.trackingNumber && `, resi ${ship.trackingNumber}`} <Pill status={ship.status} />
            </p>
            <ul className="history">
              {ship.tracking?.toReversed().map((event, i) => (
                <li key={i}>
                  <b>{statuses[event.status] || event.status}</b>
                  {event.note && <span>{event.note}</span>}
                  <small>{dateTime(event.at)}</small>
                </li>
              ))}
            </ul>
            {(seller || admin) && o.paymentStatus === 'paid' && ship.method === 'manual' && (
              <button className="btn" onClick={updateShipment}>
                Perbarui pengiriman
              </button>
            )}
            {seller && o.paymentStatus === 'paid' && ship.method === 'automatic' && ['picked_up', 'in_transit'].includes(ship.status) && (
              <button className="btn" disabled={busy} onClick={() => act(`/shipments/${ship._id}/sync`, { method: 'POST', body: {} }, 'Status kurir simulasi diperbarui.')}>
                Majukan status kurir (simulasi)
              </button>
            )}
          </>
        )}
      </Panel>}
      {o.shippingChoice !== 'in_store' && (buyer || seller || admin) && (
        <Panel title="Percakapan">
          {messages.error ? (
            <List source={messages} />
          ) : (
            <Chat
              messages={messages.data || []}
              userId={user.id}
              draft={draft}
              onDraft={setDraft}
              onSend={async () => {
                if (await attempt(notify, () => apiCall(`/orders/${o._id}/messages`, { method: 'POST', body: { text: draft } }))) {
                  setDraft('');
                  messages.reload();
                }
              }}
            />
          )}
        </Panel>
      )}
    </div>
  );
}
