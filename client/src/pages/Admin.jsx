import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, BadgeCheck, Bell, Check, CircleHelp, CreditCard, FileCheck2, Plus, ShieldCheck, Store, UserRound, Wrench } from 'lucide-react';
import { API, money, displayEmail, roles, methods, statuses, whatsappStatuses } from '../lib.js';
import { Field, PageTitle, Empty } from '../ui.jsx';

export function AdminPage({ user, apiCall, notify }) {
  const [tab, setTab] = useState('overview'),
    [data, setData] = useState(null),
    [reports, setReports] = useState(null),
    [applications, setApplications] = useState([]),
    [disputes, setDisputes] = useState([]),
    [payments, setPayments] = useState([]),
    [audit, setAudit] = useState([]),
    [notificationLogs, setNotificationLogs] = useState([]),
    [serviceRequests, setServiceRequests] = useState([]),
    [serviceTechnicians, setServiceTechnicians] = useState([]),
    [users, setUsers] = useState([]),
    [settings, setSettings] = useState({}),
    [loading, setLoading] = useState(false),
    [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [a, d, l, pay, o, u, r, n, s, t] = await Promise.all([
        apiCall('/admin/overview'),
        apiCall('/role-applications'),
        apiCall('/admin/disputes'),
        apiCall('/admin/payments'),
        apiCall('/admin/audit'),
        apiCall('/admin/users'),
        apiCall('/admin/reports'),
        apiCall('/admin/notifications?limit=50'),
        apiCall('/services'),
        apiCall('/services/technicians'),
      ]);
      setData(a);
      setSettings(a.settings);
      setApplications(d);
      setDisputes(l);
      setPayments(pay);
      setAudit(o);
      setUsers(u);
      setReports(r);
      setNotificationLogs(n);
      setServiceRequests(s);
      setServiceTechnicians(t);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [apiCall, user]);
  useEffect(() => {
    load();
  }, [load]);
  async function decision(id, decision) {
    try {
      await apiCall(`/role-applications/${id}`, { method: 'PATCH', body: { decision } });
      notify(`Pengajuan ${decision === 'approve' ? 'disetujui' : 'ditolak'}.`);
      await load();
    } catch (e) {
      notify(e.message);
    }
  }
  async function save(e) {
    e.preventDefault();
    try {
      const value = await apiCall('/admin/settings', { method: 'PATCH', body: settings });
      setSettings(value);
      notify('Konfigurasi berhasil disimpan.');
    } catch (e) {
      notify(e.message);
    }
  }
  async function resolve(id, status) {
    const resolution = prompt('Catatan penanganan sengketa (opsional)') || '';
    try {
      await apiCall(`/admin/disputes/${id}`, { method: 'PATCH', body: { status, resolution } });
      await load();
    } catch (e) {
      notify(e.message);
    }
  }
  async function retryWhatsApp(id) {
    try {
      await apiCall(`/admin/notifications/${id}/retry`, { method: 'POST', body: {} });
      notify('Percobaan pengiriman WhatsApp selesai.');
      await load();
    } catch (e) {
      notify(e.message);
    }
  }
  async function assignService(id, technicianId) {
    try {
      await apiCall(`/services/${id}/assign`, { method: 'POST', body: { technicianId } });
      notify('Teknisi ditugaskan; pelanggan menerima pembaruan status.');
      await load();
    } catch (e) {
      notify(e.message);
    }
  }
  if (!user)
    return (
      <div className="inner-page">
        <PageTitle
          kicker="OPERASIONAL"
          title={
            <>
              Operasional terjaga.
              <br />
              <em>Dengan jejak yang jelas.</em>
            </>
          }
          description="Masuk sebagai admin untuk mengelola marketplace demo."
        />
      </div>
    );
  return (
    <div className="inner-page admin-page">
      <PageTitle
        kicker="PUSAT OPERASIONAL"
        title={
          <>
            Menjaga kepercayaan.
            <br />
            <em>Menjaga setiap proses.</em>
          </>
        }
        description="Moderasi akun, periksa sengketa, dan kelola aturan platform dengan audit trail yang tidak dapat dihapus dari dashboard."
      />
      <div className="admin-kpi-grid">
        {[
          ['PENGGUNA', data?.users, 'Terdaftar di demo'],
          ['TIKET SERVIS', data?.requests, 'Tersimpan dalam sistem'],
          ['PESANAN', data?.orders, 'Transaksi sandbox'],
          ['VOLUME SANDBOX', money(data?.sandboxVolume), 'Tidak mewakili dana nyata'],
          ['PENGAJUAN PERAN', data?.pendingApplications, 'Menunggu pemeriksaan'],
          ['SENGKETA AKTIF', data?.openDisputes, 'Perlu ditinjau'],
        ].map(([label, val, sub], i) => (
          <div className={`admin-kpi admin-kpi-${i % 4}`} key={label}>
            <span>{label}</span>
            <b>{val ?? '—'}</b>
            <small>{sub}</small>
          </div>
        ))}
      </div>
      <div className="admin-console">
        <div className="admin-tabs">
          {[
            ['overview', 'Ikhtisar'],
            ['assignments', 'Penugasan servis'],
            ['roles', 'Persetujuan peran'],
            ['categories', 'Kategori servis'],
            ['sellers', 'Verifikasi seller'],
            ['technicians', 'Verifikasi teknisi'],
            ['claims', 'Klaim garansi'],
            ['payments', 'Pembayaran'],
            ['disputes', 'Sengketa'],
            ['users', 'Pengguna'],
            ['settings', 'Kebijakan'],
            ['reports', 'Laporan'],
            ['notifications', 'Notifikasi WA'],
            ['audit', 'Jejak audit'],
          ].map(([id, label]) => (
            <button className={tab === id ? 'active' : ''} key={id} onClick={() => setTab(id)}>
              {label}
              {id === 'roles' && applications.filter((a) => a.status === 'pending').length > 0 && (
                <i>{applications.filter((a) => a.status === 'pending').length}</i>
              )}
            </button>
          ))}
        </div>
        {error && <p className="form-error admin-error">{error}</p>}
        {loading && (
          <div className="admin-loading">
            <span className="spinner" /> Menyegarkan data operasional
          </div>
        )}
        {tab === 'overview' && (
          <div className="admin-overview-tab">
            <div className="admin-welcome-note">
              <span>
                <ShieldCheck size={21} />
              </span>
              <div>
                <b>Jejak setiap keputusan, selalu tercatat.</b>
                <small>
                  Persetujuan penawaran dan aktivitas admin disimpan pada riwayat yang tidak dapat
                  diedit lewat antarmuka.
                </small>
              </div>
            </div>
            <div className="admin-overview-columns">
              <div>
                <b className="tiny-label">TINDAKAN CEPAT</b>
                {[
                  ['roles', 'Tinjau pengajuan peran', 'Seller dan teknisi mitra'],
                  ['disputes', 'Periksa sengketa terbuka', 'Dokumentasikan penyelesaian'],
                  ['settings', 'Tinjau kebijakan platform', 'Garansi, komisi, pembatalan'],
                ].map(([id, t, s]) => (
                  <button className="admin-action-row" key={id} onClick={() => setTab(id)}>
                    <span>
                      <b>{t}</b>
                      <small>{s}</small>
                    </span>
                    <ArrowRight size={15} />
                  </button>
                ))}
              </div>
              <div>
                <b className="tiny-label">RINGKASAN SISTEM</b>
                <div className="admin-health-row">
                  <span className="online-dot" />
                  <span>
                    <b>Database MongoDB</b>
                    <small>Terhubung dan menyimpan data</small>
                  </span>
                  <span className="health-ok">AKTIF</span>
                </div>
                <div className="admin-health-row">
                  <span className="online-dot" />
                  <span>
                    <b>Sandbox pembayaran</b>
                    <small>Uji transaksi · tanpa dana nyata</small>
                  </span>
                  <span className="health-ok">SIMULASI</span>
                </div>
                <div className="admin-health-row">
                  <span className="online-dot" />
                  <span>
                    <b>Adapter logistik</b>
                    <small>Opsi kurir & tracking mock</small>
                  </span>
                  <span className="health-ok">SIMULASI</span>
                </div>
              </div>
            </div>
          </div>
        )}
        {tab === 'roles' && <AdminApplications items={applications} onDecision={decision} />}
        {tab === 'assignments' && (
          <AdminServiceAssignments
            requests={serviceRequests.filter((row) => row.status === 'requested')}
            technicians={serviceTechnicians}
            onAssign={assignService}
          />
        )}
        {tab === 'categories' && <AdminServiceCategories apiCall={apiCall} notify={notify} />}
        {tab === 'sellers' && <AdminSellerVerification apiCall={apiCall} notify={notify} />}
        {tab === 'technicians' && <AdminTechnicianVerification apiCall={apiCall} notify={notify} />}
        {tab === 'claims' && <AdminWarrantyClaims apiCall={apiCall} notify={notify} />}
        {tab === 'payments' && (
          <AdminPayments items={payments} apiCall={apiCall} notify={notify} onChanged={load} />
        )}
        {tab === 'disputes' && <AdminDisputes items={disputes} onResolve={resolve} />}
        {tab === 'users' && (
          <AdminUsers items={users} apiCall={apiCall} notify={notify} onChanged={load} />
        )}
        {tab === 'settings' && (
          <AdminSettings value={settings} onChange={setSettings} onSubmit={save} />
        )}
        {tab === 'reports' && (
          <section className="admin-table-panel">
            <div className="admin-table-title">
              <span className="tiny-label">RINGKASAN OPERASIONAL</span>
              <h3>Laporan platform</h3>
              <p>Nilai transaksi dan komisi merupakan catatan simulasi, bukan dana nyata.</p>
            </div>
            <div className="admin-kpi-grid">
              <div className="admin-kpi"><span>KOMISI TERCATAT</span><b>{money(reports?.sandboxCommission)}</b><small>Ledger simulasi</small></div>
              <div className="admin-kpi"><span>KLAIM TERBUKA</span><b>{reports?.openClaims ?? '—'}</b><small>Perlu ditinjau</small></div>
              <div className="admin-kpi"><span>SENGKETA TERBUKA</span><b>{reports?.openDisputes ?? '—'}</b><small>Menunggu penanganan</small></div>
              <div className="admin-kpi"><span>WA GAGAL</span><b>{reports?.failedWhatsApp ?? '—'}</b><small>Dapat dicoba ulang bila API aktif</small></div>
            </div>
            <div className="admin-overview-columns">
              <div>
                <b className="tiny-label">TIKET PER STATUS</b>
                {(reports?.services || []).map((row) => <div className="business-member-row" key={row._id}><span>{statuses[row._id] || row._id}</span><b>{row.count}</b></div>)}
              </div>
              <div>
                <b className="tiny-label">PESANAN PER STATUS</b>
                {(reports?.orders || []).map((row) => <div className="business-member-row" key={row._id}><span>{statuses[row._id] || row._id}</span><b>{row.count}</b></div>)}
              </div>
            </div>
            <div className="admin-table-title"><h3>Transaksi pembayaran</h3></div>
            {(reports?.payments || []).map((row) => (
              <div className="business-member-row" key={row._id}>
                <span>{statuses[row._id] || row._id}</span>
                <b>{row.count} · {money(row.amount)}</b>
              </div>
            ))}
            <div className="admin-table-title"><h3>Performa teknisi</h3></div>
            {(reports?.technicians || []).map((row) => (
              <div className="admin-review-row" key={row.userId}>
                <span className="review-avatar"><Wrench size={17} /></span>
                <div><b>{row.name}</b><small>{row.delivered} tiket diserahkan dari {row.total} penugasan · {row.reviewCount} ulasan</small></div>
                <strong>{row.averageRating ? `${Number(row.averageRating).toFixed(1)} ★` : 'Belum dinilai'}</strong>
              </div>
            ))}
            {!reports?.technicians?.length && <p>Belum ada data penugasan teknisi.</p>}
          </section>
        )}
        {tab === 'notifications' && (
          <section className="admin-table-panel">
            <div className="admin-table-title">
              <span className="tiny-label">PEMANTAUAN PENGIRIMAN</span>
              <h3>Riwayat notifikasi WhatsApp</h3>
              <p>Pesan hanya dapat dikirim kepada penerima yang sudah menyetujui WhatsApp.</p>
            </div>
            {notificationLogs.map((item) => (
              <div className="admin-review-row" key={item._id}>
                <span className="review-avatar"><Bell size={17} /></span>
                <div>
                  <b>{item.recipientName} · {item.type}</b>
                  <small>{item.text}</small>
                  <small>{new Date(item.createdAt).toLocaleString('id-ID')} · percobaan {item.whatsappAttempts || 1}{item.whatsappErrorCode ? ` · kode ${item.whatsappErrorCode}` : ''}</small>
                </div>
                <span className={`status-pill status-${item.whatsappStatus}`}>{whatsappStatuses[item.whatsappStatus] || whatsappStatuses.pending}</span>
                {item.whatsappStatus === 'failed' && <button className="button button-cream" onClick={() => retryWhatsApp(item._id)}>Kirim ulang</button>}
              </div>
            ))}
            {!notificationLogs.length && <p>Belum ada riwayat notifikasi.</p>}
          </section>
        )}
        {tab === 'audit' && <AdminAudit items={audit} />}
      </div>
    </div>
  );
}

