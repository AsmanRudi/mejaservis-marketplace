import { useState } from 'react';
import { Plus } from 'lucide-react';
import { ReceiptText, Store } from '../icons.jsx';
import { attempt, billings, date, dateTime, money, planNames, planPrice, planText, providerPhone, shortId, waLink } from '../lib.js';
import { Empty, Field, Loading, Modal, PageTitle, Panel, Pill, Row, Stats, ask, useLoad } from '../ui.jsx';

const invoicePill = (i) =>
  i.status === 'paid' ? (
    <Pill status="paid">Lunas</Pill>
  ) : i.status === 'void' ? (
    <Pill status="refunded">Dibatalkan</Pill>
  ) : i.status === 'reported' ? (
    <Pill status="pending">Transfer dilaporkan</Pill>
  ) : i.overdue ? (
    <Pill status="failed">Lewat jatuh tempo</Pill>
  ) : (
    <Pill status="pending">Belum dibayar</Pill>
  );
const period = (i) => `${date(i.periodStart)} sampai ${date(i.periodEnd)}`;
const planFields = (prices, { plan = 'full', billing = 'month' } = {}) => [
  {
    name: 'plan',
    label: 'Paket',
    value: plan,
    options: Object.fromEntries(Object.entries(planNames).map(([id, name]) => [id, `${name}, ${money(prices[id])} per bulan`])),
  },
  { name: 'billing', label: 'Pembayaran', value: billing, options: { month: 'Setiap bulan', half: '6 bulan, bayar 5 bulan', year: '1 tahun, bayar 10 bulan' } },
];
const inTrial = (t) => new Date(t.trialEndsAt || 0) > new Date();
const isOpen = (i) => ['unpaid', 'reported'].includes(i.status);

