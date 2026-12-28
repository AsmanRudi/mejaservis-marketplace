import { useContext, useState } from 'react';
import { assignTechnician } from './Services.jsx';
import { askNewPassword } from './Store.jsx';
import { attempt, prepareLogo, date, dateTime, deviceTypes, displayEmail, methods, money, paymentLabels, paymentMethods, roles, shortId, statuses, whatsappStatuses } from '../lib.js';
import { BrandLockup, StoreContext, Field, List, Loading, PageTitle, Panel, Pill, Row, Stats, ask, deviceName, useLoad } from '../ui.jsx';

const groups = {
  Toko: {
    store: ['Profil toko', StoreProfile],
    categories: ['Jenis servis dan harga', Categories],
    policies: ['Kebijakan', Policies],
  },
  'Perlu ditangani': {
    assignments: ['Penugasan servis', Assignments],
    payments: ['Pembayaran', Payments],
    payouts: ['Pencairan saldo', Payouts],
    roles: ['Pengajuan peran', Applications],
    claims: ['Klaim garansi', Claims],
    disputes: ['Sengketa', Disputes],
  },
  Orang: {
    technicians: ['Teknisi', Technicians],
    sellers: ['Penjual', Sellers],
    users: ['Pengguna', Users],
  },
  Catatan: {
    reports: ['Laporan', Reports],
    notifications: ['Pesan WhatsApp', WhatsAppLog],
    audit: ['Jejak perubahan', Audit],
  },
};
// Jarang dipakai toko kecil: disembunyikan sampai diminta, tidak dihapus.
const rare = ['payouts', 'roles', 'disputes', 'sellers', 'notifications', 'audit'];
const sections = Object.assign({}, ...Object.values(groups));

export function AdminPage(props) {
  const [tab, setTab] = useState(props.initialTab);
  const [all, setAll] = useState(rare.includes(props.initialTab));
  const shown = ([id]) => all || !rare.includes(id);
  const View = sections[tab][1];
  const toggle = (
    <button className="link" onClick={() => (setAll(!all), all && rare.includes(tab) && setTab('store'))}>
      {all ? 'Sembunyikan yang jarang dipakai' : 'Tampilkan semua bagian'}
    </button>
  );
  return (
    <div className="page">
      <PageTitle title="Kelola toko" />
      <div className="admin">
        <div className="admin-select">
          <Field label="Bagian" value={tab} onChange={setTab} options={Object.fromEntries(Object.entries(sections).filter(shown).map(([id, [label]]) => [id, label]))} />
          {toggle}
        </div>
        <nav className="admin-nav" aria-label="Bagian pengelolaan">
          {Object.entries(groups).map(([name, items]) => (
            <div key={name}>
              <h2>{name}</h2>
              {Object.entries(items).filter(shown).map(([id, [label]]) => (
                <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}>
                  {label}
                </button>
              ))}
            </div>
          ))}
          {toggle}
        </nav>
        <div className="admin-content">
          <View {...props} />
        </div>
      </div>
    </div>
  );
}

// Memuat daftar dan menyediakan satu cara mengirim perubahan lalu memuat ulang.
function useAdminList({ apiCall, notify, refresh }, path) {
  const source = useLoad(apiCall, path);
  const send = (url, method, body, message) =>
    attempt(
      notify,
      async () => {
        await apiCall(url, { method, body });
        await Promise.all([source.reload(), refresh()]);
      },
      message
    );
  return [source, send];
}
const reasonField = (label, minLength = 5, extra) => ({ name: 'reason', label, type: 'textarea', minLength, maxLength: 500, required: true, ...extra });

function Assignments(props) {
  const [source] = useAdminList(props, '/services?state=open');
  const assign = async (row) => {
    if (await assignTechnician(props, row)) await Promise.all([source.reload(), props.refresh()]);
  };
  return (
    <Panel title="Penugasan servis" text="Permintaan yang belum dikerjakan teknisi.">
      <List
        source={{ ...source, data: source.data?.filter((s) => s.status === 'requested') }}
        empty={{ title: 'Semua permintaan sudah ditugaskan', text: 'Permintaan baru muncul di sini.' }}
      >
        {(s) => (
          <Row
            key={s._id}
            title={deviceName(s)}
            text={`${s.category}, ${methods[s.method].toLowerCase()}`}
            note={[s.customer?.name, s.scheduledAt ? dateTime(s.scheduledAt) : 'Waktu bebas', s.address].filter(Boolean).join(', ')}
          >
            <button className="link" onClick={() => props.onService(s._id)}>
              Lihat
            </button>
            <button className="btn" onClick={() => assign(s)}>
              Tugaskan
            </button>
          </Row>
        )}
      </List>
    </Panel>
  );
}