export function AdminServiceAssignments({ requests, technicians, onAssign }) {
  const [selection, setSelection] = useState({});
  return (
    <section className="admin-table-panel">
      <div className="admin-table-title">
        <span className="tiny-label">PENUGASAN TEKNISI</span>
        <h3>Permintaan servis baru</h3>
        <p>Pilih teknisi tersedia. Benturan jadwal dan kecocokan metode akan diperiksa server.</p>
      </div>
      {requests.map((row) => (
        <div className="admin-review-row" key={row._id}>
          <span className="review-avatar"><Wrench size={17} /></span>
          <div>
            <b>{row.device?.brand} {row.device?.model} · {row.category}</b>
            <small>{methods[row.method]}{row.scheduledAt ? ` · ${new Date(row.scheduledAt).toLocaleString('id-ID')}` : ' · Waktu fleksibel'}{row.address ? ` · ${row.address}` : ''}</small>
          </div>
          <select
            aria-label={`Teknisi untuk ${row.device?.brand || 'perangkat'} ${row.device?.model || ''}`}
            value={selection[row._id] || ''}
            onChange={(event) => setSelection((current) => ({ ...current, [row._id]: event.target.value }))}
          >
            <option value="">Pilih teknisi</option>
            {technicians
              .filter((technician) => technician.methods?.includes(row.method))
              .map((technician) => (
                <option value={technician.userId} key={technician._id}>
                  {technician.user?.name || 'Teknisi'} · ★ {technician.rating || '—'}
                </option>
              ))}
          </select>
          <button
            className="button button-dark"
            disabled={!selection[row._id]}
            onClick={() => onAssign(row._id, selection[row._id])}
          >
            Tugaskan
          </button>
        </div>
      ))}
      {!requests.length && <p>Belum ada permintaan yang menunggu penugasan admin.</p>}
    </section>
  );
}

