import { useCallback, useContext, useEffect, useState } from 'react';
import { ArrowRight, MessageCircle, Plus, Printer, Send, Trash2 } from 'lucide-react';
import { ShieldCheck } from '../icons.jsx';
import {
  attempt,
  compressPhoto,
  conditionText,
  customerMessage,
  date,
  dateTime,
  deviceTypes,
  heldDeposit,
  methods,
  money,
  paymentMethods,
  shortId,
  statuses,
  waLink,
} from '../lib.js';
import { Empty, Field, List, Loading, Modal, PageTitle, Panel, Pill, ServiceRow, StoreContext, ask, deviceName, isAdminRole, useLoad } from '../ui.jsx';
import { Receipt } from './Receipt.jsx';
import { ServiceParts } from './Finance.jsx';
import { ConditionForm } from './Condition.jsx';
import { Timeline } from './Status.jsx';

const methodHelp = {
  walk_in: 'Bawa perangkat ke toko',
  technician_visit: 'Teknisi datang ke tempat Anda',
  pickup_delivery: 'Perangkat dijemput lalu diantar kembali',
};
const localNow = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export const categoriesFor = (categories, deviceType) =>
  categories.filter((c) => ['Semua', deviceType === 'Laptop' ? 'Laptop' : 'Phone'].includes(c.deviceType));

