import { useEffect, useState } from 'react';
import { Bell, Package, Wrench } from '../icons.jsx';
import { attempt, date, dateTime, displayEmail, methods, money, roles } from '../lib.js';
import { Empty, Field, Loading, OrderRow, PageTitle, Panel, Pill, Row, ServiceRow, Stats, ask, isAdminRole, useLoad } from '../ui.jsx';
import { Invitations } from './Business.jsx';
import { TenantsHome } from './Platform.jsx';
import { OwnerHome } from './Store.jsx';
import WhatsAppSettings from '../WhatsAppSettings.jsx';

const closed = ['delivered', 'cancelled'];
const isOpen = (s) => !closed.includes(s.status);

export function Dashboard(props) {
  const { user, role, platform, apiCall, notify, onUser, onSession, onApply, onLogout } = props;
  const technician = role.startsWith('technician');
  const View = technician
    ? TechnicianView
    : role === 'seller'
      ? SellerView
      : role === 'business'
        ? BusinessView
        : isAdminRole(role)
          ? platform
            ? TenantsHome
            : OwnerHome
          : CustomerView;
  const switchRole = (activeRole) =>
    attempt(notify, async () => {
      onUser((await apiCall('/auth/profile', { method: 'PATCH', body: { activeRole } })).user);
    });
  async function rename() {
    const values = await ask({ title: 'Ubah nama', fields: [{ name: 'name', label: 'Nama', value: user.name, minLength: 2, maxLength: 80, required: true }] });
    if (values)
      attempt(notify, async () => onUser((await apiCall('/auth/profile', { method: 'PATCH', body: values })).user), 'Nama disimpan.');
  }
  async function changeCredentials(what) {
    const values = await ask({
      title: what === 'email' ? 'Ganti email' : 'Ganti kata sandi',
      text: 'Perangkat lain yang memakai akun ini akan keluar.',
      fields: [
        what === 'email'
          ? { name: 'email', label: 'Email baru', type: 'email', maxLength: 180, autoComplete: 'email', required: true }
          : { name: 'password', label: 'Kata sandi baru, minimal 8 karakter', type: 'password', minLength: 8, maxLength: 72, autoComplete: 'new-password', required: true },
        ...(what === 'email' ? [] : [{ name: 'repeat', label: 'Ulangi kata sandi baru', type: 'password', maxLength: 72, autoComplete: 'new-password', required: true }]),
        { name: 'current', label: 'Kata sandi saat ini', type: 'password', maxLength: 72, autoComplete: 'current-password', required: true },
      ],
    });
    if (!values) return;
    const { repeat, ...body } = values;
    if (what === 'password' && repeat !== body.password) return notify('Ulangan kata sandi tidak sama. Coba lagi.');
    attempt(
      notify,
      async () => onSession(await apiCall('/auth/credentials', { method: 'POST', body })),
      what === 'email' ? 'Email diganti. Pakai email baru saat masuk.' : 'Kata sandi diganti.'
    );
  }
  return (
    <div className="page">
      <PageTitle
        title={`Halo, ${user.name.split(' ')[0]}`}
        description={platform && isAdminRole(role) ? 'Toko penyewa dan tagihan sewanya.' : `Anda masuk sebagai ${roles[role].toLowerCase()}.`}
      />
      {!isAdminRole(role) && <Invitations apiCall={apiCall} notify={notify} onUser={onUser} />}
      <View {...props} key={role} />
      {role === 'seller' && <PayoutPanel {...props} />}
      <Panel title="Akun">
        <dl className="facts">
          <div>
            <dt>Nama</dt>
            <dd>{user.name}</dd>
          </div>
          <div>
            <dt>Email</dt>
            <dd>{displayEmail(user.email)}</dd>
          </div>
        </dl>
        <div className="actions">
          <button className="btn" onClick={rename}>
            Ubah nama
          </button>
          <button className="btn" onClick={() => changeCredentials('email')}>
            Ganti email
          </button>
          <button className="btn" onClick={() => changeCredentials('password')}>
            Ganti kata sandi
          </button>
        </div>
        {user.roles.length > 1 && (
          <Field
            label="Tampilkan ruang kerja sebagai"
            value={role}
            onChange={switchRole}
            options={Object.fromEntries(user.roles.map((r) => [r, roles[r] || r]))}
          />
        )}
        <WhatsAppSettings user={user} apiCall={apiCall} notify={notify} onSaved={onUser} />
        <div className="actions">
          {!isAdminRole(role) && (
            <button className="btn" onClick={onApply}>
              Ajukan peran lain
            </button>
          )}
          <button className="btn" onClick={onLogout}>
            Keluar
          </button>
        </div>
      </Panel>
    </div>
  );
}