export function AdminSellerVerification({ apiCall, notify }) {
  const [rows, setRows] = useState([]),
    [error, setError] = useState('');
  const load = useCallback(
    () =>
      apiCall('/admin/sellers')
        .then(setRows)
        .catch((e) => setError(e.message)),
    [apiCall]
  );
  useEffect(() => {
    load();
  }, [load]);
  async function review(profile, verified) {
    const note = prompt(verified ? 'Catatan verifikasi (opsional)' : 'Alasan penolakan/pencabutan');
    if (!verified && !note?.trim()) return notify('Alasan diperlukan.');
    try {
      await apiCall(`/admin/sellers/${profile._id}`, { method: 'PATCH', body: { verified, note } });
      notify(verified ? 'Toko diverifikasi.' : 'Verifikasi toko dicabut.');
      await load();
    } catch (e) {
      notify(e.message);
    }
  }
  return (
    <div className="admin-table-panel">
      <div className="admin-table-title">
        <span className="tiny-label">MODERASI TOKO</span>
        <h3>Verifikasi seller</h3>
        <p>Toko belum terverifikasi tidak dapat menerbitkan produk.</p>
      </div>
      {error && <p className="form-error">{error}</p>}
      {rows.map((p) => (
        <div className="admin-review-row" key={p._id}>
          <span className="review-avatar">
            <Store size={18} />
          </span>
          <div>
            <b>{p.storeName}</b>
            <small>
              {p.user?.name} · {displayEmail(p.user?.email)}
            </small>
            {p.reviewNote && <p>{p.reviewNote}</p>}
          </div>
          <span className={`status-pill status-${p.verified ? 'approved' : 'pending'}`}>
            {p.verified ? 'Terverifikasi' : 'Menunggu'}
          </span>
          {!p.verified && (
            <button className="approve-button" onClick={() => review(p, true)}>
              <Check size={14} /> Verifikasi
            </button>
          )}
          {p.verified && (
            <button className="reject-button" onClick={() => review(p, false)}>
              Cabut akses
            </button>
          )}
        </div>
      ))}
      {!error && !rows.length && (
        <Empty
          icon={Store}
          title="Belum ada toko"
          text="Profil seller muncul setelah pengajuan peran disetujui."
        />
      )}
    </div>
  );
}