export function PhotoField({ media, setMedia, setError }) {
  async function addMedia(event) {
    const files = [...event.target.files];
    event.target.value = '';
    if (media.length + files.length > 3) return setError('Paling banyak tiga foto.');
    setError('');
    await attempt(setError, async () => {
      const photos = await Promise.all(files.map(compressPhoto));
      setMedia((old) => [...old, ...photos]);
    });
  }
  return (
    <div className="field">
      <label htmlFor="foto-servis">Foto kondisi, paling banyak tiga (boleh dikosongkan)</label>
      <input id="foto-servis" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={addMedia} />
      {media.length > 0 && (
        <div className="thumbs">
          {media.map((src, i) => (
            <span key={src.slice(-40) + i}>
              <img src={src} alt={`Foto kondisi ${i + 1}`} />
              <button type="button" className="link" onClick={() => setMedia((old) => old.filter((_, n) => n !== i))}>
                Hapus
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// Dipakai pemilik dan admin. Mengembalikan true bila teknisinya sudah ditentukan.
export async function assignTechnician({ user, apiCall, notify }, row) {
  let options;
  if (
    !(await attempt(notify, async () => {
      const able = (await apiCall('/services/technicians')).filter((t) => t.methods?.includes(row.method) && t.userId !== user.id);
      options = { [user.id]: 'Saya sendiri', ...Object.fromEntries(able.map((t) => [t.userId, t.user?.name || 'Teknisi'])) };
    }))
  )
    return false;
  const values = await ask({
    title: `Siapa yang mengerjakan ${deviceName(row)}?`,
    text: 'Bentrok jadwal diperiksa otomatis.',
    fields: [{ name: 'technicianId', label: 'Teknisi', value: user.id, options }],
    confirm: 'Tugaskan',
  });
  return Boolean(values) && attempt(notify, () => apiCall(`/services/${row._id}/assign`, { method: 'POST', body: values }), 'Teknisi ditugaskan.');
}

export function ServicesPage({ user, prefill, categories, technicians, requests, notify, onLogin, onCreate, onOpen }) {
  const [form, setForm] = useState({
    deviceType: prefill.deviceType || 'Phone',
    brand: prefill.brand || '',
    model: prefill.model || '',
    categoryId: '',
    complaint: prefill.complaint || '',
    method: 'walk_in',
    technicianId: '',
    address: '',
    scheduledAt: '',
    business: Boolean(prefill.business),
    batch: '',
  });
  const [media, setMedia] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (name) => (value) => setForm((old) => ({ ...old, [name]: value }));
  const relevant = categoriesFor(categories, form.deviceType);
  const category = relevant.find((c) => c._id === form.categoryId) || relevant[0];
  const available = technicians.filter((t) => t.methods?.includes(form.method));
  async function submit(e) {
    e.preventDefault();
    if (!user) return onLogin();
    if (!category) return setError('Toko belum mengatur jenis servis untuk perangkat ini.');
    setBusy(true);
    setError('');
    const { brand, model, complaint, method, deviceType } = form;
    const devices = form.batch
      .split('\n')
      .filter((line) => line.trim())
      .map((line) => {
        const cells = line.split('|').map((cell) => cell.trim());
        return {
          brand: cells[0] || brand,
          model: cells[1] || model,
          category: cells[2] || category.name,
          complaint: cells[3] || complaint,
          type: /laptop|thinkpad|macbook/i.test(line) ? 'Laptop' : 'Phone',
        };
      });
    await attempt(setError, () =>
      onCreate({
        device: { brand, model, type: deviceType },
        categoryId: category._id,
        category: category.name,
        complaint,
        method,
        preferredTechnicianId: form.technicianId || undefined,
        address: method === 'walk_in' ? undefined : form.address,
        scheduledAt: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : undefined,
        businessRequest: form.business,
        media: form.business ? [] : media,
        ...(form.business && devices.length ? { devices } : {}),
      })
    );
    setBusy(false);
  }
  return (
    <div className="page">
      <PageTitle
        title="Buat permintaan servis"
        description="Ceritakan kerusakannya. Teknisi mengirim rincian biaya, dan perbaikan baru dimulai setelah Anda setuju."
      />
      <div className="split">
        <form className="stack" onSubmit={submit}>
          {user?.roles.includes('business') && (
            <Field type="checkbox" label="Permintaan perusahaan, sampai 25 perangkat" value={form.business} onChange={set('business')} />
          )}
          <div className="form-row">
            <Field label="Jenis perangkat" value={form.deviceType} onChange={set('deviceType')} options={deviceTypes} />
            <Field label="Merek" value={form.brand} onChange={set('brand')} placeholder="Samsung" maxLength={50} required />
          </div>
          <div className="form-row">
            <Field label="Model" value={form.model} onChange={set('model')} placeholder="Galaxy S23" maxLength={80} required />
            <Field
              label="Jenis servis"
              value={category?._id}
              onChange={set('categoryId')}
              options={Object.fromEntries(relevant.map((c) => [c._id, c.name]))}
              hint={category && `Kisaran ${money(category.minPrice)} sampai ${money(category.maxPrice)}`}
            />
          </div>
          <Field
            label="Apa yang terjadi?"
            type="textarea"
            value={form.complaint}
            onChange={set('complaint')}
            placeholder="Kapan mulai terasa dan apa yang Anda lihat"
            minLength={10}
            maxLength={1500}
            required
          />
          {form.business ? (
            <Field
              label="Perangkat lain, satu per baris (boleh dikosongkan)"
              type="textarea"
              value={form.batch}
              onChange={set('batch')}
              placeholder="Samsung | A54 | Ganti layar | Layar retak setelah jatuh"
              hint="Urutannya: merek | model | jenis servis | keluhan. Bila diisi, tiket dibuat dari daftar ini."
            />
          ) : (
            <PhotoField media={media} setMedia={setMedia} setError={setError} />
          )}
          <fieldset className="choices">
            <legend>Cara servis</legend>
            {Object.entries(methods).map(([id, label]) => (
              <label key={id}>
                <input type="radio" name="method" checked={form.method === id} onChange={() => setForm({ ...form, method: id, technicianId: '' })} />
                <b>{label}</b>
                <span>{methodHelp[id]}</span>
              </label>
            ))}
          </fieldset>
          {form.method !== 'walk_in' && (
            <Field label="Alamat lengkap" value={form.address} onChange={set('address')} autoComplete="street-address" maxLength={240} required />
          )}
          <div className="form-row">
            <Field label="Jadwal (boleh dikosongkan)" type="datetime-local" value={form.scheduledAt} onChange={set('scheduledAt')} min={localNow()} />
            <Field
              label="Teknisi"
              value={form.technicianId}
              onChange={set('technicianId')}
              options={{
                '': 'Pilihkan untuk saya',
                ...Object.fromEntries(available.map((t) => [t.userId, t.user?.name || 'Teknisi'])),
              }}
            />
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn-primary btn-large" disabled={busy}>
            {busy ? 'Mengirim…' : user ? 'Kirim permintaan servis' : 'Masuk lalu kirim'}
          </button>
        </form>
        <aside>
          {user && requests.length > 0 ? (
            <Panel title="Permintaan terakhir">
              {requests.slice(0, 5).map((r) => (
                <ServiceRow key={r._id} service={r} onClick={() => onOpen(r._id)} />
              ))}
            </Panel>
          ) : (
            <div className="note">
              <h2>Setelah Anda mengirim</h2>
              <ol>
                <li>Teknisi memeriksa perangkat.</li>
                <li>Anda menerima rincian biaya, lalu menyetujui atau menolaknya.</li>
                <li>Perbaikan berjalan dan tahapnya terlihat di akun Anda.</li>
                <li>Garansi terbit saat perangkat diserahkan.</li>
              </ol>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

const nextStep = {
  confirmed: ['diagnosing', 'Mulai diagnosis'],
  approved: ['in_progress', 'Mulai perbaikan'],
  in_progress: ['quality_check', 'Lanjut ke pemeriksaan kualitas'],
  quality_check: ['completed', 'Tandai selesai diperbaiki'],
  completed: ['delivered', 'Serahkan perangkat'],
};

const hasOpenClaim = (claims) => claims.some((c) => ['open', 'investigating'].includes(c.status));

export async function claimWarranty(apiCall, notify, serviceId) {
  const values = await ask({
    title: 'Klaim garansi',
    text: 'Jelaskan masalah yang muncul lagi setelah servis.',
    fields: [{ name: 'description', label: 'Masalahnya', type: 'textarea', minLength: 10, maxLength: 1200, required: true }],
    confirm: 'Kirim klaim',
  });
  return (
    values &&
    attempt(
      notify,
      () => apiCall(`/services/${serviceId}/warranty-claims`, { method: 'POST', body: values }),
      'Klaim garansi dikirim.'
    )
  );
}

export function ServiceDetail({ id, apiCall, refresh, user, notify }) {
  const store = useContext(StoreContext);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('overview');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  // Pesan untuk pelanggan ditawarkan setiap kali tahap servis berubah.
  const [tell, setTell] = useState(null);
  const [checking, setChecking] = useState(false);
  const [paper, setPaper] = useState(localStorage.getItem('kertas-nota') || '80');
  const load = useCallback(async () => {
    try {
      setData(await apiCall(`/services/${id}`));
    } catch (e) {
      setError(e.message);
    }
  }, [apiCall, id]);
  useEffect(() => {
    load();
  }, [load]);
  if (error) return <Empty title="Tiket belum dapat dibuka" text={error} />;
  if (!data) return <Loading text="Memuat tiket servis" />;

  const s = data.request;
  const admin = user.roles.some(isAdminRole);
  const technicianRole = user.roles.some((r) => r.startsWith('technician'));
  const technician = technicianRole && String(s.technicianId) === user.id;
  const customer = String(s.customerId) === user.id;
  const works = technician || admin;
  const approved = data.quotes.find((q) => q._id === s.approvedQuoteId);
  const pending = data.quotes.find((q) => q._id === s.currentQuoteId && q.status === 'pending');
  // Pelanggan tanpa akun menjawab di toko, lalu petugas mencatatkannya.
  const answers = customer || (works && s.walkIn);
  const canQuote = works && ['confirmed', 'diagnosing', 'awaiting_approval', 'approved'].includes(s.status);
  const needsPayment = works && !s.payment && approved?.total > 0 && ['in_progress', 'quality_check', 'completed'].includes(s.status);
  const next = works && nextStep[s.status];
  const blockedByPayment = s.status === 'completed' && needsPayment;
  const deposit = heldDeposit(s);
  const due = (approved?.total || 0) - deposit;
  const full = store.plan !== 'basic';
  const link = `${window.location.origin}/#status/${data.statusKey}`;
  const text =
    works && s.customer?.phone
      ? customerMessage({ service: s, device: deviceName(s), storeName: store.storeName, quote: pending, due: s.payment ? 0 : due, warranty: data.warranty, link })
      : '';
  const sendLink = waLink(s.customer?.phone || '', text);
  const offerText = text && (tell ?? data.activity.length === 1);

  async function act(path, options, success) {
    setBusy(true);
    const ok = await attempt(
      notify,
      async () => {
        await apiCall(`/services/${id}${path}`, options);
        await load();
        await refresh();
      },
      success
    );
    setBusy(false);
    if (ok && /^\/(status|assign|quotes)/.test(path)) setTell(true);
    return ok;
  }
  const move = (status, note, success = 'Status servis diperbarui.') =>
    act('/status', { method: 'PATCH', body: { status, note } }, success);
  async function cancel() {
    if (await ask({ title: 'Batalkan permintaan ini?', text: 'Tiket ditutup dan tidak dapat dibuka lagi.', confirm: 'Batalkan permintaan', danger: true }))
      move('cancelled', 'Permintaan dibatalkan.', 'Permintaan dibatalkan.');
  }
  async function dispute() {
    const values = await ask({
      title: 'Laporkan masalah ke admin',
      text: 'Admin meninjau tiket ini. Pengerjaan berhenti sementara.',
      fields: [{ name: 'note', label: 'Apa masalahnya?', type: 'textarea', minLength: 10, maxLength: 500, required: true }],
      confirm: 'Kirim laporan',
    });
    if (values) move('disputed', values.note, 'Laporan dikirim ke admin.');
  }
  async function reject(quote) {
    if (await ask({ title: 'Tolak penawaran ini?', text: 'Teknisi dapat mengirim penawaran baru.', confirm: 'Tolak penawaran', danger: true }))
      act(`/quotes/${quote._id}/decision`, { method: 'POST', body: { decision: 'reject' } }, 'Penawaran ditolak.');
  }
  async function recordPayment() {
    if (due < 0) return notify('Uang muka lebih besar dari biaya servis. Kembalikan uang mukanya, lalu catat pembayaran penuh.');
    const values = await ask({
      title: 'Catat pembayaran servis',
      text: deposit
        ? `Biaya ${money(approved.total)} dikurangi uang muka ${money(deposit)}.`
        : `Total penawaran yang disetujui ${money(approved.total)}.`,
      fields: [
        { name: 'method', label: 'Dibayar lewat', value: 'cash', options: { cash: 'Tunai', transfer: 'Transfer', qris: 'QRIS' } },
        { name: 'amount', label: 'Jumlah diterima (Rp)', type: 'number', min: 0, max: 1000000000, value: due, required: true },
        { name: 'note', label: 'Catatan, wajib bila jumlahnya berbeda', maxLength: 300 },
      ],
      confirm: 'Catat pembayaran',
    });
    if (values)
      act('/payment', { method: 'POST', body: { ...values, amount: Number(values.amount) } }, 'Pembayaran dicatat.');
  }
  async function takeDeposit() {
    const values = await ask({
      title: 'Terima uang muka',
      text: 'Langsung masuk ke Kas dan mengurangi sisa tagihan pelanggan.',
      fields: [
        { name: 'amount', label: 'Jumlah (Rp)', type: 'number', min: 1, max: 1000000000, required: true },
        { name: 'method', label: 'Dibayar lewat', value: 'cash', options: { cash: 'Tunai', transfer: 'Transfer', qris: 'QRIS' } },
      ],
      confirm: 'Catat uang muka',
    });
    if (values) act('/deposits', { method: 'POST', body: { ...values, amount: Number(values.amount) } }, 'Uang muka dicatat.');
  }
  async function returnDeposit() {
    const values = await ask({
      title: `Kembalikan uang muka ${money(deposit)}?`,
      text: 'Tercatat sebagai uang keluar di Kas.',
      fields: [{ name: 'method', label: 'Dikembalikan dari', value: 'cash', options: { cash: 'Uang tunai', transfer: 'Rekening' } }],
      confirm: 'Kembalikan uang muka',
      danger: true,
    });
    if (values) act('/deposits/refund', { method: 'POST', body: values }, 'Uang muka dikembalikan.');
  }
  async function print() {
    const values = await ask({
      title: 'Cetak nota',
      text: 'Pilih ukuran kertas di printer Anda. Pilihan ini diingat di perangkat ini.',
      fields: [{ name: 'paper', label: 'Kertas', value: paper, options: { 58: 'Thermal 58 mm', 80: 'Thermal 80 mm', a4: 'Kertas biasa (A4)' } }],
      confirm: 'Cetak',
    });
    if (!values) return;
    localStorage.setItem('kertas-nota', values.paper);
    setPaper(values.paper);
    // Memberi waktu nota digambar ulang sesuai kertasnya.
    setTimeout(() => window.print(), 100);
  }
  async function decideClaim(claim, decision) {
    const title = decision === 'approved' ? 'Setujui klaim' : 'Tolak klaim';
    const values = await ask({
      title,
      fields: [{ name: 'reason', label: 'Catatan untuk pelanggan', type: 'textarea', minLength: 5, maxLength: 500, required: true }],
      confirm: title,
      danger: decision === 'rejected',
    });
    if (
      values &&
      (await attempt(
        notify,
        () => apiCall(`/warranty-claims/${claim._id}`, { method: 'PATCH', body: { ...values, decision } }),
        'Klaim diperbarui.'
      ))
    )
      load();
  }
  async function review() {
    const values = await ask({
      title: 'Beri ulasan servis',
      fields: [
        { name: 'rating', label: 'Penilaian', value: '5', options: { 5: '5, sangat puas', 4: '4, puas', 3: '3, cukup', 2: '2, kurang puas', 1: '1, tidak puas' } },
        { name: 'review', label: 'Pengalaman Anda', type: 'textarea', minLength: 10, maxLength: 1000, required: true },
      ],
      confirm: 'Kirim ulasan',
    });
    if (values)
      act('/reviews', { method: 'POST', body: { ...values, rating: Number(values.rating) } }, 'Terima kasih, ulasan tersimpan.');
  }
  const tabs = [
    ['overview', 'Ringkasan'],
    ['quotes', `Biaya (${data.quotes.length})`],
    ...(s.walkIn ? [] : [['messages', `Pesan (${data.messages.length})`]]),
    ['history', 'Riwayat'],
  ];
  const quoteDecision = (quote) => (
    <div className="actions">
      <button
        className="btn btn-primary"
        disabled={busy}
        onClick={() => act(`/quotes/${quote._id}/decision`, { method: 'POST', body: { decision: 'approve' } }, 'Penawaran disetujui.')}
      >
        {customer ? 'Setujui' : 'Pelanggan setuju'} {money(quote.total)}
      </button>
      <button className="btn" disabled={busy} onClick={() => reject(quote)}>
        {customer ? 'Tolak' : 'Pelanggan menolak'}
      </button>
    </div>
  );
  return (
    <div className="stack">
      {works && <Receipt service={s} quote={approved} warranty={data.warranty} condition={data.condition} link={link} paper={paper} />}
      <div>
        <h2>{deviceName(s)}</h2>
        <p>
          Tiket {shortId(s._id)}. {s.category}, {methods[s.method].toLowerCase()}.
        </p>
        <Pill status={s.status} />
      </div>
      {answers && pending && s.status === 'awaiting_approval' && (
        <div className="note">
          <h3>Biaya {money(pending.total)} menunggu jawaban {customer ? 'Anda' : 'pelanggan'}</h3>
          <p>{pending.diagnosis}</p>
          {quoteDecision(pending)}
        </div>
      )}
      {offerText && (
        <div className="note">
          <h3>Kabari pelanggan</h3>
          <p className="message-preview">{text}</p>
          <div className="actions">
            <a className="btn btn-primary" target="_blank" rel="noreferrer" href={sendLink} onClick={() => setTell(false)}>
              <MessageCircle size={18} /> Buka WhatsApp
            </a>
            <button className="btn" onClick={() => setTell(false)}>
              Nanti saja
            </button>
          </div>
        </div>
      )}
      <div className="actions">
        {admin && s.status === 'requested' && (
          <button className="btn btn-primary" disabled={busy} onClick={async () => (await assignTechnician({ user, apiCall, notify }, s)) && Promise.all([load(), refresh()])}>
            Pilih teknisi
          </button>
        )}
        {technicianRole && !admin && s.status === 'requested' && (technician || !s.technicianId) && (
          <button className="btn btn-primary" disabled={busy} onClick={() => act('/assign', { method: 'POST', body: {} }, 'Tugas diterima.')}>
            Terima tugas
          </button>
        )}
        {canQuote && s.status !== 'approved' && (
          <button className="btn btn-primary" onClick={() => setTab('quotes')}>
            {s.status === 'awaiting_approval' ? 'Lihat atau revisi biaya' : 'Kirim penawaran biaya'}
          </button>
        )}
        {needsPayment && (
          <button className={`btn ${blockedByPayment ? 'btn-primary' : ''}`} disabled={busy} onClick={recordPayment}>
            Catat pembayaran
          </button>
        )}
        {next && !blockedByPayment && (
          <button className={`btn ${s.status === 'confirmed' ? '' : 'btn-primary'}`} disabled={busy} onClick={() => move(next[0])}>
            {next[1]}
          </button>
        )}
        {customer && s.status === 'delivered' && !data.review && s.technicianId && (
          <button className="btn btn-primary" onClick={review}>
            Beri ulasan
          </button>
        )}
        {answers && s.status === 'delivered' && data.warranty && !hasOpenClaim(data.claims) && (
          <button className="btn" onClick={async () => (await claimWarranty(apiCall, notify, id)) && load()}>
            Klaim garansi
          </button>
        )}
        {(customer || admin) && ['requested', 'confirmed'].includes(s.status) && (
          <button className="btn" onClick={cancel}>
            Batalkan permintaan
          </button>
        )}
        {customer && !['requested', 'confirmed', 'cancelled', 'disputed'].includes(s.status) && (
          <button className="btn" onClick={dispute}>
            Laporkan masalah
          </button>
        )}
        {works && full && !s.payment && !['delivered', 'cancelled', 'disputed'].includes(s.status) && (
          <button className="btn" disabled={busy} onClick={takeDeposit}>
            Terima uang muka
          </button>
        )}
        {works && deposit > 0 && !s.payment && (
          <button className="btn" disabled={busy} onClick={returnDeposit}>
            Kembalikan uang muka
          </button>
        )}
        {works && !data.condition && !['delivered', 'cancelled'].includes(s.status) && (
          <button className="btn" onClick={() => setChecking(true)}>
            Catat kondisi perangkat
          </button>
        )}
        {text && !offerText && (
          <a className="btn" target="_blank" rel="noreferrer" href={sendLink}>
            Kabari lewat WhatsApp
          </a>
        )}
        {works && (
          <button className="btn" onClick={print}>
            <Printer size={18} /> Cetak nota
          </button>
        )}
        {works && (
          <button className="btn" onClick={() => attempt(notify, () => navigator.clipboard.writeText(link), 'Tautan status disalin.')}>
            Salin tautan status
          </button>
        )}
      </div>
      {checking && (
        <Modal label="Kondisi perangkat" onClose={() => setChecking(false)}>
          <ConditionForm
            apiCall={apiCall}
            id={id}
            photos={full}
            onDone={() => {
              setChecking(false);
              load();
              notify('Kondisi perangkat dicatat.');
            }}
          />
        </Modal>
      )}
      <div className="tabs" role="tablist">
        {tabs.map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'overview' && (
        <div className="split">
          <div className="stack">
            <dl className="facts">
              <div>
                <dt>Keluhan</dt>
                <dd>{s.complaint}</dd>
              </div>
              {s.customer && !customer && (
                <div>
                  <dt>Pelanggan</dt>
                  <dd>{[s.customer.name, s.customer.phone].filter(Boolean).join(', ')}</dd>
                </div>
              )}
              {s.accessories && (
                <div>
                  <dt>Kelengkapan</dt>
                  <dd>{s.accessories}</dd>
                </div>
              )}
              {data.condition && (
                <div>
                  <dt>Kondisi awal</dt>
                  <dd>
                    {conditionText(data.condition)}. {data.condition.signed ? 'Ditandatangani' : 'Dicatat'} {dateTime(data.condition.at)}.
                    {data.condition.signature && <img className="signature-image" src={data.condition.signature} alt="Tanda tangan pelanggan" />}
                  </dd>
                </div>
              )}
              <div>
                <dt>Teknisi</dt>
                <dd>{s.technician?.name || 'Belum ditentukan'}</dd>
              </div>
              {s.scheduledAt && (
                <div>
                  <dt>Jadwal</dt>
                  <dd>{dateTime(s.scheduledAt)}</dd>
                </div>
              )}
              {s.address && (
                <div>
                  <dt>Alamat</dt>
                  <dd>{s.address}</dd>
                </div>
              )}
              <div>
                <dt>Biaya</dt>
                <dd>{approved ? `${money(approved.total)}, disetujui` : pending ? `${money(pending.total)}, menunggu persetujuan` : 'Belum ada penawaran'}</dd>
              </div>
              {deposit > 0 && (
                <div>
                  <dt>Uang muka</dt>
                  <dd>
                    {money(deposit)}
                    {approved && !s.payment && due >= 0 && `, sisa ${money(due)}`}
                  </dd>
                </div>
              )}
              {s.payment && (
                <div>
                  <dt>Pembayaran</dt>
                  <dd>
                    {money(s.payment.amount)}, {paymentMethods[s.payment.method]}, {dateTime(s.payment.at)}
                    {s.payment.note && `. ${s.payment.note}`}
                  </dd>
                </div>
              )}
              {data.warranty && (
                <div>
                  <dt>Garansi</dt>
                  <dd>Sampai {date(data.warranty.expiresAt)}</dd>
                </div>
              )}
              {data.review && (
                <div>
                  <dt>Ulasan</dt>
                  <dd>
                    {data.review.rating} dari 5. {data.review.review}
                  </dd>
                </div>
              )}
            </dl>
            {works && full && ['approved', 'in_progress', 'quality_check', 'completed', 'delivered'].includes(s.status) && (
              <ServiceParts service={s} apiCall={apiCall} notify={notify} manager={admin} />
            )}
            {data.claims.map((c) => (
              <div className="note" key={c._id}>
                <h3>Klaim garansi</h3>
                <p>{c.description}</p>
                <Pill status={c.status}>{c.status === 'approved' ? 'Disetujui' : undefined}</Pill>
                {c.decisionReason && <p>Jawaban toko: {c.decisionReason}</p>}
                {works && ['open', 'investigating'].includes(c.status) && (
                  <div className="actions">
                    <button className="btn btn-primary" onClick={() => decideClaim(c, 'approved')}>
                      Setujui klaim
                    </button>
                    <button className="btn" onClick={() => decideClaim(c, 'rejected')}>
                      Tolak klaim
                    </button>
                  </div>
                )}
              </div>
            ))}
            {s.diagnosis?.safetyFlag && (
              <p className="error" role="alert">
                {s.diagnosis.summary}
              </p>
            )}
            {s.media?.length > 0 && (
              <div className="photos">
                {s.media.map((src, i) => (
                  <a key={i} href={src} target="_blank" rel="noreferrer">
                    <img src={src} alt={`Foto kondisi ${i + 1}`} loading="lazy" />
                  </a>
                ))}
              </div>
            )}
          </div>
          <Timeline status={s.status} times={Object.fromEntries(data.activity.map((a) => [a.event, a.at]))} />
        </div>
      )}
      {tab === 'quotes' && (
        <div className="stack">
          {data.quotes.map((q) => (
            <article className="quote" key={q._id}>
              <header>
                <h3>Penawaran {q.revision}</h3>
                <Pill status={q.status}>{q.status === 'pending' ? 'Menunggu jawaban' : undefined}</Pill>
              </header>
              <p>{q.diagnosis}</p>
              <dl className="sums">
                {[
                  ...q.items.map((i) => [i.description, i.amount]),
                  ['Diagnosis', q.diagnosisFee],
                  ['Kunjungan', q.visitFee],
                  ['Penjemputan', q.pickupFee],
                ]
                  .filter(([, amount]) => amount > 0)
                  .map(([label, amount], i) => (
                    <div key={i}>
                      <dt>{label}</dt>
                      <dd>{money(amount)}</dd>
                    </div>
                  ))}
                <div className="total">
                  <dt>Total</dt>
                  <dd>{money(q.total)}</dd>
                </div>
              </dl>
              <small>
                Garansi {q.warrantyDays} hari. {q.warrantyTerms}
              </small>
              {answers && pending?._id === q._id && s.status === 'awaiting_approval' && quoteDecision(q)}
            </article>
          ))}
          {!data.quotes.length && !canQuote && (
            <Empty title="Belum ada penawaran" text="Teknisi mengirim rincian biaya setelah memeriksa perangkat." />
          )}
          {canQuote && <QuoteForm busy={busy} onSend={(body) => act('/quotes', { method: 'POST', body }, s.walkIn ? 'Biaya dicatat. Tanyakan persetujuan pelanggan.' : 'Penawaran dikirim ke pelanggan.')} />}
        </div>
      )}
      {tab === 'messages' && (
        <Chat
          messages={data.messages}
          userId={user.id}
          draft={message}
          onDraft={setMessage}
          onSend={async () => {
            if (await attempt(notify, () => apiCall(`/services/${id}/messages`, { method: 'POST', body: { text: message } }))) {
              setMessage('');
              load();
            }
          }}
        />
      )}
      {tab === 'history' && (
        <ul className="history">
          {data.activity.toReversed().map((a, i) => (
            <li key={i}>
              <b>{a.event === 'payment' ? 'Pembayaran' : a.event === 'deposit' ? 'Uang muka' : statuses[a.event] || a.event}</b>
              <span>{a.note}</span>
              <small>{dateTime(a.at)}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function QuoteForm({ onSend, busy }) {
  const [form, setForm] = useState({
    diagnosis: '',
    diagnosisFee: 0,
    visitFee: 0,
    pickupFee: 0,
    warrantyDays: 30,
    warrantyTerms: 'Tidak mencakup kerusakan baru, benturan, atau cairan.',
  });
  const [items, setItems] = useState([{ description: '', amount: '' }]);
  const field = (name, props) => (
    <Field value={form[name]} onChange={(v) => setForm({ ...form, [name]: v })} {...props} />
  );
  const setItem = (index, patch) => setItems(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  const total = [form.diagnosisFee, form.visitFee, form.pickupFee, ...items.map((i) => i.amount)].reduce((sum, n) => sum + Number(n), 0);
  const rupiah = { type: 'number', min: 0, max: 1000000000 };
  return (
    <form
      className="stack quote"
      onSubmit={async (e) => {
        e.preventDefault();
        const sent = await onSend({
          ...form,
          ...Object.fromEntries(['diagnosisFee', 'visitFee', 'pickupFee', 'warrantyDays'].map((key) => [key, Number(form[key])])),
          items: items.map((i) => ({ ...i, amount: Number(i.amount) })),
        });
        if (sent) setItems([{ description: '', amount: '' }]);
      }}
    >
      <h3>Buat penawaran biaya</h3>
      {field('diagnosis', { label: 'Hasil pemeriksaan', type: 'textarea', minLength: 5, maxLength: 1200, required: true })}
      {items.map((item, i) => (
        <div className="item-row" key={i}>
          <Field label="Komponen atau jasa" value={item.description} onChange={(v) => setItem(i, { description: v })} minLength={2} maxLength={180} required />
          <Field label="Harga (Rp)" value={item.amount} onChange={(v) => setItem(i, { amount: v })} {...rupiah} required />
          {items.length > 1 && (
            <button type="button" className="icon-button" aria-label="Hapus baris" onClick={() => setItems(items.filter((_, n) => n !== i))}>
              <Trash2 size={20} />
            </button>
          )}
        </div>
      ))}
      {items.length < 20 && (
        <button type="button" className="link" onClick={() => setItems([...items, { description: '', amount: '' }])}>
          <Plus size={18} /> Tambah baris
        </button>
      )}
      <div className="form-row">
        {field('diagnosisFee', { label: 'Biaya diagnosis (Rp)', ...rupiah })}
        {field('visitFee', { label: 'Biaya kunjungan (Rp)', ...rupiah })}
        {field('pickupFee', { label: 'Biaya penjemputan (Rp)', ...rupiah })}
        {field('warrantyDays', { label: 'Garansi (hari)', type: 'number', min: 0, max: 3650 })}
      </div>
      {field('warrantyTerms', { label: 'Syarat garansi', maxLength: 1000 })}
      <button className="btn btn-primary" disabled={busy}>
        Kirim penawaran {money(total)}
      </button>
    </form>
  );
}

export function Chat({ messages, userId, draft, onDraft, onSend }) {
  return (
    <div className="chat">
      {messages.map((m) => (
        <p key={m._id} className={String(m.userId) === userId ? 'mine' : ''}>
          {m.text}
          <small>{dateTime(m.createdAt)}</small>
        </p>
      ))}
      {!messages.length && <Empty icon={MessageCircle} title="Belum ada pesan" text="Tulis pertanyaan atau kabar di bawah ini." />}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.trim()) onSend();
        }}
      >
        <input aria-label="Tulis pesan" placeholder="Tulis pesan" value={draft} onChange={(e) => onDraft(e.target.value)} maxLength={2000} />
        <button className="btn btn-primary" aria-label="Kirim pesan">
          <Send size={20} />
        </button>
      </form>
    </div>
  );
}

export function WarrantyPage({ apiCall, notify }) {
  // Garansi baru terbit setelah perangkat diserahkan.
  const loadAll = useCallback(async () => {
    const rows = (await apiCall('/services')).filter((s) => ['delivered', 'disputed'].includes(s.status));
    const details = await Promise.all(rows.map((s) => apiCall(`/services/${s._id}`)));
    return details.filter((x) => x.warranty);
  }, [apiCall]);
  const source = useLoad(loadAll);
  return (
    <div className="page">
      <PageTitle title="Garansi" description="Garansi setiap servis, masa berlakunya, dan klaim yang pernah Anda kirim." />
      <List
        source={source}
        empty={{ icon: ShieldCheck, title: 'Belum ada garansi', text: 'Garansi muncul di sini setelah perangkat diserahkan.' }}
      >
        {(x) => {
          const active = new Date(x.warranty.expiresAt) > new Date();
          return (
            <article className="panel" key={x.request._id}>
              <div className="panel-head">
                <div>
                  <h2>{deviceName(x.request)}</h2>
                  <p>{x.request.category}</p>
                </div>
                <Pill status={active ? 'active' : 'inactive'}>{active ? 'Berlaku' : 'Berakhir'}</Pill>
              </div>
              <p>
                <b>
                  {active ? 'Berlaku sampai' : 'Berakhir'} {date(x.warranty.expiresAt)}
                </b>
                , {x.warranty.daysSnapshot} hari sejak {date(x.warranty.issuedAt)}.
              </p>
              <p>{x.warranty.termsSnapshot}</p>
              {x.claims.map((c) => (
                <p key={c._id}>
                  <Pill status={c.status} /> {c.description}
                  {c.decisionReason && ` Jawaban toko: ${c.decisionReason}`}
                </p>
              ))}
              {active && !hasOpenClaim(x.claims) && (
                <button
                  className="btn"
                  onClick={async () => (await claimWarranty(apiCall, notify, x.request._id)) && source.reload()}
                >
                  Klaim garansi <ArrowRight size={18} />
                </button>
              )}
            </article>
          );
        }}
      </List>
    </div>
  );
}