function Payments(props) {
  const [source, send] = useAdminList(props, '/admin/payments');
  const orders = useLoad(props.apiCall, '/orders');
  const returns = useLoad(props.apiCall, '/returns');
  const orderOf = (id) => orders.data?.find((o) => o._id === String(id));
  async function confirmTransfer(p) {
    const sure = await ask({
      title: `Konfirmasi ${money(p.amount)}`,
      text: `Pastikan uangnya sudah masuk ke rekening toko${p.senderName ? ` dari ${p.senderName}` : ''}. Stok berkurang dan pesanan diproses.`,
      confirm: 'Uang sudah masuk',
    });
    if (sure) send(`/admin/payments/${p._id}/confirm`, 'POST', {}, 'Pembayaran dikonfirmasi.');
  }
  async function refund(p, returned, name) {
    const values = await ask({
      title: returned ? `Kembalikan dana retur ${name}` : `Kembalikan dana ${money(p.amount)}`,
      text: 'Transfer uangnya ke pembeli lebih dulu. Tombol ini hanya mencatat dan tidak dapat dibatalkan.',
      fields: [reasonField('Alasan'), { name: 'restock', label: 'Barang kembali ke stok', type: 'checkbox', value: true }],
      confirm: 'Catat pengembalian dana',
      danger: true,
    });
    if (values && (await send(`/admin/payments/${p._id}/refund`, 'POST', { ...values, ...(returned ? { returnId: returned._id } : {}) }, 'Pengembalian dana dicatat.')))
      returns.reload();
  }
  return (
    <Panel title="Pembayaran" text="Cocokkan transfer dengan mutasi rekening sebelum mengonfirmasi.">
      <List source={source} empty={{ title: 'Belum ada pembayaran', text: 'Pembayaran pesanan muncul di sini.' }}>
        {(p) => {
          const order = orderOf(p.orderId);
          const approved = (returns.data || []).filter((r) => String(r.orderId) === String(p.orderId) && r.status === 'approved');
          const itemName = (r) => order?.items.find((i) => String(i.productId) === String(r.productId))?.name || 'barang';
          return (
            <Row
              key={p._id}
              title={money(p.amount)}
              text={`Pesanan ${shortId(p.orderId)}, ${date(p.createdAt)}${paymentMethods[p.method] ? `, ${paymentMethods[p.method].toLowerCase()}` : ''}`}
              note={
                p.refundedAmount
                  ? `Dikembalikan ${money(p.refundedAmount)}`
                  : p.status === 'pending' && p.transferReportedAt
                    ? `Dilaporkan sudah transfer${p.senderName ? ` oleh ${p.senderName}` : ''}`
                    : undefined
              }
            >
              <Pill status={p.status}>{paymentLabels[p.status]}</Pill>
              {order && (
                <button className="link" onClick={() => props.onOrder(order)}>
                  Lihat pesanan
                </button>
              )}
              {p.status === 'pending' && p.method === 'bank_transfer' && (
                <button className="btn" onClick={() => confirmTransfer(p)}>
                  Konfirmasi
                </button>
              )}
              {p.status === 'paid' &&
                approved.map((r) => (
                  <button className="btn" key={r._id} onClick={() => refund(p, r, itemName(r))}>
                    Kembalikan dana retur
                  </button>
                ))}
              {p.status === 'paid' && !p.refundedAmount && !approved.length && (
                <button className="link link-danger" onClick={() => refund(p)}>
                  Kembalikan dana
                </button>
              )}
            </Row>
          );
        }}
      </List>
    </Panel>
  );
}

