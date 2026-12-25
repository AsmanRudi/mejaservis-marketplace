import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Box, BriefcaseBusiness, Plus, ShieldCheck } from 'lucide-react';
import { money, displayEmail, roles, statuses } from '../lib.js';
import { Field, PageTitle, Empty } from '../ui.jsx';

export function DevicePage({ user, apiCall, notify, onLogin, onNewService }) {
  const [devices, setDevices] = useState([]),
    [form, setForm] = useState({ brand: '', model: '', type: 'Phone', assetTag: '' }),
    [loading, setLoading] = useState(false),
    [error, setError] = useState('');
  const load = useCallback(
    () =>
      apiCall('/business/devices')
        .then(setDevices)
        .catch((e) => setError(e.message)),
    [apiCall]
  );
  useEffect(() => {
    if (user) load();
  }, [user, load]);
  async function create(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await apiCall('/business/devices', { method: 'POST', body: form });
      setForm({ brand: '', model: '', type: 'Phone', assetTag: '' });
      await load();
    } catch (e2) {
      setError(e2.message);
    } finally {
      setLoading(false);
    }
  }
  if (!user)
    return (
      <div className="inner-page">
        <PageTitle
          kicker="INVENTARIS BISNIS"
          title={
            <>
              Semua perangkat.
              <br />
              <em>Satu kendali.</em>
            </>
          }
          description="Masuk menggunakan akun bisnis untuk mencatat perangkat milik tim."
        />
        <button className="button button-dark" onClick={onLogin}>
          Masuk ke akun <ArrowRight size={15} />
        </button>
      </div>
    );
  return (
    <div className="inner-page devices-page">
      <PageTitle
        kicker="INVENTARIS PERUSAHAAN"
        title={
          <>
            Perangkat dalam
            <br />
            <em>perhatian Anda.</em>
          </>
        }
        description="Catat aset perusahaan dengan detail yang aman, kemudian minta servis untuk satu atau beberapa perangkat sekaligus."
      />
      <div className="business-inventory-summary">
        <span>
          <BriefcaseBusiness size={20} />
        </span>
        <div>
          <b>Inventaris MejaServis Business</b>
          <small>{devices.length} perangkat tercatat · Data tersimpan dalam akun organisasi</small>
        </div>
        <span className="business-secure">
          <ShieldCheck size={14} /> Aman & pribadi
        </span>
      </div>
      <form className="form-card device-create-form" onSubmit={create}>
        <div className="form-heading">
          <span>+</span>
          <div>
            <h3>Catat perangkat perusahaan</h3>
            <p>Nomor seri opsional. Cukup tambahkan empat digit terakhir bila diperlukan.</p>
          </div>
        </div>
        <div className="form-row">
          <Field
            label="Merek"
            value={form.brand}
            onChange={(v) => setForm({ ...form, brand: v })}
            placeholder="Lenovo"
            required
            maxLength={50}
          />
          <Field
            label="Model"
            value={form.model}
            onChange={(v) => setForm({ ...form, model: v })}
            placeholder="ThinkPad T14"
            required
            maxLength={80}
          />
        </div>
        <div className="form-row">
          <Field label="Jenis" value={form.type} onChange={(v) => setForm({ ...form, type: v })}>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option>Phone</option>
              <option>Laptop</option>
              <option>Tablet</option>
              <option>Other</option>
            </select>
          </Field>
          <Field
            label="Kode aset internal"
            value={form.assetTag}
            onChange={(v) => setForm({ ...form, assetTag: v })}
            placeholder="OPS-001"
            maxLength={80}
          />
        </div>
        <button className="button button-dark" disabled={loading}>
          {loading ? 'Menyimpan...' : 'Tambah ke inventaris'} <Plus size={15} />
        </button>
      </form>
      {error && <p className="form-error">{error}</p>}
      <div className="devices-grid">
        {devices.map((d) => (
          <article className="device-card" key={d._id}>
            <span>
              <BriefcaseBusiness size={20} />
            </span>
            <small>{d.assetTag || d.type}</small>
            <h3>
              {d.brand} {d.model}
            </h3>
            <p>
              {d.type} <i>·</i> Ditambahkan {new Date(d.createdAt).toLocaleDateString('id-ID')}
            </p>
            <button onClick={() => onNewService(d)}>
              Minta servis perangkat ini <ArrowRight size={14} />
            </button>
          </article>
        ))}
        {!devices.length && (
          <Empty
            icon={Box}
            title="Belum ada perangkat"
            text="Mulai dengan menambahkan aset perusahaan pertama Anda."
          />
        )}
      </div>
      {user?.roles?.includes('business') && <BusinessTeamPanel apiCall={apiCall} notify={notify} />}
    </div>
  );
}

export function BusinessTeamPanel({ apiCall, notify }) {
  const [data, setData] = useState(null),
    [report, setReport] = useState(null),
    [email, setEmail] = useState(''),
    [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const [team, summary] = await Promise.all([
        apiCall('/business/members'),
        apiCall('/business/report'),
      ]);
      setData(team);
      setReport(summary);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [apiCall]);
  useEffect(() => {
    load();
  }, [load]);
  async function addMember(e) {
    e.preventDefault();
    try {
      await apiCall('/business/members', { method: 'POST', body: { email } });
      setEmail('');
      notify('Anggota ditambahkan ke organisasi.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
  async function removeMember(member) {
    if (!confirm(`Hapus ${member.name} dari organisasi?`)) return;
    try {
      await apiCall(`/business/members/${member._id}`, { method: 'DELETE' });
      notify('Anggota dihapus.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <section className="business-team-panel">
      <div className="business-team-head">
        <span className="tiny-label">ORGANISASI & LAPORAN</span>
        <h3>Tim dan biaya servis</h3>
        <p>
          {data?.business?.name || 'Organisasi Anda'} · Ringkasan inventaris dan pekerjaan yang
          sudah disetujui.
        </p>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="business-report-stats">
        <div>
          <small>PERANGKAT</small>
          <b>{report?.deviceCount ?? '—'}</b>
        </div>
        <div>
          <small>TIKET SERVIS</small>
          <b>{report?.requestCount ?? '—'}</b>
        </div>
        <div>
          <small>BIAYA DISETUJUI</small>
          <b>{money(report?.approvedSpend)}</b>
        </div>
      </div>
      <div className="business-team-columns">
        <div>
          <b>Anggota organisasi</b>
          {data?.members?.map((member) => (
            <div className="business-member-row" key={member._id}>
              <span>{member.name}</span>
              <small>{displayEmail(member.email)}</small>
              {data.canManage && String(member._id) !== String(data.business.ownerId) && (
                <button onClick={() => removeMember(member)}>Hapus</button>
              )}
            </div>
          ))}
          {data?.canManage && (
            <form className="business-member-form" onSubmit={addMember}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email akun bisnis yang sudah disetujui"
                required
              />
              <button className="button button-dark">Tambah anggota</button>
            </form>
          )}
        </div>
        <div>
          <b>Riwayat biaya</b>
          {report?.requests?.slice(0, 8).map((row) => (
            <div className="business-member-row" key={row.id}>
              <span>
                {row.device?.brand} {row.device?.model}
              </span>
              <small>
                {row.category} · {statuses[row.status]} · {money(row.approvedQuoteTotal)}
              </small>
            </div>
          ))}
          {!report?.requests?.length && (
            <small>Permintaan servis perusahaan akan muncul di sini.</small>
          )}
        </div>
      </div>
    </section>
  );
}