function CustomerView({ services, orders, loading, onNavigate, onService, onOrder }) {
  const active = services.filter(isOpen);
  const rest = services.filter((s) => !isOpen(s));
  return (
    <>
      <Panel title="Servis berjalan" action="Buat permintaan" onAction={() => onNavigate('services')}>
        {active.map((s) => (
          <ServiceRow key={s._id} service={s} onClick={() => onService(s._id)} />
        ))}
        {!active.length &&
          (loading ? (
            <Loading />
          ) : (
            <Empty
              icon={Wrench}
              title="Belum ada servis berjalan"
              text="Ceritakan kerusakan perangkat Anda, lalu tunggu rincian biayanya."
              action="Buat permintaan servis"
              onAction={() => onNavigate('services')}
            />
          ))}
      </Panel>
      {orders.length > 0 && (
        <Panel title="Pesanan terbaru" action="Semua pesanan" onAction={() => onNavigate('orders')}>
          {orders.slice(0, 3).map((o) => (
            <OrderRow key={o._id} order={o} onClick={() => onOrder(o)} />
          ))}
        </Panel>
      )}
      {rest.length > 0 && (
        <Panel title="Riwayat servis">
          {rest.map((s) => (
            <ServiceRow key={s._id} service={s} onClick={() => onService(s._id)} />
          ))}
        </Panel>
      )}
    </>
  );
}

const taskFilters = {
  open: ['Berjalan', isOpen],
  new: ['Baru', (s) => s.status === 'requested'],
  waiting: ['Menunggu persetujuan', (s) => s.status === 'awaiting_approval'],
  done: ['Selesai', (s) => !isOpen(s)],
};
function TechnicianView({ user, services, loading, onService, apiCall, notify }) {
  const [filter, setFilter] = useState('open');
  const profile = useLoad(apiCall, '/technician/profile');
  const p = profile.data;
  const shown = services.filter(taskFilters[filter][1]);
  const save = (body, message) =>
    attempt(
      notify,
      async () => {
        await apiCall('/technician/profile', { method: 'PATCH', body });
        await profile.reload();
      },
      message
    );
  async function edit() {
    const list = (value) => value.split(',').map((x) => x.trim()).filter(Boolean);
    const values = await ask({
      title: 'Profil teknisi',
      fields: [
        { name: 'skills', label: 'Keahlian, pisahkan dengan koma', value: p.skills.join(', '), maxLength: 500 },
        { name: 'areas', label: 'Wilayah kunjungan, pisahkan dengan koma', value: p.areas.join(', '), maxLength: 500 },
        ...Object.entries(methods).map(([id, label]) => ({ name: id, label, type: 'checkbox', value: p.methods.includes(id) })),
      ],
    });
    if (values)
      save(
        { skills: list(values.skills), areas: list(values.areas), methods: Object.keys(methods).filter((id) => values[id]) },
        'Profil teknisi disimpan.'
      );
  }
  return (
    <>
      {profile.error && <p className="error">{profile.error}</p>}
      {p && !p.verified && (
        <p className="note">Admin belum memverifikasi profil Anda, jadi tugas baru belum dapat diterima.</p>
      )}
      <Stats
        items={[
          ['Tugas berjalan', services.filter((s) => isOpen(s) && String(s.technicianId) === user.id).length],
          ['Menunggu persetujuan', services.filter((s) => s.status === 'awaiting_approval').length],
          ['Sudah diserahkan', services.filter((s) => s.status === 'delivered').length],
        ]}
      />
      <Panel title="Tugas">
        <div className="tabs" role="tablist">
          {Object.entries(taskFilters).map(([id, [label, test]]) => (
            <button key={id} role="tab" aria-selected={filter === id} onClick={() => setFilter(id)}>
              {label} ({services.filter(test).length})
            </button>
          ))}
        </div>
        {shown.map((s) => (
          <ServiceRow key={s._id} service={s} onClick={() => onService(s._id)} />
        ))}
        {!shown.length &&
          (loading ? <Loading /> : <Empty icon={Wrench} title="Tidak ada tugas di sini" text="Tugas muncul saat pelanggan membuat permintaan atau admin menugaskan Anda." />)}
      </Panel>
      {p && (
        <Panel title="Profil teknisi" action="Ubah profil" onAction={edit}>
          <Field
            type="checkbox"
            label="Saya siap menerima tugas baru"
            value={p.available}
            onChange={(available) => save({ available }, available ? 'Anda menerima tugas baru.' : 'Tugas baru dihentikan sementara.')}
          />
          <dl className="facts">
            <div>
              <dt>Keahlian</dt>
              <dd>{p.skills.join(', ') || 'Belum diisi'}</dd>
            </div>
            <div>
              <dt>Cara servis</dt>
              <dd>{p.methods.map((m) => methods[m]).join(', ')}</dd>
            </div>
            <div>
              <dt>Wilayah</dt>
              <dd>{p.areas.join(', ') || 'Belum diisi'}</dd>
            </div>
          </dl>
        </Panel>
      )}
    </>
  );
}