function Payouts(props) {
  const [source, send] = useAdminList(props, '/admin/payouts');
  const users = useLoad(props.apiCall, '/admin/users');
  async function decide(p, status) {
    const values = await ask({
      title: status === 'paid' ? `Sudah transfer ${money(p.amount)}?` : 'Tolak pencairan',
      text: status === 'paid' ? `Tujuan: ${p.destination}` : 'Saldo kembali ke pemiliknya.',
      fields: [{ name: 'note', label: status === 'paid' ? 'Nomor referensi transfer' : 'Alasan', minLength: 3, maxLength: 300, required: true }],
      confirm: status === 'paid' ? 'Tandai sudah ditransfer' : 'Tolak pencairan',
      danger: status === 'rejected',
    });
    if (values) send(`/admin/payouts/${p._id}`, 'PATCH', { ...values, status }, 'Pencairan diperbarui.');
  }
  return (
    <Panel title="Pencairan saldo" text="Transfer dari rekening toko, lalu catat di sini.">
      <List source={source} empty={{ title: 'Belum ada permintaan', text: 'Permintaan pencairan penjual muncul di sini.' }}>
        {(p) => (
          <Row
            key={p._id}
            title={money(p.amount)}
            text={[users.data?.find((u) => u._id === String(p.userId))?.name, date(p.createdAt)].filter(Boolean).join(', ')}
            note={[p.destination, p.note].filter(Boolean).join('. ')}
          >
            <Pill status={p.status}>{{ requested: 'Menunggu transfer', paid: 'Sudah ditransfer' }[p.status]}</Pill>
            {p.status === 'requested' && (
              <>
                <button className="btn" onClick={() => decide(p, 'paid')}>
                  Sudah ditransfer
                </button>
                <button className="link link-danger" onClick={() => decide(p, 'rejected')}>
                  Tolak
                </button>
              </>
            )}
          </Row>
        )}
      </List>
    </Panel>
  );
}

function Applications(props) {
  const [source, send] = useAdminList(props, '/role-applications');
  const users = useLoad(props.apiCall, '/admin/users');
  return (
    <Panel title="Pengajuan peran" text="Setelah disetujui, teknisi dan penjual masih perlu diverifikasi di bagian Orang.">
      <List source={source} empty={{ title: 'Belum ada pengajuan', text: 'Pengajuan teknisi, penjual, dan bisnis muncul di sini.' }}>
        {(a) => (
          <Row key={a._id} title={`${users.data?.find((u) => u._id === String(a.userId))?.name || 'Pengguna'} sebagai ${roles[a.role].toLowerCase()}`} text={a.details} note={date(a.createdAt)}>
            {a.status === 'pending' ? (
              <>
                <button className="btn" onClick={() => send(`/role-applications/${a._id}`, 'PATCH', { decision: 'approve' }, 'Pengajuan disetujui.')}>
                  Setujui
                </button>
                <button
                  className="link link-danger"
                  onClick={async () =>
                    (await ask({ title: 'Tolak pengajuan ini?', confirm: 'Tolak pengajuan', danger: true })) &&
                    send(`/role-applications/${a._id}`, 'PATCH', { decision: 'reject' }, 'Pengajuan ditolak.')
                  }
                >
                  Tolak
                </button>
              </>
            ) : (
              <Pill status={a.status} />
            )}
          </Row>
        )}
      </List>
    </Panel>
  );
}

function Claims(props) {
  const [source, send] = useAdminList(props, '/admin/warranty-claims');
  async function decide(claim, decision, title) {
    const values = await ask({ title, fields: [reasonField('Catatan untuk pelanggan')], confirm: title, danger: decision === 'rejected' });
    if (values) send(`/warranty-claims/${claim._id}`, 'PATCH', { ...values, decision }, 'Klaim diperbarui.');
  }
  return (
    <Panel title="Klaim garansi">
      <List source={source} empty={{ title: 'Belum ada klaim', text: 'Klaim pelanggan muncul di sini.' }}>
        {(c) => (
          <Row key={c._id} title={c.description} text={date(c.createdAt)} note={c.decisionReason}>
            <Pill status={c.status}>{c.status === 'approved' ? 'Disetujui' : undefined}</Pill>
            {c.requestId && (
              <button className="link" onClick={() => props.onService(c.requestId)}>
                Lihat tiket
              </button>
            )}
            {['open', 'investigating'].includes(c.status) && (
              <>
                {c.status === 'open' && (
                  <button className="link" onClick={() => decide(c, 'investigating', 'Tinjau klaim')}>
                    Tinjau
                  </button>
                )}
                <button className="btn" onClick={() => decide(c, 'approved', 'Setujui klaim')}>
                  Setujui
                </button>
                <button className="link link-danger" onClick={() => decide(c, 'rejected', 'Tolak klaim')}>
                  Tolak
                </button>
              </>
            )}
          </Row>
        )}
      </List>
    </Panel>
  );
}