export function AdminTechnicianVerification({ apiCall, notify }) {
  const [rows, setRows] = useState([]),
    [error, setError] = useState('');
  const load = useCallback(
    () =>
      apiCall('/admin/technicians')
        .then(setRows)
        .catch((e) => setError(e.message)),
    [apiCall]
  );
  useEffect(() => {
    load();
  }, [load]);
  async function review(profile, verified) {
    const note = prompt(verified ? 'Catatan verifikasi' : 'Alasan pencabutan verifikasi');
    if (!verified && (!note?.trim() || note.trim().length < 5))
      return notify('Alasan minimal 5 karakter.');
    try {
      await apiCall(`/admin/technicians/${profile._id}`, {
        method: 'PATCH',
        body: { verified, note: note || undefined },
      });
      notify(verified ? 'Teknisi diverifikasi.' : 'Verifikasi teknisi dicabut.');
      await load();
    } catch (e) {
      notify(e.message);
    }
  }
  return (
    <div className="admin-table-panel">
      <div className="admin-table-title">
        <span className="tiny-label">MODERASI TEKNISI</span>
        <h3>Verifikasi teknisi</h3>
        <p>Teknisi yang belum diverifikasi tidak menerima pekerjaan baru.</p>
      </div>
      {error && <p className="form-error">{error}</p>}
      {rows.map((p) => (
        <div className="admin-review-row" key={p._id}>
          <span className="review-avatar">
            <Wrench size={18} />
          </span>
          <div>
            <b>{p.user?.name || 'Akun teknisi'}</b>
            <small>
              {displayEmail(p.user?.email)} · {p.skills?.join(', ') || 'Keahlian belum diatur'}
            </small>
            {p.reviewNote && <p>{p.reviewNote}</p>}
          </div>
          <span className={`status-pill status-${p.verified ? 'approved' : 'pending'}`}>
            {p.verified ? 'Terverifikasi' : 'Menunggu'}
          </span>
          {!p.verified && (
            <button className="approve-button" onClick={() => review(p, true)}>
              <Check size={14} /> Verifikasi
            </button>
          )}
          {p.verified && (
            <button className="reject-button" onClick={() => review(p, false)}>
              Cabut akses
            </button>
          )}
        </div>
      ))}
      {!error && !rows.length && (
        <Empty
          icon={Wrench}
          title="Belum ada teknisi"
          text="Profil teknisi muncul setelah pengajuan peran disetujui."
        />
      )}
    </div>
  );
}

