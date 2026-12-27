import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Box } from '../icons.jsx';
import { attempt, compressPhoto, money } from '../lib.js';
import { Empty, Field, List, Modal, PageTitle, Pill, ProductPhoto, ask, isAdminRole, useLoad } from '../ui.jsx';

export function SellerProducts({ role, apiCall, refresh, notify, demo }) {
  const shop = isAdminRole(role);
  const source = useLoad(apiCall, '/seller/products');
  const [editing, setEditing] = useState(null);
  const changed = () => Promise.all([source.reload(), refresh()]);
  async function setActive(p, active) {
    if (!active && !(await ask({ title: `Sembunyikan ${p.name}?`, text: 'Pembeli tidak dapat melihatnya. Anda dapat menampilkannya lagi.', confirm: 'Sembunyikan', danger: true })))
      return;
    await attempt(
      notify,
      async () => {
        await apiCall(`/products/${p._id}`, { method: 'PATCH', body: { active } });
        await changed();
      },
      active ? 'Produk ditampilkan.' : 'Produk disembunyikan.'
    );
  }
  async function sell(p) {
    const values = await ask({
      title: `Jual ${p.name}`,
      text: `Untuk pembeli yang datang ke toko. Harga ${money(p.price)}, stok ${p.stock}.`,
      fields: [
        { name: 'quantity', label: 'Jumlah', type: 'number', min: 1, max: p.stock, value: 1, required: true },
        { name: 'method', label: 'Dibayar lewat', value: 'cash', options: { cash: 'Tunai', transfer: 'Transfer', qris: 'QRIS' } },
        { name: 'buyerName', label: 'Nama pembeli (boleh dikosongkan)', maxLength: 80 },
      ],
      confirm: 'Catat penjualan',
    });
    if (values)
      await attempt(
        notify,
        async () => {
          await apiCall(`/products/${p._id}/sale`, { method: 'POST', body: { ...values, quantity: Number(values.quantity) } });
          await changed();
        },
        'Penjualan dicatat dan stok berkurang.'
      );
  }
  return (
    <div className="page">
      <PageTitle
        title={shop ? 'Barang jualan' : 'Produk saya'}
        description="Harga, stok, foto, dan ongkir yang dilihat pembeli."
        action={
          <button className="btn btn-primary" onClick={() => setEditing({})}>
            <Plus size={18} /> Tambah produk
          </button>
        }
      />
      <List source={source} empty={{ icon: Box, title: 'Belum ada produk', text: 'Tambahkan produk pertama untuk mulai berjualan.', action: 'Tambah produk', onAction: () => setEditing({}) }}>
        {(p) => (
          <div className="row" key={p._id}>
            <ProductPhoto product={p} size={34} />
            <span className="row-main">
              <b>{p.name}</b>
              <span>
                {money(p.price)}, stok {p.stock}, {p.condition === 'used' ? 'bekas' : 'baru'}
              </span>
              <span>{p.shippingType === 'manual' ? `${p.manualCourier}, ongkir ${money(p.manualShippingCost)}` : 'Kurir otomatis (simulasi)'}</span>
            </span>
            <span className="row-side">
              <Pill status={p.active ? 'active' : 'inactive'}>{p.active ? 'Tampil' : 'Disembunyikan'}</Pill>
              {shop && p.stock > 0 && (
                <button className="link" onClick={() => sell(p)}>
                  Jual di toko
                </button>
              )}
              <button className="link" onClick={() => setEditing(p)}>
                Ubah
              </button>
              <button className="link" onClick={() => setActive(p, !p.active)}>
                {p.active ? 'Sembunyikan' : 'Tampilkan'}
              </button>
            </span>
          </div>
        )}
      </List>
      {editing && (
        <Modal onClose={() => setEditing(null)} label="Produk">
          <ProductForm
            product={editing}
            demo={demo}
            onSave={async (body) => {
              await apiCall(editing._id ? `/products/${editing._id}` : '/products', { method: editing._id ? 'PATCH' : 'POST', body });
              setEditing(null);
              notify('Produk disimpan.');
              await changed();
            }}
          />
        </Modal>
      )}
    </div>
  );
}