function Disputes(props) {
  const [source, send] = useAdminList(props, '/admin/disputes');
  async function handle(d) {
    const values = await ask({
      title: 'Tangani sengketa',
      fields: [
        { name: 'status', label: 'Status', value: 'investigating', options: { investigating: 'Sedang ditinjau', resolved: 'Selesai', rejected: 'Ditolak' } },
        { name: 'resolution', label: 'Catatan penanganan', type: 'textarea', maxLength: 1000, required: true },
      ],
    });
    if (values) send(`/admin/disputes/${d._id}`, 'PATCH', values, 'Sengketa diperbarui.');
  }
  return (
    <Panel title="Sengketa" text="Tiket servis berlanjut lagi setelah sengketa ditutup.">
      <List source={source} empty={{ title: 'Tidak ada sengketa', text: 'Laporan masalah dari pelanggan muncul di sini.' }}>
        {(d) => (
          <Row key={d._id} title={d.description || 'Tanpa keterangan'} text={date(d.createdAt)} note={d.resolution}>
            <Pill status={d.status} />
            {d.contextType === 'service' && (
              <button className="link" onClick={() => props.onService(d.contextId)}>
                Lihat tiket
              </button>
            )}
            {['open', 'investigating'].includes(d.status) && (
              <button className="btn" onClick={() => handle(d)}>
                Tangani
              </button>
            )}
          </Row>
        )}
      </List>
    </Panel>
  );
}

// Formulir pengaturan: hanya mengirim kolom yang ada di formulir ini.
function SettingsForm({ apiCall, notify, refresh, title, text, fields, extra, prepare = (body) => body }) {
  const source = useLoad(apiCall, '/admin/overview');
  const [edits, setEdits] = useState({});
  const [busy, setBusy] = useState(false);
  if (!source.data) return source.error ? <p className="error">{source.error}</p> : <Loading />;
  const settings = source.data.settings;
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const body = Object.fromEntries(
      fields.filter((f) => f.name in edits).map((f) => [f.name, f.write ? f.write(edits[f.name], settings) : f.type === 'number' ? Number(edits[f.name]) : edits[f.name]])
    );
    if ('logo' in edits) body.logo = edits.logo;
    await attempt(
      notify,
      async () => {
        await apiCall('/admin/settings', { method: 'PATCH', body: prepare(body, settings) });
        await Promise.all([source.reload(), refresh()]);
        setEdits({});
      },
      'Perubahan disimpan.'
    );
    setBusy(false);
  }
  return (
    <Panel title={title} text={text}>
      <form className="stack settings" onSubmit={save}>
        {extra?.(edits, setEdits)}
        {fields.map(({ name, read, write: _write, ...field }) => (
          <Field key={name} {...field} value={edits[name] ?? (read ? read(settings) : settings[name])} onChange={(v) => setEdits({ ...edits, [name]: v })} />
        ))}
        <button className="btn btn-primary" disabled={busy || !Object.keys(edits).length}>
          {busy ? 'Menyimpan…' : 'Simpan perubahan'}
        </button>
      </form>
    </Panel>
  );
}