export function AdminWarrantyClaims({ apiCall, notify }) {
  const [rows, setRows] = useState([]),
    [error, setError] = useState('');
  const load = useCallback(
    () =>
      apiCall('/admin/warranty-claims')
        .then(setRows)
        .catch((e) => setError(e.message)),
    [apiCall]
  );
  useEffect(() => {
    load();
  }, [load]);
  async function review(claim, decision) {
    const reason = prompt('Alasan atau catatan penanganan (minimal 5 karakter)');
    if (!reason?.trim()) return;
    try {
      await apiCall(`/warranty-claims/${claim._id}`, {
        method: 'PATCH',
        body: { decision, reason },
      });
      notify('Klaim diperbarui dan pelanggan diberi notifikasi.');
      await load();
    } catch (e) {
      notify(e.message);
    }
  }
  return (
    <div className="admin-table-panel">
      <div className="admin-table-title">
        <span className="tiny-label">DUKUNGAN PASCA SERVIS</span>
        <h3>Klaim garansi</h3>
        <p>Setiap keputusan menyimpan peninjau, waktu, dan alasan.</p>
      </div>
      {error && <p className="form-error">{error}</p>}
      {rows.map((c) => (
        <div className="admin-review-row" key={c._id}>
          <span className="review-avatar">
            <ShieldCheck size={18} />
          </span>
          <div>
            <b>Klaim #{String(c._id).slice(-7)}</b>
            <small>{c.description}</small>
            {c.decisionReason && <p>{c.decisionReason}</p>}
          </div>
          <span className={`status-pill status-${c.status}`}>{c.status}</span>
          {['open', 'investigating'].includes(c.status) && (
            <>
              <button className="approve-button" onClick={() => review(c, 'investigating')}>
                Tinjau
              </button>
              <button className="approve-button" onClick={() => review(c, 'approved')}>
                Setujui
              </button>
              <button className="reject-button" onClick={() => review(c, 'rejected')}>
                Tolak
              </button>
            </>
          )}
        </div>
      ))}
      {!error && !rows.length && (
        <Empty icon={ShieldCheck} title="Belum ada klaim" text="Klaim baru akan muncul di sini." />
      )}
    </div>
  );
}

export function AdminApplications({ items, onDecision }) {
  const pending = items.filter((x) => x.status === 'pending');
  return (
    <div className="admin-table-panel">
      <div className="admin-table-title">
        <span className="tiny-label">AKSES MARKETPLACE</span>
        <h3>Persetujuan peran</h3>
        <p>Peran aktif hanya diberikan setelah admin memeriksa pengajuan.</p>
      </div>
      {pending.map((a) => (
        <div className="admin-review-row" key={a._id}>
          <span className="review-avatar">
            <UserRound size={19} />
          </span>
          <div>
            <b>{roles[a.role] || a.role}</b>
            <small>
              Pengguna {String(a.userId).slice(-8)} <i>·</i>{' '}
              {new Date(a.createdAt).toLocaleDateString('id-ID')}
            </small>
            {a.details && <p>{a.details}</p>}
          </div>
          <button className="approve-button" onClick={() => onDecision(a._id, 'approve')}>
            <Check size={14} /> Setujui
          </button>
          <button className="reject-button" onClick={() => onDecision(a._id, 'reject')}>
            Tolak
          </button>
        </div>
      ))}
      {!pending.length && (
        <Empty
          icon={BadgeCheck}
          title="Semua pengajuan sudah ditinjau"
          text={
            items.length
              ? `Riwayat berisi ${items.length} pengajuan.`
              : 'Pengajuan peran seller & teknisi baru akan muncul di sini.'
          }
        />
      )}
    </div>
  );
}

export function AdminDisputes({ items, onResolve }) {
  return (
    <div className="admin-table-panel">
      <div className="admin-table-title">
        <span className="tiny-label">PENANGANAN SENGKETA</span>
        <h3>Kasus yang perlu perhatian</h3>
        <p>Tindakan penyelesaian membuat catatan permanen pada audit log.</p>
      </div>
      {items.map((d) => (
        <div className="dispute-row" key={d._id}>
          <span className="dispute-icon">
            <CircleHelp size={18} />
          </span>
          <span>
            <b>
              {d.contextType} · #{String(d.contextId).slice(-6)}
            </b>
            <small>
              {d.description || 'Tidak ada catatan tambahan'} · Dibuka{' '}
              {new Date(d.createdAt).toLocaleDateString('id-ID')}
            </small>
          </span>
          <span className={`status-pill status-${d.status}`}>{d.status}</span>
          <select value={d.status} onChange={(e) => onResolve(d._id, e.target.value)}>
            <option value="open">Terbuka</option>
            <option value="investigating">Ditinjau</option>
            <option value="resolved">Selesai</option>
            <option value="rejected">Ditolak</option>
          </select>
        </div>
      ))}
      {!items.length && (
        <Empty
          icon={ShieldCheck}
          title="Belum ada sengketa terbuka"
          text="Setiap eskalasi yang membutuhkan admin akan dicatat di sini."
        />
      )}
    </div>
  );
}

