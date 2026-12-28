import { useContext, useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { Box, UserRound, Wallet, Wrench } from '../icons.jsx';
import { attempt, deviceTypes, displayEmail, money, roles } from '../lib.js';
import { Empty, Field, List, PageTitle, Panel, Pill, Row, ServiceRow, Stats, StoreContext, ask, useLoad } from '../ui.jsx';
import { ConditionFields, emptyCondition } from './Condition.jsx';
import { PhotoField, categoriesFor } from './Services.jsx';

// Halaman pertama pemilik dan admin toko.
export function OwnerHome({ user, apiCall, services, orders, categories, onNavigate, onService }) {
  const store = useContext(StoreContext);
  const { data, error } = useLoad(apiCall, '/admin/overview');
  const rent = useLoad(apiCall, '/rent').data;
  const owner = user.roles.includes('super_admin');
  const count = (status) => services.filter((s) => s.status === status).length;
  const waiting = services.filter((s) => s.status === 'requested');
  const unpaid = rent?.invoices?.filter((i) => i.status === 'unpaid').length;
  const todo = [
    [data?.lowParts, 'suku cadang hampir habis', 'parts'],
    [orders.filter((o) => o.paymentStatus === 'pending' && o.transferReportedAt).length, 'transfer pembeli perlu diperiksa', 'payments'],
    [data?.openWarrantyClaims, 'klaim garansi baru', 'claims'],
    [data?.openDisputes, 'masalah dilaporkan pelanggan', 'disputes'],
    [data?.pendingApplications, 'pengajuan peran', 'roles'],
  ].filter(([total]) => total > 0);
  const setup = [
    [store.storeName, 'Isi nama toko', 'store'],
    [store.logoVersion, 'Pasang logo', 'store'],
    [store.contactPhone && store.contactAddress, 'Isi nomor WhatsApp dan alamat', 'store'],
    [store.openHours, 'Isi jam buka', 'store'],
    [!owner || store.bankAccountNumber, 'Isi rekening untuk pembayaran transfer', 'store'],
    [categories.some((c) => c.updatedAt !== c.createdAt), 'Sesuaikan jenis servis dan harganya', 'categories'],
  ].filter(([done]) => !done);
  return (
    <>
      <div className="actions quick-actions">
        <button className="btn btn-primary btn-large" onClick={() => onNavigate('intake')}>
          <Plus size={20} /> Terima servis
        </button>
        <button className="btn btn-large" onClick={() => onNavigate('products')}>
          <Box size={24} /> Barang jualan
        </button>
        {store.plan !== 'basic' && (
          <button className="btn btn-large" onClick={() => onNavigate('cash')}>
            <Wallet size={24} /> Kas
          </button>
        )}
        {owner && (
          <button className="btn btn-large" onClick={() => onNavigate('staff')}>
            <UserRound size={24} /> Karyawan
          </button>
        )}
      </div>
      {setup.length > 0 && (
        <Panel title="Lengkapi toko Anda" text={`${setup.length} hal belum diisi. Pelanggan melihatnya di halaman toko.`}>
          {setup.map(([, title, tab]) => (
            <Row key={title} title={title} onClick={() => onNavigate('admin', tab)} />
          ))}
        </Panel>
      )}
      {error && <p className="error">{error}</p>}
      <Stats
        items={[
          ['Sedang dikerjakan', services.filter((s) => !['requested', 'completed', 'delivered', 'cancelled'].includes(s.status)).length],
          ['Siap diambil', count('completed')],
          ['Pendapatan servis', data && money(data.serviceRevenue)],
          ['Penjualan barang', data && money(data.orderRevenue)],
        ]}
      />
      {(todo.length > 0 || unpaid > 0) && (
        <Panel title="Perlu ditangani">
          {unpaid > 0 && <Row title={`${unpaid} tagihan sewa belum dibayar`} onClick={() => onNavigate('rent')} />}
          {todo.map(([total, label, tab]) => (
            <Row key={tab} title={`${total} ${label}`} onClick={() => (tab === 'parts' ? onNavigate('parts') : onNavigate('admin', tab))} />
          ))}
        </Panel>
      )}
      <Panel title="Servis yang belum ada teknisinya" action="Semua servis" onAction={() => onNavigate('tickets')}>
        {waiting.slice(0, 8).map((s) => (
          <ServiceRow key={s._id} service={s} onClick={() => onService(s._id)} />
        ))}
        {!waiting.length && (
          <Empty icon={Wrench} title="Semua sudah ada yang mengerjakan" text="Permintaan dari situs muncul di sini." />
        )}
      </Panel>
    </>
  );
}

export function IntakePage({ user, role, apiCall, notify, refresh, categories, technicians, onNavigate, onService }) {
  const manager = !role.startsWith('technician');
  const { plan } = useContext(StoreContext);
  const [condition, setCondition] = useState(emptyCondition);
  const [form, setForm] = useState({
    customerName: '',
    customerPhone: '',
    type: 'Phone',
    brand: '',
    model: '',
    categoryId: '',
    complaint: '',
    accessories: '',
    technicianId: user.id,
  });
  const [media, setMedia] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (name, props) => <Field value={form[name]} onChange={(v) => setForm((old) => ({ ...old, [name]: v }))} {...props} />;
  const relevant = categoriesFor(categories, form.type);
  const category = relevant.find((c) => c._id === form.categoryId) || relevant[0];
  async function submit(e) {
    e.preventDefault();
    if (!category) return setError('Tambahkan jenis servis untuk perangkat ini di Kelola toko.');
    setBusy(true);
    setError('');
    await attempt(setError, async () => {
      const { type, brand, model, categoryId: _categoryId, technicianId, ...rest } = form;
      const ticket = await apiCall('/services/walk-in', {
        method: 'POST',
        body: {
          ...rest,
          device: { type, brand, model },
          category: category.name,
          media,
          condition,
          ...(technicianId ? { technicianId } : {}),
        },
      });
      await refresh();
      notify('Servis dicatat. Cetak notanya untuk pelanggan.');
      onNavigate('tickets');
      onService(ticket._id);
    });
    setBusy(false);
  }
  return (
    <div className="page">
      <PageTitle title="Terima servis" description="Untuk pelanggan yang datang langsung. Pelanggan tidak perlu membuat akun." />
      <form className="stack intake" onSubmit={submit}>
        <div className="form-row">
          {field('customerName', { label: 'Nama pelanggan', minLength: 2, maxLength: 80, autoComplete: 'off', required: true })}
          {field('customerPhone', {
            label: 'Nomor HP atau WhatsApp',
            type: 'tel',
            pattern: '[+0-9][0-9 \\-]{7,}',
            title: 'Isi angka saja, minimal delapan digit',
            maxLength: 30,
            autoComplete: 'off',
            required: true,
          })}
        </div>
        <div className="form-row">
          {field('type', { label: 'Jenis perangkat', options: deviceTypes })}
          {field('brand', { label: 'Merek', placeholder: 'Samsung', maxLength: 50, required: true })}
        </div>
        <div className="form-row">
          {field('model', { label: 'Model', placeholder: 'Galaxy A54', maxLength: 80, required: true })}
          {field('categoryId', {
            label: 'Jenis servis',
            value: category?._id,
            options: Object.fromEntries(relevant.map((c) => [c._id, c.name])),
          })}
        </div>
        {field('complaint', { label: 'Keluhan', type: 'textarea', minLength: 5, maxLength: 1500, required: true })}
        <div className="form-row">
          {field('accessories', { label: 'Kelengkapan yang dititipkan', placeholder: 'Casing, charger', maxLength: 200 })}
          {manager &&
            field('technicianId', {
              label: 'Dikerjakan oleh',
              options: {
                [user.id]: 'Saya sendiri',
                ...Object.fromEntries(technicians.filter((t) => t.userId !== user.id).map((t) => [t.userId, t.user?.name || 'Teknisi'])),
                '': 'Tentukan nanti',
              },
            })}
        </div>
        <ConditionFields value={condition} onChange={setCondition} />
        {plan !== 'basic' && <PhotoField media={media} setMedia={setMedia} setError={setError} />}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary btn-large" disabled={busy}>
          {busy ? 'Menyimpan…' : 'Simpan servis'}
        </button>
      </form>
    </div>
  );
}

export function TicketsPage({ apiCall, services, onNavigate, onService }) {
  const [state, setState] = useState('open');
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text]);
  const source = useLoad(apiCall, `/services?state=${state}&q=${encodeURIComponent(q)}`);
  const { reload } = source;
  // Tiket yang baru diubah dari jendela detail ikut diperbarui di daftar ini.
  useEffect(() => {
    reload();
  }, [services, reload]);
  return (
    <div className="page">
      <PageTitle
        title="Daftar servis"
        action={
          <button className="btn btn-primary" onClick={() => onNavigate('intake')}>
            <Plus size={18} /> Terima servis
          </button>
        }
      />
      <label className="search">
        <Search size={20} />
        <input type="search" aria-label="Cari servis" placeholder="Cari nama, nomor HP, perangkat, atau nomor tiket" value={text} onChange={(e) => setText(e.target.value)} maxLength={80} />
      </label>
      <div className="tabs" role="tablist">
        {[['open', 'Berjalan'], ['done', 'Selesai']].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={state === id} onClick={() => setState(id)}>
            {label}
          </button>
        ))}
      </div>
      <List
        source={source}
        empty={{
          icon: Wrench,
          title: q ? 'Tidak ada servis yang cocok' : 'Belum ada servis di sini',
          text: q ? 'Periksa ejaan atau cari di tab lain.' : 'Servis yang Anda terima dan permintaan dari situs muncul di sini.',
        }}
      >
        {(s) => <ServiceRow key={s._id} service={s} showCustomer onClick={() => onService(s._id)} />}
      </List>
      {source.data?.length === 100 && <p>Menampilkan 100 terbaru. Pakai pencarian untuk tiket yang lebih lama.</p>}
    </div>
  );
}

