import { useEffect, useState } from 'react';
import { ArrowRight, Box, Check, Plus, X } from 'lucide-react';
import { money } from '../lib.js';
import { Field, PageTitle, Empty } from '../ui.jsx';

export function SellerProducts({ user, apiCall, products, refresh, notify, onLogin }) {
  if (!user)
    return (
      <div className="inner-page">
        <PageTitle
          kicker="KATALOG SELLER"
          title={
            <>
              Produk pilihan.
              <br />
              <em>Dipercaya pembeli.</em>
            </>
          }
          description="Masuk dengan akun seller untuk mengelola katalog dan stok Anda."
        />
        <button className="button button-dark" onClick={onLogin}>
          Masuk <ArrowRight size={14} />
        </button>
      </div>
    );
  return (
    <div className="seller-products-inner">
      <PageTitle
        kicker="KATALOG TOKO ANDA"
        title={
          <>
            Semua produk.
            <br />
            <em>Semua dalam kendali.</em>
          </>
        }
        description="Atur stok, metode pengiriman, dan ongkir yang akan terlihat pembeli saat checkout."
        action={
          <button
            className="button button-dark"
            onClick={() => window.dispatchEvent(new Event('new-seller-product'))}
          >
            <Plus size={15} /> Tambah produk
          </button>
        }
      />
      <div className="seller-product-list">
        {products.map((p) => (
          <article className="seller-product-row" key={p._id}>
            <span>{p.image || '📦'}</span>
            <div>
              <b>{p.name}</b>
              <small>
                {p.sku} · {p.condition === 'used' ? 'Bekas' : 'Baru'} · {money(p.price)}
              </small>
            </div>
            <span className="seller-product-shipping">
              {p.shippingType === 'manual'
                ? `${p.manualCourier || 'Kurir manual'} · ${money(p.manualShippingCost)}`
                : 'Logistik otomatis'}
            </span>
            <label className="stock-edit">
              Stok
              <input
                type="number"
                min="0"
                max="100000"
                key={p.stock}
                defaultValue={p.stock}
                onBlur={async (e) => {
                  if (e.target.value === '') e.target.value = p.stock;
                  if (Number(e.target.value) === p.stock) return;
                  try {
                    await apiCall(`/products/${p._id}`, {
                      method: 'PATCH',
                      body: { stock: Number(e.target.value) },
                    });
                    await refresh();
                  } catch (err) {
                    notify(err.message);
                  }
                }}
              />
            </label>
            <span className={`status-pill ${p.active ? 'status-delivered' : 'status-cancelled'}`}>
              {p.active ? 'Aktif' : 'Nonaktif'}
            </span>
          </article>
        ))}
        {!products.length && (
          <Empty
            icon={Box}
            title="Katalog Anda masih kosong"
            text="Tambahkan produk untuk mulai menerima pesanan dari pelanggan."
            action="Tambah produk"
            onAction={() => window.dispatchEvent(new Event('new-seller-product'))}
          />
        )}
      </div>
      <NewProductListener apiCall={apiCall} refresh={refresh} notify={notify} />
    </div>
  );
}

export function NewProductListener({ apiCall, refresh, notify }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const fn = () => setOpen(true);
    window.addEventListener('new-seller-product', fn);
    return () => window.removeEventListener('new-seller-product', fn);
  }, []);
  return open ? (
    <NewProductModal
      apiCall={apiCall}
      refresh={refresh}
      notify={notify}
      onClose={() => setOpen(false)}
    />
  ) : null;
}