// Formulir calon penyewa. Dipakai pengunjung halaman promosi dan pengelola MejaServis.
export function TenantForm({ apiCall, path, method = 'POST', tenant = {}, prices, choice, title, text, confirm, onDone }) {
  const [form, setForm] = useState({
    storeName: tenant.storeName || '',
    ownerName: tenant.ownerName || '',
    phone: tenant.phone || '',
    email: tenant.email || '',
    city: tenant.city || '',
    note: tenant.note || '',
    ...(prices && { plan: 'full', billing: 'month', ...choice }),
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (name, props) => (
    <Field value={form[name]} onChange={(v) => setForm((old) => ({ ...old, [name]: v }))} {...props} />
  );
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    if (await attempt(setError, () => apiCall(path, { method, body: form }))) onDone();
    setBusy(false);
  }
  return (
    <form className="stack" onSubmit={submit}>
      <div>
        <h2>{title}</h2>
        {text && <p>{text}</p>}
      </div>
      {prices && (
        <>
          {planFields(prices).map(({ name, value: _value, ...props }) => (
            <div key={name}>{field(name, props)}</div>
          ))}
          <p className="note">
            Biaya sewa <b>{money(planPrice(prices, form.plan, form.billing))}</b> per {billings[form.billing].per}. 1 hari pertama gratis.
          </p>
        </>
      )}
      {field('storeName', { label: 'Nama toko', minLength: 2, maxLength: 80, autoComplete: 'organization', required: true })}
      {field('ownerName', { label: 'Nama pemilik', minLength: 2, maxLength: 80, autoComplete: 'name', required: true })}
      {field('phone', {
        label: 'Nomor WhatsApp',
        type: 'tel',
        pattern: '\\+?[0-9][0-9 \\-]{7,}',
        title: 'Isi angka saja, minimal delapan digit',
        maxLength: 30,
        autoComplete: 'tel',
        required: true,
      })}
      {field('email', { label: 'Email', type: 'email', maxLength: 180, autoComplete: 'email', required: true })}
      {field('city', { label: 'Kota', minLength: 2, maxLength: 80, autoComplete: 'address-level2', required: true })}
      {field('note', { label: 'Catatan (boleh dikosongkan)', type: 'textarea', maxLength: 500 })}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary btn-large" disabled={busy}>
        {busy ? 'Mengirim…' : confirm}
      </button>
    </form>
  );
}

export function SignupForm({ apiCall, prices, choice, onClose }) {
  const [sent, setSent] = useState(false);
  return sent ? (
    <div className="stack">
      <div>
        <h2>Pendaftaran diterima</h2>
        <p>Kami menghubungi Anda lewat WhatsApp untuk menyiapkan alamat dan akun toko Anda.</p>
      </div>
      <button className="btn btn-primary" onClick={onClose}>
        Tutup
      </button>
    </div>
  ) : (
    <TenantForm
      apiCall={apiCall}
      path="/platform/signup"
      title="Daftarkan toko Anda"
      prices={prices}
      choice={choice}
      text="Coba semua fitur paket Lengkap gratis 1 hari, dihitung sejak toko Anda aktif. Setelah itu tagihan pertama terbit. Data ini dipakai untuk menghubungi Anda soal sewa."
      confirm="Kirim pendaftaran"
      onDone={() => setSent(true)}
    />
  );
}

const tenantStatus = { new: 'Pendaftar baru', active: 'Aktif', suspended: 'Dihentikan sementara', ended: 'Berhenti' };
const statusTone = { new: 'requested', active: 'active', suspended: 'suspended', ended: 'inactive' };
// Toko melapor tiap sepuluh menit.
const connected = (t, now) => t.lastSeenAt && new Date(now) - new Date(t.lastSeenAt) < 30 * 60 * 1000;

// Halaman pertama pengelola MejaServis: semua toko penyewa dan tagihannya.
export function TenantsHome({ apiCall, notify }) {
  const { data, error, reload } = useLoad(apiCall, '/platform/tenants');
  const [tab, setTab] = useState('tenants');
  const [form, setForm] = useState(null);
  const [secret, setSecret] = useState(null);
  if (error) return <p className="error" role="alert">{error}</p>;
  if (!data) return <Loading />;
  const { tenants, invoices, settings } = data;
  const prices = { basic: settings.priceBasic, full: settings.priceFull };
  const names = Object.fromEntries(tenants.map((t) => [t._id, t]));
  const open = invoices.filter(isOpen);
  const run = (path, body, done) =>
    attempt(
      notify,
      async () => {
        const result = await apiCall(`/platform/${path}`, { method: 'POST', body });
        if (result?.key) setSecret(result.key);
        await reload();
      },
      done
    );
  async function activate(t) {
    const values = await ask({
      title: `Aktifkan ${t.storeName}`,
      text: `Pasang dulu tokonya di server, lalu isi alamatnya di sini. Dengan coba gratis, semua fitur terbuka 1 hari dan tagihan pertama terbit sesudahnya. Tanpa coba gratis, tagihan langsung terbit.`,
      fields: [
        ...planFields(prices, t),
        { name: 'trial', label: 'Beri coba gratis 1 hari', type: 'checkbox', value: true },
        { name: 'address', label: 'Alamat web toko', type: 'url', placeholder: 'https://', maxLength: 200, required: true },
        { name: 'startDate', label: 'Sewa mulai tanggal', type: 'date', value: new Date().toLocaleDateString('en-CA'), required: true },
      ],
      confirm: 'Aktifkan toko',
    });
    if (values) await run(`tenants/${t._id}/activate`, values, `${t.storeName} aktif.`);
  }
  async function changePlan(t) {
    const values = await ask({
      title: `Paket ${t.storeName}`,
      text: 'Menu toko berubah dalam sepuluh menit. Harga baru dipakai pada tagihan berikutnya. Data toko tidak dihapus.',
      fields: planFields(prices, t),
      confirm: 'Simpan paket',
    });
    if (values) await run(`tenants/${t._id}/plan`, values, 'Paket toko disimpan.');
  }
  async function setStatus(t, status) {
    const [title, text, confirm] = {
      suspended: [
        `Hentikan sementara ${t.storeName}?`,
        'Dalam sepuluh menit toko tidak bisa menerima servis atau penjualan baru. Datanya tetap bisa dibaca dan tagihan baru tidak terbit.',
        'Hentikan sementara',
      ],
      ended: [`${t.storeName} berhenti berlangganan?`, 'Tagihan baru tidak terbit lagi. Data toko di server tidak dihapus.', 'Akhiri sewa'],
      active: [`Aktifkan lagi ${t.storeName}?`, 'Toko bisa dipakai lagi dan tagihan bulanan berjalan kembali.', 'Aktifkan'],
    }[status];
    if (await ask({ title, text, confirm, danger: status !== 'active' }))
      await run(`tenants/${t._id}/status`, { status }, 'Status toko diperbarui.');
  }
  async function newKey(t) {
    if (await ask({ title: `Buat kunci baru untuk ${t.storeName}?`, text: 'Kunci lama langsung tidak berlaku. Pasang kunci baru di pengaturan server toko itu.', confirm: 'Buat kunci' }))
      await run(`tenants/${t._id}/key`);
  }
  async function decide(i, status) {
    const name = names[i.tenantId]?.storeName;
    const [title, text, confirm] = {
      paid: [`Sewa ${name} sudah masuk?`, `Pastikan ${money(i.amount)} sudah ada di rekening Anda. Tagihan yang lunas tidak bisa diubah lagi.`, 'Tandai lunas'],
      unpaid: [`Transfer ${name} belum masuk?`, 'Tagihan kembali menjadi belum dibayar.', 'Kembalikan'],
      void: [`Batalkan tagihan ${name}?`, `${period(i)}. Tagihan yang dibatalkan tidak bisa dibuka lagi.`, 'Batalkan tagihan'],
    }[status];
    if (await ask({ title, text, confirm, danger: status === 'void' }))
      await run(`invoices/${i._id}/status`, { status }, 'Tagihan diperbarui.');
  }
  const remind = (i) =>
    waLink(
      names[i.tenantId]?.phone || '',
      `Halo ${names[i.tenantId]?.ownerName}, tagihan sewa MejaServis untuk ${names[i.tenantId]?.storeName} (${period(i)}) sebesar ${money(i.amount)}, jatuh tempo ${date(i.dueDate)}.${settings.bankAccountNumber ? ` Transfer ke ${settings.bankName} ${settings.bankAccountNumber} a.n. ${settings.bankAccountHolder}.` : ''}`
    );
  return (
    <>
      <Stats
        items={[
          ['Toko aktif', tenants.filter((t) => t.status === 'active').length],
          ['Pendaftar baru', tenants.filter((t) => t.status === 'new').length],
          ['Belum dibayar', money(open.reduce((sum, i) => sum + i.amount, 0))],
          ['Lewat jatuh tempo', open.filter((i) => i.overdue).length],
        ]}
      />
      {!settings.bankAccountNumber && (
        <Panel title="Rekening sewa belum diisi" text="Penyewa belum tahu harus transfer ke mana." action="Isi rekening" onAction={() => setTab('settings')} />
      )}
      <div className="tabs" role="tablist">
        {[['tenants', 'Toko'], ['invoices', `Tagihan (${open.length})`], ['settings', 'Harga dan rekening']].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'tenants' && (
        <Panel>
          <div className="actions">
            <button className="btn btn-primary" onClick={() => setForm({})}>
              <Plus size={18} /> Tambah toko
            </button>
          </div>
          {!tenants.length && <Empty icon={Store} title="Belum ada toko" text="Pendaftar dari halaman depan muncul di sini." />}
          {tenants.map((t) => (
            <Row
              key={t._id}
              icon={Store}
              title={t.storeName}
              text={`${planText({ plan: 'full', billing: 'month', ...t })}${inTrial(t) ? `, coba gratis sampai ${dateTime(t.trialEndsAt)}` : ''}. ${[t.ownerName, t.phone, t.city].join(', ')}`}
              note={
                t.status === 'new'
                  ? `Mendaftar ${date(t.createdAt)}${t.note ? `. ${t.note}` : ''}`
                  : !t.lastSeenAt
                    ? 'Belum terhubung. Pasang kuncinya di server toko.'
                    : `${connected(t, data.now) ? 'Terhubung' : `Tidak terhubung sejak ${dateTime(t.lastSeenAt)}`}. ${t.stats.openServices} servis berjalan, ${t.stats.monthServices} servis baru dalam 30 hari, ${t.stats.staff} pengguna toko.`
              }
            >
              <Pill status={statusTone[t.status]}>{tenantStatus[t.status]}</Pill>
              {t.status === 'new' && (
                <>
                  <button className="link" onClick={() => activate(t)}>
                    Aktifkan
                  </button>
                  <a className="link" href={waLink(t.phone, `Halo ${t.ownerName}, terima kasih sudah mendaftarkan ${t.storeName} di MejaServis.`)} target="_blank" rel="noreferrer">
                    WhatsApp
                  </a>
                </>
              )}
              {t.address && (
                <a className="link" href={t.address} target="_blank" rel="noreferrer">
                  Buka toko
                </a>
              )}
              <button className="link" onClick={() => setForm(t)}>
                Ubah
              </button>
              {t.status !== 'ended' && (
                <button className="link" onClick={() => changePlan(t)}>
                  Ganti paket
                </button>
              )}
              {t.status === 'active' && (
                <button className="link link-danger" onClick={() => setStatus(t, 'suspended')}>
                  Hentikan sementara
                </button>
              )}
              {['suspended', 'ended'].includes(t.status) && t.address && (
                <button className="link" onClick={() => setStatus(t, 'active')}>
                  Aktifkan lagi
                </button>
              )}
              {['new', 'suspended'].includes(t.status) && (
                <button className="link link-danger" onClick={() => setStatus(t, 'ended')}>
                  {t.status === 'new' ? 'Tutup pendaftaran' : 'Akhiri sewa'}
                </button>
              )}
              {t.status === 'active' && (
                <button className="link" onClick={() => newKey(t)}>
                  Kunci baru
                </button>
              )}
            </Row>
          ))}
        </Panel>
      )}
      {tab === 'invoices' && (
        <Panel>
          {!invoices.length && <Empty icon={ReceiptText} title="Belum ada tagihan" text="Tagihan terbit sendiri setelah toko diaktifkan." />}
          {invoices.map((i) => (
            <Row
              key={i._id}
              title={`${names[i.tenantId]?.storeName}, ${money(i.amount)}`}
              text={`${i.plan ? `${planText(i)}. ` : ''}${period(i)}`}
              note={i.status === 'paid' ? `Lunas ${date(i.paidAt)}` : `Jatuh tempo ${date(i.dueDate)}, tagihan ${shortId(i._id)}`}
            >
              {invoicePill(i)}
              {isOpen(i) && (
                <>
                  <button className="link" onClick={() => decide(i, 'paid')}>
                    Tandai lunas
                  </button>
                  {i.status === 'reported' ? (
                    <button className="link" onClick={() => decide(i, 'unpaid')}>
                      Belum masuk
                    </button>
                  ) : (
                    <a className="link" href={remind(i)} target="_blank" rel="noreferrer">
                      Tagih lewat WhatsApp
                    </a>
                  )}
                  <button className="link link-danger" onClick={() => decide(i, 'void')}>
                    Batalkan
                  </button>
                </>
              )}
            </Row>
          ))}
        </Panel>
      )}
      {tab === 'settings' && <RentSettings settings={settings} apiCall={apiCall} notify={notify} onSaved={reload} />}
      {form && (
        <Modal onClose={() => setForm(null)} label="Data toko">
          <TenantForm
            apiCall={apiCall}
            tenant={form}
            prices={form._id ? undefined : prices}
            path={form._id ? `/platform/tenants/${form._id}` : '/platform/tenants'}
            method={form._id ? 'PATCH' : 'POST'}
            title={form._id ? 'Ubah data toko' : 'Tambah toko'}
            confirm="Simpan"
            onDone={() => {
              setForm(null);
              reload();
              notify('Data toko disimpan.');
            }}
          />
        </Modal>
      )}
      {secret && (
        <Modal onClose={() => setSecret(null)} label="Kunci toko">
          <div className="stack">
            <div>
              <h2>Hubungkan server toko</h2>
              <p>Tambahkan dua baris ini ke berkas pengaturan toko, lalu mulai ulang tokonya. Kunci hanya diperlihatkan sekali.</p>
            </div>
            <pre className="secret">{`RENT_URL=${window.location.origin}\nRENT_KEY=${secret}`}</pre>
            <div className="actions">
              <button
                className="btn btn-primary"
                onClick={() =>
                  attempt(notify, () => navigator.clipboard.writeText(`RENT_URL=${window.location.origin}\nRENT_KEY=${secret}\n`), 'Disalin.')
                }
              >
                Salin
              </button>
              <button className="btn" onClick={() => setSecret(null)}>
                Sudah disimpan
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

function RentSettings({ settings, apiCall, notify, onSaved }) {
  const [form, setForm] = useState(settings);
  const field = (name, props) => (
    <Field value={form[name]} onChange={(v) => setForm((old) => ({ ...old, [name]: v }))} {...props} />
  );
  return (
    <form
      className="stack intake"
      onSubmit={(e) => {
        e.preventDefault();
        attempt(
          notify,
          async () => {
            await apiCall('/platform/settings', {
              method: 'PUT',
              body: { ...form, priceBasic: Number(form.priceBasic), priceFull: Number(form.priceFull), invoiceDays: Number(form.invoiceDays) },
            });
            await onSaved();
          },
          'Pengaturan sewa disimpan.'
        );
      }}
    >
      <div className="form-row">
        {field('priceBasic', { label: 'Paket Dasar per bulan (Rp)', type: 'number', min: 1000, max: 100000000, required: true, hint: 'Berlaku untuk tagihan berikutnya dan halaman depan.' })}
        {field('priceFull', { label: 'Paket Lengkap per bulan (Rp)', type: 'number', min: 1000, max: 100000000, required: true, hint: 'Harga 6 bulan dan setahun dihitung sendiri, yaitu 5 dan 10 kali harga bulanan.' })}
      </div>
      <div className="form-row">
        {field('invoiceDays', { label: 'Tagihan terbit berapa hari sebelumnya', type: 'number', min: 1, max: 28, required: true, hint: 'Dihitung dari awal masa sewa berikutnya.' })}
      </div>
      <div className="form-row">
        {field('bankName', { label: 'Nama bank', maxLength: 60 })}
        {field('bankAccountNumber', { label: 'Nomor rekening', inputMode: 'numeric', pattern: '[0-9 \\-]*', maxLength: 40 })}
      </div>
      {field('bankAccountHolder', { label: 'Atas nama', maxLength: 80 })}
      <button className="btn btn-primary">Simpan</button>
    </form>
  );
}

// Tagihan sewa yang dilihat pemilik toko penyewa.
export function RentPage({ apiCall, notify }) {
  const { data, error, reload } = useLoad(apiCall, '/rent');
  async function report(i) {
    if (
      await ask({
        title: `Sudah transfer ${money(i.amount)}?`,
        text: 'MejaServis memeriksa rekeningnya, lalu menandai tagihan ini lunas.',
        confirm: 'Ya, sudah transfer',
      })
    )
      await attempt(
        notify,
        async () => {
          await apiCall(`/rent/invoices/${i._id}/report`, { method: 'POST' });
          await reload();
        },
        'Laporan transfer terkirim.'
      );
  }
  return (
    <div className="page">
      <PageTitle title="Tagihan sewa" description="Sewa aplikasi MejaServis untuk toko ini." />
      {error ? (
        <p className="error" role="alert">{error}</p>
      ) : !data ? (
        <Loading />
      ) : !data.linked ? (
        <Empty icon={ReceiptText} title="Toko ini belum terhubung" text="Tagihan muncul setelah MejaServis menghubungkan toko Anda." />
      ) : (
        <>
          {data.stale && <p className="note">Belum bisa mengambil data terbaru dari MejaServis. Yang tampil adalah data terakhir.</p>}
          {data.status !== 'active' && data.status && (
            <p className="error">Toko sedang dihentikan sementara. Data tetap bisa dibaca, tetapi tidak bisa ditambah. Lunasi tagihan lalu hubungi MejaServis.</p>
          )}
          {data.plan && (
            <Panel title={planText(data)}>
              <p>
                {inTrial(data)
                  ? `Semua fitur terbuka gratis sampai ${dateTime(data.trialEndsAt)}. Setelah itu tagihan pertama terbit.`
                  : data.plan === 'basic'
                    ? 'Paket Lengkap menambah suku cadang, kas, uang muka, komisi teknisi, foto kondisi, unduh Excel, karyawan tanpa batas, dan menghapus iklan MejaServis.'
                    : 'Semua fitur terbuka.'}
              </p>
              <p>
                <b>{money(planPrice(data.prices, data.plan, data.billing))}</b> per {billings[data.billing].per}
              </p>
              <a className="btn" href={waLink(providerPhone, 'Halo, saya ingin mengganti paket sewa MejaServis untuk toko saya.')} target="_blank" rel="noreferrer">
                Ganti paket lewat WhatsApp
              </a>
            </Panel>
          )}
          <Panel title="Cara membayar">
            {data.bankAccountNumber ? (
              <p>
                Transfer ke {data.bankName} <b>{data.bankAccountNumber}</b> atas nama {data.bankAccountHolder}, lalu tekan Sudah transfer.
              </p>
            ) : (
              <p>Nomor rekening belum tersedia. Hubungi MejaServis sebelum membayar.</p>
            )}
          </Panel>
          <Panel title="Tagihan">
            {!data.invoices?.length && <Empty icon={ReceiptText} title="Belum ada tagihan" text="Tagihan terbit sendiri." />}
            {data.invoices?.map((i) => (
              <Row
                key={i._id}
                title={money(i.amount)}
                text={`${i.plan ? `${planText(i)}. ` : ''}${period(i)}`}
                note={i.status === 'paid' ? `Lunas ${date(i.paidAt)}` : `Jatuh tempo ${date(i.dueDate)}, tagihan ${shortId(i._id)}`}
              >
                {invoicePill(i)}
                {i.status === 'unpaid' && data.bankAccountNumber && (
                  <button className="link" onClick={() => report(i)}>
                    Sudah transfer
                  </button>
                )}
              </Row>
            ))}
          </Panel>
        </>
      )}
    </div>
  );
}