function StoreProfile(props) {
  const hasLogo = Boolean(useContext(StoreContext).logoVersion);
  const max = { maxLength: 200 };
  return (
    <SettingsForm
      {...props}
      title="Profil toko"
      text="Tampil di halaman depan, kontak, dan petunjuk pembayaran. Halaman promosi MejaServis berganti menjadi halaman toko setelah nama diisi."
      fields={[
        { name: 'storeName', label: 'Nama toko', ...max },
        { name: 'contactPhone', label: 'Nomor WhatsApp toko', type: 'tel', ...max },
        { name: 'contactEmail', label: 'Email toko', type: 'email', ...max },
        { name: 'contactAddress', label: 'Alamat', ...max },
        { name: 'openHours', label: 'Jam buka', placeholder: 'Senin sampai Sabtu, 09.00 sampai 18.00', ...max },
        {
          name: 'storeIntro',
          label: 'Kalimat pembuka halaman depan',
          type: 'textarea',
          placeholder: 'Ceritakan siapa yang Anda bantu dan apa kelebihan toko Anda.',
          hint: 'Tampil di bawah judul halaman depan dan di hasil pencarian Google. Dikosongkan, MejaServis memakai kalimat bawaan.',
          ...max,
        },
        // Server juga menolak perubahan rekening dari selain pemilik.
        ...(props.user.roles.includes('super_admin')
          ? [
              { name: 'bankName', label: 'Bank penerima pembayaran', ...max },
              { name: 'bankAccountNumber', label: 'Nomor rekening', inputMode: 'numeric', ...max },
              { name: 'bankAccountHolder', label: 'Nama pemilik rekening', ...max },
            ]
          : []),
      ]}
      extra={(edits, setEdits) => (
        <div className="field">
          <label htmlFor="logo-toko">Logo</label>
          <BrandLockup preview={edits.logo} />
          <input
            id="logo-toko"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-describedby="logo-bantuan"
            onChange={(e) => {
              const file = e.target.files[0];
              e.target.value = '';
              if (file) attempt(props.notify, async () => { const logo = await prepareLogo(file); setEdits((old) => ({ ...old, logo })); });
            }}
          />
          <small id="logo-bantuan">
            {edits.logo
              ? 'Begini logo Anda akan tampil. Tekan Simpan perubahan untuk memakainya.'
              : edits.logo === null
                ? 'Logo akan dihapus setelah Anda menekan Simpan perubahan.'
                : 'Pilih gambar dari galeri atau komputer. Ukurannya dirapikan otomatis. Tanpa logo, yang tampil inisial nama toko.'}
          </small>
          {'logo' in edits ? (
            <button type="button" className="link" onClick={() => setEdits(({ logo: _logo, ...rest }) => rest)}>
              Batal ganti logo
            </button>
          ) : (
            hasLogo && (
              <button type="button" className="link" onClick={() => setEdits((old) => ({ ...old, logo: null }))}>
                Hapus logo
              </button>
            )
          )}
        </div>
      )}
    />
  );
}

function Policies(props) {
  const warranty = (key, label) => ({
    name: `warranty_${key}`,
    label,
    type: 'number',
    min: 0,
    max: 3650,
    read: (s) => s.warrantyDefaults?.[key] ?? 30,
  });
  const rupiah = { type: 'number', min: 0, max: 1000000000 };
  const text = { type: 'textarea', maxLength: 800 };
  return (
    <SettingsForm
      {...props}
      prepare={({ warranty_phone: phone, warranty_laptop: laptop, ...body }, { warrantyDefaults }) =>
        phone == null && laptop == null
          ? body
          : { ...body, warrantyDefaults: { ...warrantyDefaults, ...(phone == null ? {} : { phone }), ...(laptop == null ? {} : { laptop }) } }
      }
      title="Kebijakan"
      text="Teks kebijakan tampil di halaman Ketentuan layanan."
      fields={[
        { name: 'commissionRate', label: 'Komisi toko dari penjual (%)', type: 'number', min: 0, max: 50, step: 0.1, read: (s) => Math.round((s.commissionRate ?? 0.1) * 1000) / 10, write: (v) => Number(v) / 100 },
        { name: 'diagnosisFee', label: 'Biaya diagnosis (Rp)', ...rupiah },
        { name: 'visitFee', label: 'Biaya kunjungan (Rp)', ...rupiah },
        warranty('phone', 'Garansi HP (hari)'),
        warranty('laptop', 'Garansi laptop (hari)'),
        { name: 'returnWindowDays', label: 'Batas pengajuan retur (hari)', type: 'number', min: 1, max: 60 },
        { name: 'cancellationPolicy', label: 'Pembatalan', ...text },
        { name: 'returnPolicy', label: 'Retur', ...text },
        { name: 'refundPolicy', label: 'Pengembalian dana', ...text },
      ]}
    />
  );
}