function SellerView({ user, orders, loading, onNavigate, onOrder, apiCall }) {
  const profile = useLoad(apiCall, '/seller/profile');
  const mine = orders.filter((o) => o.items.some((i) => String(i.sellerId) === user.id));
  return (
    <>
      {profile.data && !profile.data.verified && (
        <p className="note">Admin belum memverifikasi toko Anda, jadi produk belum dapat diterbitkan.</p>
      )}
      <Stats
        items={[
          ['Pesanan', mine.length],
          ['Sudah dibayar', mine.filter((o) => o.paymentStatus === 'paid').length],
          ['Menunggu pembayaran', mine.filter((o) => o.paymentStatus === 'pending').length],
        ]}
      />
      <Panel title="Pesanan terbaru" action="Kelola produk" onAction={() => onNavigate('products')}>
        {mine.slice(0, 5).map((o) => (
          <OrderRow key={o._id} order={o} onClick={() => onOrder(o)} />
        ))}
        {!mine.length &&
          (loading ? (
            <Loading />
          ) : (
            <Empty icon={Package} title="Belum ada pesanan" text="Pesanan muncul setelah pembeli checkout." action="Tambah produk" onAction={() => onNavigate('products')} />
          ))}
      </Panel>
    </>
  );
}

function BusinessView({ services, loading, onNavigate, onService }) {
  return (
    <>
      <Stats
        items={[
          ['Tiket servis', services.length],
          ['Berjalan', services.filter(isOpen).length],
          ['Sudah diserahkan', services.filter((s) => s.status === 'delivered').length],
        ]}
      />
      <Panel title="Servis perangkat tim" action="Inventaris" onAction={() => onNavigate('devices')}>
        {services.map((s) => (
          <ServiceRow key={s._id} service={s} onClick={() => onService(s._id)} />
        ))}
        {!services.length &&
          (loading ? (
            <Loading />
          ) : (
            <Empty title="Belum ada servis" text="Buat satu permintaan untuk sampai 25 perangkat." action="Buat permintaan servis" onAction={() => onNavigate('services')} />
          ))}
      </Panel>
    </>
  );
}

function PayoutPanel({ apiCall, notify, demo }) {
  const source = useLoad(apiCall, '/payouts/balance');
  const available = source.data?.available;
  async function request() {
    const values = await ask({
      title: `Cairkan ${money(available)}`,
      text: 'Seluruh saldo diajukan sekaligus. Admin mentransfer ke tujuan yang Anda tulis.',
      fields: [
        { name: 'destination', label: 'Bank, nomor rekening, dan nama pemilik', minLength: 5, maxLength: 160, required: true },
      ],
      confirm: 'Ajukan pencairan',
    });
    if (values)
      await attempt(
        notify,
        async () => {
          await apiCall('/payouts', { method: 'POST', body: { ...values, amount: available } });
          await source.reload();
        },
        'Pencairan diajukan ke admin.'
      );
  }
  return (
    <Panel title="Saldo penjualan" text={demo ? 'Mode demo: tidak ada uang yang berpindah.' : 'Penjualan dikurangi komisi toko.'}>
      {source.error && <p className="error">{source.error}</p>}
      <div className="balance">
        <strong className="price">{available == null ? '–' : money(available)}</strong>
        <button className="btn" disabled={!(available > 0)} onClick={request}>
          Ajukan pencairan
        </button>
      </div>
      {source.data?.payouts.map((p) => (
        <Row key={p._id} title={money(p.amount)} text={date(p.createdAt)} note={p.note}>
          <Pill status={p.status}>{p.status === 'requested' ? 'Menunggu transfer' : p.status === 'paid' ? 'Sudah ditransfer' : undefined}</Pill>
        </Row>
      ))}
    </Panel>
  );
}

export function NotificationPage({ notifications }) {
  return (
    <div className="page">
      <PageTitle title="Notifikasi" />
      {notifications.map((n) => (
        <Row key={n._id} icon={Bell} title={n.text} text={dateTime(n.createdAt)}>
          {!n.read && <Pill status="work">Baru</Pill>}
        </Row>
      ))}
      {!notifications.length && <Empty icon={Bell} title="Belum ada kabar" text="Kabar servis dan pesanan muncul di sini." />}
    </div>
  );
}

const roleHelp = {
  technician_partner: 'Menerima tugas servis dari toko sebagai mitra.',
  technician_internal: 'Karyawan toko yang mengerjakan servis.',
  seller: 'Menjual perangkat atau aksesori lewat toko.',
  business: 'Mencatat perangkat perusahaan dan membuat servis massal.',
};
export function ApplyModal({ user, apiCall, notify, initialRole, onClose }) {
  const choices = Object.keys(roleHelp).filter((r) => !user.roles.includes(r));
  const [role, setRole] = useState(choices.includes(initialRole) ? initialRole : choices[0]);
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');
  useEffect(() => setError(''), [role]);
  if (!choices.length) return <Empty title="Semua peran sudah aktif" text="Pilih peran di bagian Akun." />;
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const sent = await attempt(setError, () => apiCall('/role-applications', { method: 'POST', body: { role, details } }));
        if (sent) {
          notify('Pengajuan dikirim. Admin akan meninjaunya.');
          onClose();
        }
      }}
    >
      <h2>Ajukan peran</h2>
      <Field label="Peran" value={role} onChange={setRole} options={Object.fromEntries(choices.map((r) => [r, roles[r]]))} hint={roleHelp[role]} />
      <Field label="Ceritakan pengalaman atau usaha Anda" type="textarea" value={details} onChange={setDetails} minLength={10} maxLength={1200} required />
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary">Kirim pengajuan</button>
    </form>
  );
}