export async function askNewPassword(apiCall, notify, account) {
  const values = await ask({
    title: `Kata sandi baru untuk ${account.name}`,
    text: 'Akun ini langsung keluar dari semua perangkat. Sampaikan kata sandi barunya, lalu minta ia menggantinya di bagian Akun.',
    fields: [{ name: 'password', label: 'Kata sandi baru, minimal 8 karakter', minLength: 8, maxLength: 72, autoComplete: 'off', required: true }],
    confirm: 'Atur kata sandi',
  });
  if (values)
    await attempt(notify, () => apiCall(`/admin/users/${account._id}/password`, { method: 'POST', body: values }), 'Kata sandi baru berlaku.');
}

const staffRoles = {
  technician_internal: 'Teknisi: menerima dan mengerjakan servis',
  admin: 'Admin toko: servis, barang, pembayaran, dan pengaturan',
};
export function StaffPage({ user, apiCall, notify, refresh }) {
  const { plan } = useContext(StoreContext);
  const source = useLoad(apiCall, '/admin/users?staff=1');
  const reload = () => Promise.all([source.reload(), refresh()]);
  const owner = user.roles.includes('super_admin');
  async function add() {
    const values = await ask({
      title: 'Tambah karyawan',
      text: 'Karyawan masuk dengan email dan kata sandi ini. Minta ia menggantinya di bagian Akun.',
      fields: [
        { name: 'role', label: 'Tugas', value: 'technician_internal', options: staffRoles },
        { name: 'name', label: 'Nama', minLength: 2, maxLength: 80, autoComplete: 'off', required: true },
        { name: 'phone', label: 'Nomor HP (boleh dikosongkan)', type: 'tel', maxLength: 30, autoComplete: 'off' },
        { name: 'email', label: 'Email untuk masuk', type: 'email', maxLength: 180, autoComplete: 'off', required: true },
        { name: 'password', label: 'Kata sandi awal, minimal 8 karakter', minLength: 8, maxLength: 72, autoComplete: 'off', required: true },
      ],
      confirm: 'Tambah karyawan',
    });
    if (values)
      await attempt(
        notify,
        async () => {
          await apiCall('/admin/staff', { method: 'POST', body: values });
          await reload();
        },
        `${values.name} sudah dapat masuk.`
      );
  }
  async function setCommission(u) {
    const values = await ask({
      title: `Komisi ${u.name}`,
      text: 'Persen dari biaya servis setelah dikurangi modal suku cadang. Berlaku untuk servis yang dibayar mulai sekarang.',
      fields: [{ name: 'percent', label: 'Komisi (%)', type: 'number', min: 0, max: 100, step: 'any', value: u.commissionPercent || 0, required: true }],
    });
    if (values)
      await attempt(
        notify,
        async () => {
          await apiCall(`/admin/users/${u._id}/commission`, { method: 'PATCH', body: { percent: Number(values.percent) } });
          await reload();
        },
        'Komisi disimpan.'
      );
  }
  async function setStatus(u) {
    const active = u.status === 'suspended';
    const values = await ask({
      title: active ? `Aktifkan ${u.name}` : `Nonaktifkan ${u.name}`,
      text: active ? undefined : 'Ia langsung keluar dan tidak dapat masuk lagi. Riwayat kerjanya tetap ada.',
      fields: [{ name: 'reason', label: 'Alasan', minLength: 5, maxLength: 500, required: true }],
      confirm: active ? 'Aktifkan' : 'Nonaktifkan',
      danger: !active,
    });
    if (values)
      await attempt(
        notify,
        async () => {
          await apiCall(`/admin/users/${u._id}/status`, { method: 'PATCH', body: { ...values, status: active ? 'active' : 'suspended' } });
          await reload();
        },
        active ? 'Akun diaktifkan.' : 'Akun dinonaktifkan.'
      );
  }
  return (
    <div className="page">
      <PageTitle
        title="Karyawan"
        description={`Orang yang dapat masuk dan bekerja di toko Anda.${plan === 'basic' ? ' Paket Dasar memuat 2 karyawan aktif selain pemilik.' : ''}`}
        action={
          owner && (
            <button className="btn btn-primary" onClick={add}>
              <Plus size={18} /> Tambah karyawan
            </button>
          )
        }
      />
      <List source={source} empty={{ icon: UserRound, title: 'Belum ada karyawan', text: 'Tambahkan teknisi atau admin toko.' }}>
        {(u) => (
          <Row
            key={u._id}
            icon={UserRound}
            title={u._id === user.id ? `${u.name} (Anda)` : u.name}
            text={u.roles.filter((r) => r !== 'customer').map((r) => roles[r]).join(', ')}
            note={[displayEmail(u.email), u.phone, plan !== 'basic' && u.commissionPercent > 0 && `komisi ${u.commissionPercent.toLocaleString('id-ID')}%`].filter(Boolean).join(', ')}
          >
            {u.status === 'suspended' && <Pill status="suspended">Dinonaktifkan</Pill>}
            {owner && !u.roles.includes('super_admin') && (
              <>
                {plan !== 'basic' && (
                  <button className="link" onClick={() => setCommission(u)}>
                    Atur komisi
                  </button>
                )}
                <button className="link" onClick={() => askNewPassword(apiCall, notify, u)}>
                  Atur kata sandi
                </button>
                <button className={u.status === 'suspended' ? 'link' : 'link link-danger'} onClick={() => setStatus(u)}>
                  {u.status === 'suspended' ? 'Aktifkan' : 'Nonaktifkan'}
                </button>
              </>
            )}
          </Row>
        )}
      </List>
    </div>
  );
}