export function AdminServiceCategories({ apiCall, notify }) {
  const empty = {
    name: '',
    deviceType: 'Phone',
    minPrice: 0,
    maxPrice: 0,
    description: '',
    warrantyMinimumDays: 30,
    active: true,
  };
  const [rows, setRows] = useState([]),
    [draft, setDraft] = useState(empty),
    [error, setError] = useState('');
  const load = useCallback(
    () =>
      apiCall('/admin/service-categories')
        .then(setRows)
        .catch((e) => setError(e.message)),
    [apiCall]
  );
  useEffect(() => {
    load();
  }, [load]);
  async function create(e) {
    e.preventDefault();
    try {
      await apiCall('/admin/service-categories', {
        method: 'POST',
        body: {
          ...draft,
          minPrice: Number(draft.minPrice),
          maxPrice: Number(draft.maxPrice),
          warrantyMinimumDays: Number(draft.warrantyMinimumDays),
        },
      });
      setDraft(empty);
      notify('Kategori servis ditambahkan.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
  async function save(id, value) {
    try {
      await apiCall(`/admin/service-categories/${id}`, {
        method: 'PATCH',
        body: {
          ...value,
          minPrice: Number(value.minPrice),
          maxPrice: Number(value.maxPrice),
          warrantyMinimumDays: Number(value.warrantyMinimumDays),
        },
      });
      notify('Kategori dan kisaran harga diperbarui.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <div className="admin-table-panel">
      <div className="admin-table-title">
        <span className="tiny-label">REFERENSI SERVIS</span>
        <h3>Kategori & kisaran harga</h3>
        <p>
          Kisaran ini membantu pelanggan membuat keputusan awal; teknisi tetap mengirim penawaran
          final.
        </p>
      </div>
      {error && <p className="form-error">{error}</p>}
      <form className="admin-category-form" onSubmit={create}>
        <b>Tambah kategori</b>
        <div className="form-row">
          <label>
            Nama kategori
            <input
              required
              minLength={2}
              maxLength={80}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </label>
          <label>
            Perangkat
            <select
              value={draft.deviceType}
              onChange={(e) => setDraft({ ...draft, deviceType: e.target.value })}
            >
              <option>Phone</option>
              <option>Laptop</option>
              <option>Semua</option>
            </select>
          </label>
        </div>
        <div className="form-row">
          <label>
            Harga minimum (Rp)
            <input
              type="number"
              min="0"
              max="1000000000"
              required
              value={draft.minPrice}
              onChange={(e) => setDraft({ ...draft, minPrice: e.target.value })}
            />
          </label>
          <label>
            Harga maksimum (Rp)
            <input
              type="number"
              min="0"
              max="1000000000"
              required
              value={draft.maxPrice}
              onChange={(e) => setDraft({ ...draft, maxPrice: e.target.value })}
            />
          </label>
        </div>
        <label>
          Garansi minimum (hari)
          <input
            type="number"
            min="0"
            max="3650"
            required
            value={draft.warrantyMinimumDays}
            onChange={(e) => setDraft({ ...draft, warrantyMinimumDays: e.target.value })}
          />
        </label>
        <label>
          Deskripsi
          <textarea
            required
            minLength={5}
            maxLength={400}
            value={draft.description}
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
          />
        </label>
        <button className="button button-dark">
          Tambah kategori <Plus size={14} />
        </button>
      </form>
      {rows.map((category) => (
        <CategoryEditor
          key={category._id}
          category={category}
          onSave={(value) => save(category._id, value)}
        />
      ))}
      {!rows.length && (
        <Empty
          icon={Wrench}
          title="Belum ada kategori servis"
          text="Tambahkan kategori dan kisaran harga referensi."
        />
      )}
    </div>
  );
}

export function AdminPayments({ items, apiCall, notify, onChanged }) {
  async function refund(payment) {
    const reason = prompt('Alasan refund simulasi (minimal 5 karakter)');
    if (!reason?.trim() || reason.trim().length < 5)
      return notify('Alasan refund minimal 5 karakter.');
    try {
      await apiCall(`/admin/payments/${payment._id}/refund`, { method: 'POST', body: { reason } });
      notify('Refund simulasi dicatat; ledger pesanan dibatalkan.');
      await onChanged();
    } catch (e) {
      notify(e.message);
    }
  }
  return (
    <div className="admin-table-panel">
      <div className="admin-table-title">
        <span className="tiny-label">PEMBAYARAN SANDBOX</span>
        <h3>Riwayat transaksi</h3>
        <p>Refund bersifat simulasi, diaudit, dan tidak memindahkan dana nyata.</p>
      </div>
      {items.map((p) => (
        <div className="admin-review-row" key={p._id}>
          <span className="review-avatar">
            <CreditCard size={18} />
          </span>
          <div>
            <b>
              {money(p.amount)} · {p.method || 'sandbox'}
            </b>
            <small>
              Pesanan #{String(p.orderId).slice(-7)} ·{' '}
              {new Date(p.createdAt).toLocaleString('id-ID')}
            </small>
            {p.refundReason && <p>Alasan refund: {p.refundReason}</p>}
          </div>
          <span
            className={`status-pill status-${p.status === 'paid' ? 'approved' : p.status === 'refunded' ? 'rejected' : 'pending'}`}
          >
            {p.status === 'paid' ? 'Terbayar' : p.status === 'refunded' ? 'Direfund' : 'Menunggu'}
          </span>
          {p.status === 'paid' && (
            <button className="reject-button" onClick={() => refund(p)}>
              Refund simulasi
            </button>
          )}
        </div>
      ))}
      {!items.length && (
        <Empty
          icon={CreditCard}
          title="Belum ada transaksi"
          text="Pembayaran sandbox yang masuk akan dicatat di sini."
        />
      )}
    </div>
  );
}

export function AdminUsers({ items, apiCall, notify, onChanged }) {
  async function setStatus(user) {
    const status = user.status === 'suspended' ? 'active' : 'suspended';
    const reason = prompt(
      status === 'suspended' ? 'Alasan menonaktifkan akun' : 'Catatan pengaktifan kembali'
    );
    if (!reason?.trim() || reason.trim().length < 5) return notify('Alasan minimal 5 karakter.');
    try {
      await apiCall(`/admin/users/${user._id}/status`, {
        method: 'PATCH',
        body: { status, reason },
      });
      notify(
        status === 'active'
          ? 'Akun diaktifkan kembali.'
          : 'Akun dinonaktifkan dan semua sesinya dicabut.'
      );
      await onChanged();
    } catch (e) {
      notify(e.message);
    }
  }
  return (
    <div className="admin-table-panel">
      <div className="admin-table-title">
        <span className="tiny-label">AKUN PLATFORM</span>
        <h3>Pengguna terdaftar</h3>
        <p>Penonaktifan memutus sesi aktif dan dicatat di audit.</p>
      </div>
      {items.map((u) => (
        <div className="user-admin-row" key={u._id}>
          <span className="review-avatar">{u.name?.slice(0, 1)}</span>
          <span>
            <b>{u.name}</b>
            <small>
              {displayEmail(u.email)} <i>·</i> Bergabung{' '}
              {new Date(u.createdAt).toLocaleDateString('id-ID')}
            </small>
          </span>
          <div className="user-role-chips">
            {u.roles?.map((r) => (
              <span key={r}>{roles[r] || r}</span>
            ))}
          </div>
          <span
            className={`status-pill status-${u.status === 'suspended' ? 'rejected' : 'approved'}`}
          >
            {u.status === 'suspended' ? 'Dinonaktifkan' : 'Aktif'}
          </span>
          <button
            className={u.status === 'suspended' ? 'approve-button' : 'reject-button'}
            onClick={() => setStatus(u)}
          >
            {u.status === 'suspended' ? 'Aktifkan' : 'Nonaktifkan'}
          </button>
        </div>
      ))}
    </div>
  );
}

export function AdminSettings({ value, onChange, onSubmit }) {
  return (
    <form className="admin-settings-form" onSubmit={onSubmit}>
      <div className="admin-table-title">
        <span className="tiny-label">KONFIGURASI DEMO</span>
        <h3>Aturan platform yang dapat diubah</h3>
        <p>Nilai ini berlaku sebagai asumsi awal untuk demonstrasi V1.0.</p>
      </div>
      <div className="form-row">
        <Field
          label="Komisi platform (%)"
          value={Math.round((value.commissionRate ?? 0.1) * 100)}
          onChange={(v) => onChange({ ...value, commissionRate: Number(v) / 100 })}
          type="number"
          min={0}
          max={50}
        />
        <Field
          label="Biaya diagnosis (Rp)"
          value={value.diagnosisFee || 0}
          onChange={(v) => onChange({ ...value, diagnosisFee: Number(v) })}
          type="number"
          min={0}
        />
      </div>
      <div className="form-row">
        <Field
          label="Biaya kunjungan (Rp)"
          value={value.visitFee || 0}
          onChange={(v) => onChange({ ...value, visitFee: Number(v) })}
          type="number"
          min={0}
        />
        <Field
          label="SLA default (jam)"
          value={value.slaHours || 24}
          onChange={(v) => onChange({ ...value, slaHours: Number(v) })}
          type="number"
          min={1}
        />
      </div>
      <div className="form-row">
        <Field
          label="Garansi phone (hari)"
          value={value.warrantyDefaults?.phone ?? 30}
          onChange={(v) =>
            onChange({
              ...value,
              warrantyDefaults: { ...value.warrantyDefaults, phone: Number(v) },
            })
          }
          type="number"
          min={0}
        />
        <Field
          label="Garansi laptop (hari)"
          value={value.warrantyDefaults?.laptop ?? 30}
          onChange={(v) =>
            onChange({
              ...value,
              warrantyDefaults: { ...value.warrantyDefaults, laptop: Number(v) },
            })
          }
          type="number"
          min={0}
        />
      </div>
      <Field
        label="Kebijakan pembatalan"
        value={value.cancellationPolicy || ''}
        onChange={(v) => onChange({ ...value, cancellationPolicy: v })}
      >
        <textarea
          value={value.cancellationPolicy || ''}
          onChange={(e) => onChange({ ...value, cancellationPolicy: e.target.value })}
          maxLength={800}
        />
      </Field>
      <Field
        label="Kebijakan refund simulasi"
        value={value.refundPolicy || ''}
        onChange={(v) => onChange({ ...value, refundPolicy: v })}
      >
        <textarea
          value={value.refundPolicy || ''}
          onChange={(e) => onChange({ ...value, refundPolicy: e.target.value })}
          maxLength={800}
        />
      </Field>
      <Field
        label="Kebijakan retur"
        value={value.returnPolicy || ''}
        onChange={(v) => onChange({ ...value, returnPolicy: v })}
      >
        <textarea
          value={value.returnPolicy || ''}
          onChange={(e) => onChange({ ...value, returnPolicy: e.target.value })}
          maxLength={800}
        />
      </Field>
      <div className="form-row">
        <Field
          label="Masa pengajuan retur (hari)"
          value={value.returnWindowDays ?? 7}
          onChange={(v) => onChange({ ...value, returnWindowDays: Number(v) })}
          type="number"
          min={1}
          max={60}
        />
      </div>
      <button className="button button-dark">
        Simpan kebijakan <Check size={15} />
      </button>
    </form>
  );
}

export function AdminAudit({ items }) {
  return (
    <div className="admin-table-panel">
      <div className="admin-table-title">
        <span className="tiny-label">CATATAN PERMANEN</span>
        <h3>Jejak audit admin</h3>
        <p>Persetujuan biaya dan perubahan penting tercatat dengan aktor serta waktu.</p>
      </div>
      {items.map((a) => (
        <div className="audit-row" key={a._id}>
          <span className="audit-icon">
            <FileCheck2 size={16} />
          </span>
          <span>
            <b>{a.action}</b>
            <small>
              {a.entity} #{String(a.entityId).slice(-8)} <i>·</i> Aktor #
              {String(a.actorId).slice(-8)}
            </small>
          </span>
          <time>{new Date(a.createdAt || a.at).toLocaleString('id-ID')}</time>
        </div>
      ))}
      {!items.length && (
        <Empty
          icon={FileCheck2}
          title="Aktivitas akan tercatat di sini"
          text="Perubahan status, persetujuan, dan tindakan penting otomatis membuat audit log."
        />
      )}
    </div>
  );
}

export function CategoryEditor({ category, onSave }) {
  const [value, setValue] = useState({ ...category });
  return (
    <form
      className="admin-category-editor"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(value);
      }}
    >
      <div className="form-row">
        <label>
          Nama
          <input
            required
            minLength={2}
            maxLength={80}
            value={value.name}
            onChange={(e) => setValue({ ...value, name: e.target.value })}
          />
        </label>
        <label>
          Perangkat
          <select
            value={value.deviceType}
            onChange={(e) => setValue({ ...value, deviceType: e.target.value })}
          >
            <option>Phone</option>
            <option>Laptop</option>
            <option>Semua</option>
          </select>
        </label>
      </div>
      <div className="form-row">
        <label>
          Minimum (Rp)
          <input
            type="number"
            min="0"
            max="1000000000"
            value={value.minPrice}
            onChange={(e) => setValue({ ...value, minPrice: e.target.value })}
          />
        </label>
        <label>
          Maksimum (Rp)
          <input
            type="number"
            min="0"
            max="1000000000"
            value={value.maxPrice}
            onChange={(e) => setValue({ ...value, maxPrice: e.target.value })}
          />
        </label>
      </div>
      <label>
        Garansi minimum (hari)
        <input
          type="number"
          min="0"
          max="3650"
          value={value.warrantyMinimumDays ?? 30}
          onChange={(e) => setValue({ ...value, warrantyMinimumDays: e.target.value })}
        />
      </label>
      <label>
        Deskripsi
        <textarea
          minLength={5}
          maxLength={400}
          value={value.description || ''}
          onChange={(e) => setValue({ ...value, description: e.target.value })}
        />
      </label>
      <div className="category-editor-actions">
        <label>
          <input
            type="checkbox"
            checked={!!value.active}
            onChange={(e) => setValue({ ...value, active: e.target.checked })}
          />{' '}
          Aktif
        </label>
        <button className="button button-cream button-small">Simpan perubahan</button>
      </div>
    </form>
  );
}