export function NewProductModal({ apiCall, refresh, notify, onClose }) {
  const [form, setForm] = useState({
      name: '',
      category: 'Aksesori',
      price: 0,
      stock: 1,
      condition: 'new',
      shippingType: 'automatic',
      manualCourier: 'JNE REG',
      manualShippingCost: 18000,
      description: '',
      image: '📦',
      conditionChecklist: [],
      damageNotes: '',
    }),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        stock: Number(form.stock),
        manualShippingCost: Number(form.manualShippingCost),
        conditionChecklist: form.condition === 'used' ? form.conditionChecklist : undefined,
        damageNotes: form.condition === 'used' ? form.damageNotes : undefined,
      };
      await apiCall('/products', { method: 'POST', body: payload });
      await refresh();
      notify('Produk ditambahkan ke katalog.');
      onClose();
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="new-product-modal">
      <button className="modal-x" onClick={onClose}>
        <X size={18} />
      </button>
      <span className="tiny-label">KATALOG SELLER</span>
      <h2>Tambahkan produk.</h2>
      <p>Informasi kondisi dan pengiriman akan terlihat sebelum checkout.</p>
      <form className="stack-form" onSubmit={submit}>
        <Field
          label="Nama produk"
          value={form.name}
          onChange={(v) => setForm({ ...form, name: v })}
          required
          maxLength={120}
        />
        <div className="form-row">
          <Field
            label="Kategori"
            value={form.category}
            onChange={(v) => setForm({ ...form, category: v })}
            required
            maxLength={60}
          />
          <Field
            label="Harga (Rp)"
            value={form.price}
            onChange={(v) => setForm({ ...form, price: v })}
            type="number"
            min="0"
            required
          />
        </div>
        <div className="form-row">
          <Field
            label="Stok"
            value={form.stock}
            onChange={(v) => setForm({ ...form, stock: v })}
            type="number"
            min="0"
            required
          />
          <Field
            label="Kondisi"
            value={form.condition}
            onChange={(v) => setForm({ ...form, condition: v })}
          >
            <select
              value={form.condition}
              onChange={(e) => setForm({ ...form, condition: e.target.value })}
            >
              <option value="new">Baru</option>
              <option value="used">Bekas</option>
            </select>
          </Field>
        </div>
        {form.condition === 'used' && (
          <>
            <Field
              label="Checklist kondisi (pisahkan koma)"
              value={form.conditionChecklist.join(', ')}
              onChange={(v) =>
                setForm({
                  ...form,
                  conditionChecklist: v
                    .split(',')
                    .map((x) => x.trim())
                    .filter(Boolean),
                })
              }
              placeholder="Layar mulus, baterai sehat, fungsi normal"
              required
            />
            <Field
              label="Catatan kerusakan/kekurangan"
              value={form.damageNotes}
              onChange={(v) => setForm({ ...form, damageNotes: v })}
              required
            />
          </>
        )}
        <Field
          label="Deskripsi"
          value={form.description}
          onChange={(v) => setForm({ ...form, description: v })}
          required
          maxLength={1600}
        >
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            required
            minLength={10}
            maxLength={1600}
            rows={3}
          />
        </Field>
        <Field
          label="Emoji produk"
          value={form.image}
          onChange={(v) => setForm({ ...form, image: v })}
          maxLength={20}
        />
        <div className="checkout-shipping-label">
          <b>Pengiriman hybrid</b>
          <small>Tetapkan metode. Ongkir manual akan dikunci saat checkout.</small>
        </div>
        <Field
          label="Metode"
          value={form.shippingType}
          onChange={(v) => setForm({ ...form, shippingType: v })}
        >
          <select
            value={form.shippingType}
            onChange={(e) => setForm({ ...form, shippingType: e.target.value })}
          >
            <option value="automatic">Logistik otomatis simulasi</option>
            <option value="manual">Kurir & ongkir ditetapkan seller</option>
          </select>
        </Field>
        {form.shippingType === 'manual' && (
          <div className="form-row">
            <Field
              label="Kurir"
              value={form.manualCourier}
              onChange={(v) => setForm({ ...form, manualCourier: v })}
              required
              maxLength={80}
            />
            <Field
              label="Ongkir (Rp)"
              value={form.manualShippingCost}
              onChange={(v) => setForm({ ...form, manualShippingCost: v })}
              type="number"
              min="0"
              required
            />
          </div>
        )}
        {error && <p className="form-error">{error}</p>}
        <button className="button button-dark button-full" disabled={busy}>
          {busy ? 'Menyimpan...' : 'Simpan produk'} <Check size={14} />
        </button>
      </form>
    </div>
  );
}