function Categories(props) {
  const [source, send] = useAdminList(props, '/admin/service-categories');
  async function edit(c) {
    const rupiah = { type: 'number', min: 0, max: 1000000000, required: true };
    const values = await ask({
      title: c ? `Ubah ${c.name}` : 'Tambah jenis servis',
      fields: [
        { name: 'name', label: 'Nama', value: c?.name, minLength: 2, maxLength: 80, required: true },
        { name: 'deviceType', label: 'Perangkat', value: c?.deviceType || 'Phone', options: { Phone: 'HP', Laptop: 'Laptop', Semua: 'HP dan laptop' } },
        { name: 'minPrice', label: 'Biaya terendah (Rp)', value: c?.minPrice, ...rupiah },
        { name: 'maxPrice', label: 'Biaya tertinggi (Rp)', value: c?.maxPrice, ...rupiah },
        { name: 'warrantyMinimumDays', label: 'Garansi minimal (hari)', type: 'number', min: 0, max: 3650, value: c?.warrantyMinimumDays ?? 30, required: true },
        { name: 'description', label: 'Penjelasan singkat', value: c?.description, minLength: 5, maxLength: 400, required: true },
        { name: 'active', label: 'Tampilkan ke pelanggan', type: 'checkbox', value: c?.active ?? true },
      ],
    });
    if (!values) return;
    const body = { ...values, minPrice: Number(values.minPrice), maxPrice: Number(values.maxPrice), warrantyMinimumDays: Number(values.warrantyMinimumDays) };
    send(`/admin/service-categories${c ? `/${c._id}` : ''}`, c ? 'PATCH' : 'POST', body, 'Jenis servis disimpan.');
  }
  return (
    <Panel title="Jenis servis dan harga" action="Tambah jenis servis" onAction={() => edit()}>
      <List source={source} empty={{ title: 'Belum ada jenis servis', text: 'Pelanggan perlu jenis servis untuk membuat permintaan.' }}>
        {(c) => (
          <Row
            key={c._id}
            title={c.name}
            text={`${money(c.minPrice)} sampai ${money(c.maxPrice)}`}
            note={`${deviceTypes[c.deviceType] || 'HP dan laptop'}, garansi minimal ${c.warrantyMinimumDays} hari`}
          >
            {!c.active && <Pill status="inactive">Disembunyikan</Pill>}
            <button className="link" onClick={() => edit(c)}>
              Ubah
            </button>
          </Row>
        )}
      </List>
    </Panel>
  );
}

function Verification({ title, text, path, nameOf, detailOf, empty, ...props }) {
  const [source, send] = useAdminList(props, path);
  async function review(p, verified) {
    const values = await ask({
      title: `${verified ? 'Verifikasi' : 'Cabut verifikasi'} ${nameOf(p)}`,
      fields: [{ name: 'note', label: verified ? 'Catatan (boleh dikosongkan)' : 'Alasan', minLength: 5, maxLength: 500, required: !verified }],
      confirm: verified ? 'Verifikasi' : 'Cabut verifikasi',
      danger: !verified,
    });
    if (values)
      send(`${path}/${p._id}`, 'PATCH', { verified, ...(values.note ? { note: values.note } : {}) }, verified ? 'Verifikasi diberikan.' : 'Verifikasi dicabut.');
  }
  return (
    <Panel title={title} text={text}>
      <List source={source} empty={{ title: empty, text: 'Muncul setelah pengajuan peran disetujui.' }}>
        {(p) => (
          <Row key={p._id} title={nameOf(p)} text={detailOf(p)} note={p.reviewNote}>
            <Pill status={p.verified ? 'approved' : 'pending'}>{p.verified ? 'Terverifikasi' : 'Menunggu'}</Pill>
            <button className={p.verified ? 'link link-danger' : 'btn'} onClick={() => review(p, !p.verified)}>
              {p.verified ? 'Cabut' : 'Verifikasi'}
            </button>
          </Row>
        )}
      </List>
    </Panel>
  );
}
function Technicians(props) {
  return (
    <Verification
      {...props}
      title="Teknisi"
      text="Hanya teknisi terverifikasi yang menerima tugas."
      path="/admin/technicians"
      empty="Belum ada teknisi"
      nameOf={(p) => p.user?.name || 'Teknisi'}
      detailOf={(p) => `${p.skills?.join(', ') || 'Keahlian belum diisi'}${p.available ? '' : ', sedang tidak menerima tugas'}`}
    />
  );
}
function Sellers(props) {
  return (
    <Verification
      {...props}
      title="Penjual"
      text="Hanya penjual terverifikasi yang dapat menerbitkan produk."
      path="/admin/sellers"
      empty="Belum ada penjual"
      nameOf={(p) => p.storeName}
      detailOf={(p) => [p.user?.name, displayEmail(p.user?.email)].filter(Boolean).join(', ')}
    />
  );
}

