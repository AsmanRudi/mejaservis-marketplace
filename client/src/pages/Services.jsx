import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, BriefcaseBusiness, Check, ChevronRight, CircleHelp, FileCheck2, MessageCircle, Send, ShieldCheck, Sparkles, Star, Store, Truck, Wrench, X } from 'lucide-react';
import { money, roles, methods, statuses } from '../lib.js';
import { Field, PageTitle, Empty } from '../ui.jsx';

export function ServicesPage({
  user,
  products,
  technicians,
  requests,
  onLogin,
  onCreate,
  onOpen,
  initialComplaint,
  onClearPrefill,
}) {
  const [deviceType, setDeviceType] = useState('Phone'),
    [brand, setBrand] = useState(''),
    [model, setModel] = useState(''),
    [categoryId, setCategoryId] = useState(''),
    [category, setCategory] = useState(''),
    [complaint, setComplaint] = useState(''),
    [method, setMethod] = useState('walk_in'),
    [preferredTechnicianId, setTechnician] = useState(''),
    [address, setAddress] = useState(''),
    [scheduledAt, setDate] = useState(''),
    [busy, setBusy] = useState(false),
    [businessMode, setBusinessMode] = useState(false),
    [batchText, setBatchText] = useState(''),
    [media, setMedia] = useState([]),
    [mediaError, setMediaError] = useState('');
  const relevant = products.filter((c) =>
    deviceType === 'Phone'
      ? ['Phone', 'Semua'].includes(c.deviceType)
      : c.deviceType === 'Laptop' || c.deviceType === 'Semua'
  );
  useEffect(() => {
    if (!initialComplaint) return;
    setComplaint(initialComplaint.slice(0, 1500));
    onClearPrefill?.();
  }, [initialComplaint, onClearPrefill]);
  useEffect(() => {
    if (relevant.length && !relevant.find((x) => x._id === categoryId)) {
      setCategoryId(relevant[0]._id);
      setCategory(relevant[0].name);
    }
  }, [relevant, categoryId]);
  async function addMedia(event) {
    const files = Array.from(event.target.files || []);
    if (media.length + files.length > 3) {
      setMediaError('Maksimal tiga foto per tiket.');
      event.target.value = '';
      return;
    }
    if (
      files.some(
        (file) =>
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 200 * 1024
      )
    ) {
      setMediaError('Gunakan JPEG, PNG, atau WebP maksimal 200 KB per foto.');
      event.target.value = '';
      return;
    }
    try {
      const loaded = await Promise.all(
        files.map(
          (file) =>
            new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = reject;
              reader.readAsDataURL(file);
            })
        )
      );
      setMedia((old) => [...old, ...loaded]);
      setMediaError('');
    } catch {
      setMediaError('Foto tidak dapat dibaca.');
    }
    event.target.value = '';
  }
  async function submit(e) {
    e.preventDefault();
    if (!user) return onLogin();
    setBusy(true);
    try {
      const common = { brand, model, type: deviceType, category, complaint };
      const body = {
        device: common,
        categoryId,
        category,
        complaint,
        method,
        preferredTechnicianId: preferredTechnicianId || undefined,
        address: address || undefined,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
        businessRequest: businessMode,
        media: businessMode ? [] : media,
      };
      if (businessMode && batchText.trim())
        body.devices = batchText
          .trim()
          .split('\n')
          .filter(Boolean)
          .slice(0, 25)
          .map((line) => {
            const [b = brand, m = model, c = category, issue = complaint] = line
              .split('|')
              .map((s) => s.trim());
            return {
              brand: b,
              model: m,
              category: c,
              complaint: issue,
              type: /laptop/i.test(`${b} ${m}`) ? 'Laptop' : 'Phone',
            };
          });
      await onCreate(body);
    } catch (e2) {
      alert(e2.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="inner-page services-page">
      <PageTitle
        kicker="RUANG SERVIS"
        title={
          <>
            Perangkat bermasalah?
            <br />
            <em>Mari kita cari solusinya.</em>
          </>
        }
        description="Mulai dengan cerita Anda. Teknisi lokal akan membantu menemukan langkah yang paling tepat—tanpa ada biaya perbaikan sebelum Anda setuju."
      />
      <div className="service-layout">
        <form className="form-card service-form" onSubmit={submit}>
          <div className="form-heading">
            <span>01</span>
            <div>
              <h3>Ceritakan sedikit tentang perangkat Anda</h3>
              <p>Beberapa detail membantu kami menyiapkan bantuan yang tepat.</p>
            </div>
          </div>
          {user?.roles?.includes('business') && (
            <label className="toggle-field">
              <input
                type="checkbox"
                checked={businessMode}
                onChange={(e) => setBusinessMode(e.target.checked)}
              />
              <span>
                <BriefcaseBusiness size={17} /> Permintaan perusahaan (hingga 25 perangkat)
              </span>
            </label>
          )}
          <div className="form-row">
            <Field label="Jenis perangkat" value={deviceType} onChange={(v) => setDeviceType(v)}>
              <select value={deviceType} onChange={(e) => setDeviceType(e.target.value)}>
                <option>Phone</option>
                <option>Laptop</option>
                <option>Tablet</option>
                <option>Other</option>
              </select>
            </Field>
            <Field
              label="Merek"
              value={brand}
              onChange={setBrand}
              placeholder="Contoh: Samsung"
              required
              maxLength={50}
            />
          </div>
          <Field
            label="Model perangkat"
            value={model}
            onChange={setModel}
            placeholder="Contoh: Galaxy S23"
            required
            maxLength={80}
          />
          <Field
            label="Kategori servis"
            value={categoryId}
            onChange={(id) => {
              setCategoryId(id);
              setCategory(products.find((c) => c._id === id)?.name || '');
            }}
          >
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setCategory(products.find((c) => c._id === e.target.value)?.name || '');
              }}
            >
              {relevant.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} · {money(c.minPrice)}–{money(c.maxPrice)}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Apa yang terjadi?"
            value={complaint}
            onChange={setComplaint}
            placeholder="Ceritakan kapan masalah mulai terasa dan apa yang Anda amati..."
            required
          >
            <textarea
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
              minLength={10}
              maxLength={1500}
              required
              rows={4}
              placeholder="Ceritakan kapan masalah mulai terasa dan apa yang Anda amati..."
            />
          </Field>
          <label className="field-label">
            Foto kondisi perangkat (maks. 3)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={businessMode}
              onChange={addMedia}
            />
            <small>
              JPEG, PNG, atau WebP · maksimal 200 KB per foto. Disimpan pada tiket servis.
            </small>
          </label>
          {mediaError && <p className="form-error">{mediaError}</p>}
          {media.length > 0 && (
            <div className="service-media-preview">
              {media.map((src, index) => (
                <div key={index}>
                  <img src={src} alt={`Lampiran kondisi ${index + 1}`} />
                  <button
                    type="button"
                    onClick={() => setMedia((items) => items.filter((_, i) => i !== index))}
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          )}
          {businessMode && (
            <Field
              label="Daftar perangkat (satu perangkat per baris)"
              value={batchText}
              onChange={setBatchText}
            >
              <textarea
                rows={4}
                value={batchText}
                onChange={(e) => setBatchText(e.target.value)}
                placeholder={
                  'Format: merek | model | kategori | keluhan\nSamsung | A54 | Ganti layar | Layar retak setelah terjatuh'
                }
              />
            </Field>
          )}
          <div className="service-method-heading">
            <b>Pilih cara servis yang paling nyaman</b>
            <small>Metode & biaya yang berlaku dikonfirmasi sebelum jadwal.</small>
          </div>
          <div className="method-cards">
            {[
              ['walk_in', 'Datang langsung', 'Serahkan perangkat di tempat servis', Store],
              ['technician_visit', 'Teknisi ke lokasi', 'Kami menemui Anda di Padang', Wrench],
              ['pickup_delivery', 'Jemput & antar', 'Kurir kami bantu membawa perangkat', Truck],
            ].map(([id, title, copy, Icon]) => (
              <button
                type="button"
                key={id}
                className={`method-card ${method === id ? 'method-selected' : ''}`}
                onClick={() => setMethod(id)}
              >
                <Icon size={18} />
                <span>
                  <b>{title}</b>
                  <small>{copy}</small>
                </span>
                {method === id && <Check size={15} />}
              </button>
            ))}
          </div>
          {method !== 'walk_in' && (
            <Field
              label={method === 'pickup_delivery' ? 'Alamat penjemputan' : 'Alamat kunjungan'}
              value={address}
              onChange={setAddress}
              placeholder="Jalan, nomor, kelurahan, Padang"
              required
              maxLength={240}
            />
          )}
          <Field label="Jadwal pilihan (opsional)" value={scheduledAt} onChange={setDate}>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setDate(e.target.value)}
              min={new Date().toISOString().slice(0, 16)}
            />
          </Field>
          <Field
            label="Teknisi pilihan (opsional)"
            value={preferredTechnicianId}
            onChange={setTechnician}
          >
            <select value={preferredTechnicianId} onChange={(e) => setTechnician(e.target.value)}>
              <option value="">Rekomendasikan teknisi terbaik</option>
              {technicians.map((t) => (
                <option key={t.userId} value={t.userId}>
                  {t.user?.name || 'Teknisi'} · ★ {t.rating} · {t.areas?.join(', ')}
                </option>
              ))}
            </select>
          </Field>
          <div className="estimate-note">
            <Sparkles size={17} />
            <span>
              <b>Diagnosis awal berbantuan AI</b>
              <small>
                Hasil berupa indikasi, bukan diagnosis final. Biaya perbaikan menunggu persetujuan
                Anda.
              </small>
            </span>
          </div>
          <button className="button button-dark button-full" type="submit" disabled={busy}>
            {busy ? 'Mengirim...' : user ? 'Buat permintaan servis' : 'Masuk untuk melanjutkan'}{' '}
            <ArrowRight size={15} />
          </button>
        </form>
        <aside className="service-aside">
          <div className="aside-quote">
            <span className="quote-mark">“</span>
            <p>
              Sebelum memperbaiki, kami memastikan Anda tahu apa yang terjadi—dan berapa biayanya.
            </p>
            <span className="aside-quote-sign">Prinsip MejaServis · Padang</span>
          </div>
          <div className="aside-price">
            <b>TRANSPARAN SEJAK AWAL</b>
            <h3>
              Anda yang
              <br />
              menentukan.
            </h3>
            <ul>
              <li>
                <Check size={15} /> Kisaran harga terlihat sebelum booking
              </li>
              <li>
                <Check size={15} /> Biaya diagnosis diinformasikan dahulu
              </li>
              <li>
                <Check size={15} /> Persetujuan wajib sebelum servis
              </li>
              <li>
                <Check size={15} /> Catatan digital dan riwayat servis
              </li>
            </ul>
            <span className="aside-price-note">
              <ShieldCheck size={15} /> Harga baru tidak berubah sepihak
            </span>
          </div>
          {user && (
            <div className="aside-open-requests">
              <b>Permintaan terbaru</b>
              {requests.slice(0, 3).map((r) => (
                <button key={r._id} onClick={() => onOpen(r._id)}>
                  <span>
                    <b>
                      {r.device?.brand} {r.device?.model}
                    </b>
                    <small>{statuses[r.status]}</small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
              {!requests.length && <small>Permintaan servis Anda akan muncul di sini.</small>}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export function ServiceDetail({ id, apiCall, refresh, user, onClose, notify }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [note, setNote] = useState(''),
    [busy, setBusy] = useState(false),
    [quote, setQuote] = useState({
      diagnosis: '',
      diagnosisFee: 0,
      visitFee: 0,
      pickupFee: 0,
      items: [{ description: 'Komponen dan biaya pengerjaan', amount: 0 }],
      warrantyDays: 30,
      warrantyTerms:
        'Garansi sesuai ketentuan servis. Tidak mencakup kerusakan baru, benturan, atau cairan.',
    }),
    [tab, setTab] = useState('overview'),
    [message, setMessage] = useState(''),
    [reviewRating, setReviewRating] = useState('5'),
    [reviewText, setReviewText] = useState(''),
    [reviewBusy, setReviewBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const x = await apiCall(`/services/${id}`);
      setData(x);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [apiCall, id]);
  useEffect(() => {
    load();
  }, [load]);
  async function status(next) {
    setBusy(true);
    try {
      await apiCall(`/services/${id}/status`, { method: 'PATCH', body: { status: next, note } });
      await load();
      await refresh();
      notify('Status servis diperbarui.');
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function decision(quoteId, decision) {
    try {
      await apiCall(`/services/${id}/quotes/${quoteId}/decision`, {
        method: 'POST',
        body: { decision },
      });
      await load();
      await refresh();
      notify(
        decision === 'approve'
          ? 'Penawaran disetujui.'
          : 'Penawaran ditolak; teknisi dapat mengirim revisi.'
      );
    } catch (e) {
      notify(e.message);
    }
  }
  async function sendQuote(e) {
    e.preventDefault();
    try {
      const parsed = {
        ...quote,
        diagnosisFee: Number(quote.diagnosisFee),
        visitFee: Number(quote.visitFee),
        pickupFee: Number(quote.pickupFee),
        warrantyDays: Number(quote.warrantyDays),
        items: quote.items.map((i) => ({ ...i, amount: Number(i.amount) })),
      };
      await apiCall(`/services/${id}/quotes`, { method: 'POST', body: parsed });
      await load();
      await refresh();
      notify('Penawaran dikirim untuk persetujuan pelanggan.');
    } catch (e) {
      notify(e.message);
    }
  }
  async function sendMessage(e) {
    e.preventDefault();
    if (!message.trim()) return;
    try {
      await apiCall(`/services/${id}/messages`, { method: 'POST', body: { text: message } });
      setMessage('');
      await load();
    } catch (e) {
      notify(e.message);
    }
  }
  async function sendReview(e) {
    e.preventDefault();
    setReviewBusy(true);
    try {
      await apiCall(`/services/${id}/reviews`, {
        method: 'POST',
        body: { rating: Number(reviewRating), review: reviewText },
      });
      setReviewText('');
      await load();
      await refresh();
      notify('Terima kasih, ulasan servis Anda tersimpan.');
    } catch (e) {
      notify(e.message);
    } finally {
      setReviewBusy(false);
    }
  }
  if (error)
    return (
      <div className="service-detail-modal">
        <button className="modal-x" onClick={onClose}>
          <X size={18} />
        </button>
        <Empty icon={CircleHelp} title="Belum dapat membuka tiket" text={error} />
      </div>
    );
  if (!data)
    return (
      <div className="modal-loading">
        <span className="spinner" /> Memuat catatan servis
      </div>
    );
  const s = data.request,
    latest = data.quotes?.[0],
    technician =
      ['technician_internal', 'technician_partner'].some((r) => user?.roles?.includes(r)) &&
      String(s.technicianId) === user?.id,
    customer = String(s.customerId) === user?.id;
  return (
    <div className="service-detail-modal">
      <button className="modal-x" onClick={onClose}>
        <X size={18} />
      </button>
      <div className="detail-topline">
        <span className="tiny-label">TIKET SERVIS · #{String(s._id).slice(-6).toUpperCase()}</span>
        <span className={`status-pill status-${s.status}`}>{statuses[s.status]}</span>
      </div>
      <h2>
        {s.device?.brand} {s.device?.model}
      </h2>
      <p>
        {s.category} <i>·</i> {methods[s.method]}
      </p>
      <div className="detail-tabs">
        <button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>
          Ringkasan
        </button>
        <button className={tab === 'quotes' ? 'active' : ''} onClick={() => setTab('quotes')}>
          Penawaran ({data.quotes.length})
        </button>
        <button className={tab === 'messages' ? 'active' : ''} onClick={() => setTab('messages')}>
          Pesan ({data.messages.length})
        </button>
        <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>
          Riwayat
        </button>
        {customer && s.status === 'delivered' && (
          <button className={tab === 'review' ? 'active' : ''} onClick={() => setTab('review')}>
            Ulasan
          </button>
        )}
      </div>
      {tab === 'overview' && (
        <div className="detail-body">
          <div className="detail-description">
            <b>Keluhan</b>
            <p>{s.complaint}</p>
            {s.media?.length > 0 && (
              <div className="service-media-gallery">
                {s.media.map((src, index) => (
                  <img key={index} src={src} alt={`Foto perangkat ${index + 1}`} />
                ))}
              </div>
            )}
            <b>Diagnosis awal berbantuan AI</b>
            <div className={`ai-report ${s.diagnosis?.safetyFlag ? 'safety-report' : ''}`}>
              <Sparkles size={16} />
              <span>
                {s.diagnosis?.summary}
                <small>{s.diagnosis?.disclaimer}</small>
              </span>
            </div>
            <div className="service-timeline">
              <b>Proses servis</b>
              {[
                'requested',
                'confirmed',
                'diagnosing',
                'awaiting_approval',
                'approved',
                'in_progress',
                'quality_check',
                'completed',
                'delivered',
              ].map((st, i) => (
                <div
                  className={`timeline-row ${s.status === st ? 'current' : data.activity.some((a) => a.event === st) ? 'done' : ''}`}
                  key={st}
                >
                  <span>{i + 1}</span>
                  <b>{statuses[st]}</b>
                </div>
              ))}
            </div>
          </div>
          <aside className="detail-side-card">
            <span className="tiny-label">PERANGKAT ANDA</span>
            <p>
              {s.device?.type} <i>·</i> Tiket {String(s._id).slice(-6).toUpperCase()}
            </p>
            <span className="tiny-label">TEKNISI</span>
            <p>{s.technician?.name || 'Mencari teknisi'}</p>
            <span className="tiny-label">BIAYA DIAGNOSIS</span>
            <p>{s.currentQuoteId ? money(latest?.diagnosisFee) : 'Belum ditetapkan'}</p>
            {latest && (
              <>
                <span className="tiny-label">TOTAL PENAWARAN</span>
                <p>
                  <b>{money(latest.total)}</b>
                </p>
              </>
            )}
            <span className="tiny-label">PERSYETUJUAN</span>
            <p>{s.quoteApproved ? 'Telah disetujui' : 'Pekerjaan berbayar belum diizinkan'}</p>
          </aside>
        </div>
      )}
      {tab === 'quotes' && (
        <div className="detail-body quote-body">
          {data.quotes.map((q) => (
            <div className="quote-card" key={q._id}>
              <div className="quote-card-top">
                <span>
                  <b>Penawaran revisi {q.revision}</b>
                  <small>{new Date(q.createdAt).toLocaleString('id-ID')}</small>
                </span>
                <span className={`status-pill status-${q.status}`}>
                  {q.status === 'pending'
                    ? 'Menunggu keputusan'
                    : q.status === 'approved'
                      ? 'Disetujui'
                      : 'Ditolak'}
                </span>
              </div>
              <p>{q.diagnosis}</p>
              <div className="quote-items">
                {q.items.map((i, n) => (
                  <div key={n}>
                    <span>{i.description}</span>
                    <b>{money(i.amount)}</b>
                  </div>
                ))}
              </div>
              <div className="quote-fees">
                <span>Diagnosis · {money(q.diagnosisFee)}</span>
                <span>Kunjungan · {money(q.visitFee)}</span>
                <span>Penjemputan · {money(q.pickupFee)}</span>
              </div>
              <div className="quote-total">
                <span>Total biaya yang diajukan</span>
                <b>{money(q.total)}</b>
              </div>
              <small>
                Garansi snapshot: {q.warrantyDays} hari · {q.warrantyTerms}
              </small>
              {customer && q.status === 'pending' && (
                <div className="quote-actions">
                  <button className="button button-dark" onClick={() => decision(q._id, 'approve')}>
                    Setujui & lanjutkan <Check size={14} />
                  </button>
                  <button className="button button-cream" onClick={() => decision(q._id, 'reject')}>
                    Tolak penawaran
                  </button>
                </div>
              )}
            </div>
          ))}
          {!data.quotes.length && (
            <Empty
              icon={FileCheck2}
              title="Belum ada penawaran"
              text="Teknisi mengirimkan rincian biaya setelah diagnosis perangkat."
            />
          )}
          {technician && (
            <form className="quote-create-form" onSubmit={sendQuote}>
              <b>Kirim penawaran terperinci</b>
              <Field
                label="Ringkasan diagnosis"
                value={quote.diagnosis}
                onChange={(v) => setQuote({ ...quote, diagnosis: v })}
                required
              />
              <div className="form-row">
                <Field
                  label="Biaya diagnosis (Rp)"
                  type="number"
                  value={quote.diagnosisFee}
                  onChange={(v) => setQuote({ ...quote, diagnosisFee: v })}
                />
                <Field
                  label="Biaya kunjungan (Rp)"
                  type="number"
                  value={quote.visitFee}
                  onChange={(v) => setQuote({ ...quote, visitFee: v })}
                />
              </div>
              <div className="form-row">
                <Field
                  label="Biaya penjemputan (Rp)"
                  type="number"
                  value={quote.pickupFee}
                  onChange={(v) => setQuote({ ...quote, pickupFee: v })}
                />
                <Field
                  label="Komponen & pengerjaan (Rp)"
                  type="number"
                  value={quote.items[0].amount}
                  onChange={(v) =>
                    setQuote({
                      ...quote,
                      items: [{ description: quote.items[0].description, amount: v }],
                    })
                  }
                />
              </div>
              <Field
                label="Garansi (hari)"
                type="number"
                value={quote.warrantyDays}
                onChange={(v) => setQuote({ ...quote, warrantyDays: v })}
              />
              <Field
                label="Ketentuan garansi"
                value={quote.warrantyTerms}
                onChange={(v) => setQuote({ ...quote, warrantyTerms: v })}
              />
              <button className="button button-dark">
                Kirim penawaran <ArrowRight size={15} />
              </button>
            </form>
          )}
        </div>
      )}
      {tab === 'messages' && (
        <div className="chat-panel">
          {data.messages.map((m) => (
            <div
              key={m._id}
              className={`chat-message ${String(m.userId) === user?.id ? 'mine' : ''}`}
            >
              <span>{m.text}</span>
              <small>{new Date(m.createdAt).toLocaleString('id-ID')}</small>
            </div>
          ))}
          {!data.messages.length && (
            <Empty
              icon={MessageCircle}
              title="Percakapan dimulai di sini"
              text="Pesan terkait servis tersimpan bersama tiket Anda."
            />
          )}
          <form onSubmit={sendMessage} className="chat-compose">
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tulis pesan tentang servis ini..."
            />
            <button aria-label="Kirim pesan">
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
      {tab === 'history' && (
        <div className="activity-list">
          {[...data.activity].reverse().map((a, i) => (
            <div key={i}>
              <span>
                <Check size={13} />
              </span>
              <div>
                <b>{statuses[a.event] || a.event}</b>
                <small>
                  {a.note} · {new Date(a.at).toLocaleString('id-ID')}
                </small>
              </div>
            </div>
          ))}
        </div>
      )}
      {tab === 'review' && customer && s.status === 'delivered' && (
        <div className="detail-body quote-body">
          {data.review ? (
            <div className="quote-card">
              <b>Ulasan Anda · {'★'.repeat(data.review.rating)}</b>
              <p>{data.review.review}</p>
              <small>{new Date(data.review.createdAt).toLocaleString('id-ID')}</small>
            </div>
          ) : (
            <form className="quote-create-form" onSubmit={sendReview}>
              <b>Bagaimana pengalaman servis Anda?</b>
              <Field label="Penilaian" value={reviewRating} onChange={setReviewRating}>
                <select value={reviewRating} onChange={(e) => setReviewRating(e.target.value)}>
                  <option value="5">5 · Sangat puas</option>
                  <option value="4">4 · Puas</option>
                  <option value="3">3 · Cukup</option>
                  <option value="2">2 · Kurang puas</option>
                  <option value="1">1 · Tidak puas</option>
                </select>
              </Field>
              <Field label="Ceritakan pengalaman Anda" value={reviewText} onChange={setReviewText}>
                <textarea
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  required
                  minLength={10}
                  maxLength={1000}
                  rows={4}
                  placeholder="Apa yang sudah berjalan baik atau perlu diperbaiki?"
                />
              </Field>
              <button className="button button-dark" disabled={reviewBusy}>
                {reviewBusy ? 'Menyimpan…' : 'Kirim ulasan'} <Star size={14} />
              </button>
            </form>
          )}
        </div>
      )}
      <div className="detail-bottom-actions">
        {customer && s.status === 'awaiting_approval' && (
          <button className="button button-dark" onClick={() => setTab('quotes')}>
            Tinjau penawaran <ArrowRight size={14} />
          </button>
        )}
        {technician && s.status === 'requested' && (
          <button
            className="button button-dark"
            onClick={async () => {
              try {
                await apiCall(`/services/${id}/assign`, { method: 'POST', body: {} });
                await load();
                await refresh();
                notify('Anda menerima tiket.');
              } catch (e) {
                notify(e.message);
              }
            }}
          >
            Terima tugas <Check size={14} />
          </button>
        )}
        {technician && s.status === 'confirmed' && (
          <button className="button button-cream" onClick={() => status('diagnosing')}>
            Mulai diagnosis <ArrowRight size={14} />
          </button>
        )}
        {technician && s.status === 'approved' && (
          <button className="button button-dark" onClick={() => status('in_progress')}>
            Mulai perbaikan <Wrench size={14} />
          </button>
        )}
        {technician && s.status === 'in_progress' && (
          <button className="button button-dark" onClick={() => status('quality_check')}>
            Pemeriksaan kualitas <Check size={14} />
          </button>
        )}
        {technician && s.status === 'quality_check' && (
          <button className="button button-dark" onClick={() => status('completed')}>
            Tandai selesai <Check size={14} />
          </button>
        )}
        {technician && s.status === 'completed' && (
          <button className="button button-dark" onClick={() => status('delivered')}>
            Perangkat diserahkan <Check size={14} />
          </button>
        )}
        {customer && ['requested', 'confirmed'].includes(s.status) && (
          <button className="button button-cream" onClick={() => status('cancelled')}>
            Batalkan permintaan
          </button>
        )}
        {customer && s.status === 'delivered' && data.warranty && (
          <button
            className="button button-cream"
            onClick={async () => {
              const description = prompt('Jelaskan masalah garansi (minimal 10 karakter)');
              if (!description) return;
              try {
                await apiCall(`/services/${id}/warranty-claims`, {
                  method: 'POST',
                  body: { description },
                });
                await load();
                notify('Klaim garansi dikirim.');
              } catch (e) {
                notify(e.message);
              }
            }}
          >
            Ajukan klaim garansi
          </button>
        )}
      </div>
    </div>
  );
}

export function WarrantyPage({ user, apiCall, onLogin }) {
  const [claims, setClaims] = useState([]),
    [error, setError] = useState('');
  useEffect(() => {
    if (user)
      apiCall('/services')
        .then((rows) =>
          Promise.all(
            // Garansi baru terbit setelah perangkat diserahkan.
            rows.filter((s) => ['delivered', 'disputed'].includes(s.status)).map(async (s) => {
              const d = await apiCall(`/services/${s._id}`);
              return { service: s, ...d };
            })
          )
        )
        .then(setClaims)
        .catch((e) => setError(e.message));
  }, [apiCall, user]);
  if (!user)
    return (
      <div className="inner-page">
        <PageTitle
          kicker="GARANSI MEJASERVIS"
          title={
            <>
              Dukungan yang tetap
              <br />
              <em>menyertai setelah servis.</em>
            </>
          }
          description="Masuk untuk melihat sertifikat garansi digital dan riwayat klaim Anda."
        />
        <button className="button button-dark" onClick={onLogin}>
          Masuk ke akun <ArrowRight size={15} />
        </button>
      </div>
    );
  const warranties = claims.filter((x) => x.warranty);
  return (
    <div className="inner-page warranty-page">
      <PageTitle
        kicker="GARANSI & KLAIM"
        title={
          <>
            Layanan selesai.
            <br />
            <em>Perhatian tetap berlanjut.</em>
          </>
        }
        description="Sertifikat digital menyimpan masa berlaku dan ketentuan garansi yang disetujui untuk setiap transaksi."
      />
      {error && <p className="form-error">{error}</p>}
      <div className="warranty-list">
        {warranties.map((x) => (
          <article className="warranty-card" key={x._id}>
            <div className="warranty-card-head">
              <span>
                <ShieldCheck size={22} />
              </span>
              <span className="tiny-label">SERTIFIKAT GARANSI DIGITAL</span>
              <span className="status-pill status-delivered">AKTIF</span>
            </div>
            <h3>
              {x.request.device?.brand} {x.request.device?.model}
            </h3>
            <p>
              {x.request.category} <i>·</i> Servis selesai{' '}
              {new Date(x.warranty.issuedAt).toLocaleDateString('id-ID')}
            </p>
            <div className="warranty-card-details">
              <div>
                <small>BERLAKU SAMPAI</small>
                <b>
                  {new Date(x.warranty.expiresAt).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </b>
              </div>
              <div>
                <small>DURASI SNAPSHOT</small>
                <b>{x.warranty.daysSnapshot} hari</b>
              </div>
            </div>
            <div className="warranty-terms">{x.warranty.termsSnapshot}</div>
            <button
              className="button button-cream"
              onClick={async () => {
                const description = prompt(
                  'Jelaskan masalah yang ingin diklaim (minimal 10 karakter)'
                );
                if (!description) return;
                try {
                  await apiCall(`/services/${x._id}/warranty-claims`, {
                    method: 'POST',
                    body: { description },
                  });
                  alert('Klaim garansi dikirim untuk ditinjau.');
                } catch (e) {
                  alert(e.message);
                }
              }}
            >
              Ajukan klaim garansi <ArrowRight size={14} />
            </button>
            {x.claims?.map((c) => (
              <div className="claim-history" key={c._id}>
                <span className={`status-pill status-${c.status}`}>{c.status}</span>
                <span>{c.description}</span>
              </div>
            ))}
          </article>
        ))}
        {!warranties.length && (
          <Empty
            icon={ShieldCheck}
            title="Sertifikat akan muncul setelah servis selesai"
            text="Ketentuan garansi dan masa berlaku dicatat sebagai snapshot saat Anda menyetujui penawaran."
          />
        )}
      </div>
    </div>
  );
}