function ProductForm({ product: p, demo, onSave }) {
  const isNew = !p._id;
  const [form, setForm] = useState({
    name: p.name || '',
    category: 'Aksesori',
    price: p.price ?? '',
    stock: p.stock ?? 1,
    condition: 'new',
    checklist: '',
    damageNotes: '',
    description: p.description || '',
    shippingType: p.shippingType || 'manual',
    manualCourier: p.manualCourier || '',
    manualShippingCost: p.manualShippingCost ?? '',
  });
  const [photo, setPhoto] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (name, props) => <Field value={form[name]} onChange={(v) => setForm({ ...form, [name]: v })} {...props} />;
  const manual = form.shippingType === 'manual';
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const body = {
      name: form.name,
      description: form.description,
      price: Number(form.price),
      stock: Number(form.stock),
      ...(photo ? { photo } : {}),
      ...(manual ? { manualCourier: form.manualCourier, manualShippingCost: Number(form.manualShippingCost) } : {}),
      ...(isNew
        ? {
            category: form.category,
            condition: form.condition,
            shippingType: form.shippingType,
            ...(form.condition === 'used'
              ? { conditionChecklist: form.checklist.split(',').map((x) => x.trim()).filter(Boolean), damageNotes: form.damageNotes }
              : {}),
          }
        : {}),
    };
    await attempt(setError, () => onSave(body));
    setBusy(false);
  }
  return (
    <form className="stack" onSubmit={submit}>
      <h2>{isNew ? 'Tambah produk' : 'Ubah produk'}</h2>
      {field('name', { label: 'Nama produk', minLength: 3, maxLength: 120, required: true })}
      <div className="form-row">
        {field('price', { label: 'Harga (Rp)', type: 'number', min: 0, max: 1000000000, required: true })}
        {field('stock', { label: 'Stok', type: 'number', min: 0, max: 100000, required: true })}
      </div>
      {isNew && (
        <div className="form-row">
          {field('category', { label: 'Kategori', minLength: 2, maxLength: 60, required: true })}
          {field('condition', { label: 'Kondisi', options: { new: 'Baru', used: 'Bekas' } })}
        </div>
      )}
      {isNew && form.condition === 'used' && (
        <>
          {field('checklist', { label: 'Yang sudah diperiksa, pisahkan dengan koma', placeholder: 'Layar normal, baterai sehat', required: true })}
          {field('damageNotes', { label: 'Kekurangan barang', maxLength: 500, required: true })}
        </>
      )}
      {field('description', { label: 'Deskripsi', type: 'textarea', minLength: 10, maxLength: 1600, required: true })}
      <div className="field">
        <label htmlFor="foto-produk">Foto {isNew ? '(boleh dikosongkan)' : 'baru (boleh dikosongkan)'}</label>
        <input
          id="foto-produk"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files[0];
            if (file) attempt(setError, async () => setPhoto(await compressPhoto(file)));
          }}
        />
        {photo && (
          <div className="thumbs">
            <img src={photo} alt="Pratinjau foto produk" />
          </div>
        )}
      </div>
      {demo && (isNew || p.shippingType === 'automatic') &&
        field('shippingType', { label: 'Pengiriman', options: { manual: 'Kurir dan ongkir saya tentukan', automatic: 'Kurir otomatis (simulasi)' } })}
      {manual && (
        <div className="form-row">
          {field('manualCourier', { label: 'Kurir', placeholder: 'JNE REG', maxLength: 80, required: true })}
          {field('manualShippingCost', { label: 'Ongkir (Rp)', type: 'number', min: 0, max: 1000000000, required: true })}
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary" disabled={busy}>
        {busy ? 'Menyimpan…' : 'Simpan produk'}
      </button>
    </form>
  );
}