function Users(props) {
  const [source, send] = useAdminList(props, '/admin/users');
  async function setStatus(u) {
    const status = u.status === 'suspended' ? 'active' : 'suspended';
    const values = await ask({
      title: status === 'active' ? `Aktifkan ${u.name}` : `Nonaktifkan ${u.name}`,
      text: status === 'active' ? undefined : 'Pengguna langsung keluar dari semua perangkat dan tidak dapat masuk.',
      fields: [reasonField('Alasan')],
      confirm: status === 'active' ? 'Aktifkan akun' : 'Nonaktifkan akun',
      danger: status === 'suspended',
    });
    if (values) send(`/admin/users/${u._id}/status`, 'PATCH', { ...values, status }, status === 'active' ? 'Akun diaktifkan.' : 'Akun dinonaktifkan.');
  }
  return (
    <Panel title="Pengguna">
      <List source={source} empty={{ title: 'Belum ada pengguna', text: 'Akun terdaftar muncul di sini.' }}>
        {(u) => (
          <Row key={u._id} title={u.name} text={displayEmail(u.email)} note={`${u.roles.map((r) => roles[r]).join(', ')}. Bergabung ${date(u.createdAt)}`}>
            <Pill status={u.status === 'suspended' ? 'suspended' : 'active'}>{u.status === 'suspended' ? 'Dinonaktifkan' : 'Aktif'}</Pill>
            {props.user.roles.includes('super_admin') && !u.walkIn && !u.roles.includes('super_admin') && (
              <button className="link" onClick={() => askNewPassword(props.apiCall, props.notify, u)}>
                Atur kata sandi
              </button>
            )}
            {!u.walkIn && !u.roles.includes('super_admin') && (
              <button className={u.status === 'suspended' ? 'link' : 'link link-danger'} onClick={() => setStatus(u)}>
                {u.status === 'suspended' ? 'Aktifkan' : 'Nonaktifkan'}
              </button>
            )}
          </Row>
        )}
      </List>
    </Panel>
  );
}

function Reports({ apiCall, demo }) {
  const overview = useLoad(apiCall, '/admin/overview');
  const { data: r, error } = useLoad(apiCall, '/admin/reports');
  const o = overview.data;
  if (error) return <p className="error">{error}</p>;
  if (!r) return <Loading />;
  const counts = (title, rows, label) => (
    <Panel title={title}>
      <dl className="sums">
        {rows.map((row) => (
          <div key={row._id}>
            <dt>{label(row._id)}</dt>
            <dd>{row.amount == null ? row.count : `${row.count} transaksi, ${money(row.amount)}`}</dd>
          </div>
        ))}
      </dl>
      {!rows.length && <p>Belum ada data.</p>}
    </Panel>
  );
  return (
    <>
      <Stats
        items={[
          ['Pendapatan servis', o && money(o.serviceRevenue), 'Pembayaran yang dicatat teknisi'],
          ['Penjualan produk', o && money(o.orderRevenue), demo ? 'Termasuk transaksi simulasi' : 'Setelah pengembalian dana'],
          ['Komisi toko', money(r.commission)],
          ['Pesan WhatsApp gagal', r.failedWhatsApp],
        ]}
      />
      {counts('Tiket servis', r.services, (id) => statuses[id] || id)}
      {counts('Pesanan', r.orders, (id) => statuses[id] || id)}
      {counts('Pembayaran pesanan', r.payments, (id) => paymentLabels[id] || id)}
      <Panel title="Kinerja teknisi">
        {r.technicians.map((t) => (
          <Row key={t.userId} title={t.name} text={`${t.delivered} dari ${t.total} tiket diserahkan`}>
            <span>{t.averageRating ? `Nilai ${Number(t.averageRating).toFixed(1).replace('.', ',')} dari ${t.reviewCount} ulasan` : 'Belum dinilai'}</span>
          </Row>
        ))}
        {!r.technicians.length && <p>Belum ada penugasan.</p>}
      </Panel>
    </>
  );
}

function WhatsAppLog(props) {
  const [source, send] = useAdminList(props, '/admin/notifications?limit=50');
  return (
    <Panel title="Pesan WhatsApp" text="Hanya dikirim kepada orang yang sudah menyetujuinya.">
      <List source={source} empty={{ title: 'Belum ada pesan', text: 'Riwayat pengiriman muncul di sini.' }}>
        {(n) => (
          <Row
            key={n._id}
            title={n.text}
            text={`Kepada ${n.recipientName}, ${dateTime(n.createdAt)}`}
            note={n.whatsappErrorCode && `Kode kesalahan ${n.whatsappErrorCode}`}
          >
            <Pill status={n.whatsappStatus || 'pending'}>{whatsappStatuses[n.whatsappStatus] || whatsappStatuses.pending}</Pill>
            {n.whatsappStatus === 'failed' && (
              <button className="btn" onClick={() => send(`/admin/notifications/${n._id}/retry`, 'POST', {}, 'Pesan dikirim ulang.')}>
                Kirim ulang
              </button>
            )}
          </Row>
        )}
      </List>
    </Panel>
  );
}

const auditLabels = {
  Account: 'Akun',
  Expense: 'Pengeluaran',
  Part: 'Suku cadang',
  Config: 'Pengaturan',
  BusinessProfile: 'Organisasi bisnis',
  Dispute: 'Sengketa',
  Notification: 'Pesan WhatsApp',
  Order: 'Pesanan',
  ReturnRequest: 'Retur',
  Payment: 'Pembayaran',
  PayoutRequest: 'Pencairan',
  Product: 'Produk',
  ProductReview: 'Ulasan produk',
  RoleApplication: 'Pengajuan peran',
  ServiceRequest: 'Servis',
  ServiceQuote: 'Penawaran servis',
  ServiceReview: 'Ulasan servis',
  ServiceCategory: 'Jenis servis',
  Shipment: 'Pengiriman',
  TechnicianProfile: 'Profil teknisi',
  SellerProfile: 'Profil penjual',
  WarrantyClaim: 'Klaim garansi',
};
const verbs = {
  created: 'dibuat',
  updated: 'diperbarui',
  registered: 'didaftarkan',
  added: 'anggota ditambahkan',
  removed: 'anggota dihapus',
  retry: 'dikirim ulang',
  requested: 'diajukan',
  refunded: 'dana dikembalikan',
  confirmed: 'dikonfirmasi',
  reported: 'dilaporkan',
  archived: 'disembunyikan',
  assigned: 'ditugaskan',
  recorded: 'pembayaran dicatat',
  synced: 'diperbarui',
  revoked: 'verifikasi dicabut',
  active: 'diaktifkan',
  suspended: 'dinonaktifkan',
  approved: 'disetujui',
  rejected: 'ditolak',
  paid: 'dibayar',
};
const auditText = ({ action, entity }) => {
  const last = action.split('.').at(-1);
  return `${auditLabels[entity] || entity} ${verbs[last] || statuses[last]?.toLowerCase() || last}`;
};
function Audit(props) {
  const [source] = useAdminList(props, '/admin/audit');
  const users = useLoad(props.apiCall, '/admin/users');
  return (
    <Panel title="Jejak perubahan" text="250 catatan terbaru. Catatan ini tidak dapat diubah dari aplikasi.">
      <List source={source} empty={{ title: 'Belum ada catatan', text: 'Perubahan penting dicatat otomatis.' }}>
        {(a) => (
          <Row
            key={a._id}
            title={auditText(a)}
            text={`Oleh ${users.data?.find((u) => u._id === String(a.actorId))?.name || 'sistem'}, nomor ${shortId(a.entityId)}`}
            note={dateTime(a.createdAt || a.at)}
          />
        )}
      </List>
    </Panel>
  );
}
