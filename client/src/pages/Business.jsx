import { useState } from 'react';
import { Laptop, Smartphone } from '../icons.jsx';
import { attempt, date, deviceTypes, displayEmail, money, statuses } from '../lib.js';
import { Empty, Field, List, PageTitle, Panel, Row, Stats, ask, useLoad } from '../ui.jsx';

// Undangan bisnis yang menunggu jawaban pemilik akun ini.
export function Invitations({ apiCall, notify, onUser }) {
  const source = useLoad(apiCall, '/business/invitations');
  const answer = (id, accept) =>
    attempt(
      notify,
      async () => {
        const { user } = await apiCall(`/business/invitations/${id}`, { method: 'POST', body: { accept } });
        await source.reload();
        onUser(user);
      },
      accept ? 'Anda bergabung ke akun bisnis itu.' : 'Undangan ditolak.'
    );
  if (!source.data?.length) return null;
  return (
    <Panel title="Undangan akun bisnis" text="Bila diterima, pemilik bisnis dan anggotanya melihat nama dan email Anda, dan Anda melihat perangkat serta servis bisnis itu.">
      {source.data.map((i) => (
        <Row key={i.id} title={i.name}>
          <button className="btn btn-primary" onClick={() => answer(i.id, true)}>
            Terima
          </button>
          <button className="btn" onClick={() => answer(i.id, false)}>
            Tolak
          </button>
        </Row>
      ))}
    </Panel>
  );
}

export function DevicePage({ apiCall, notify, onNewService }) {
  const devices = useLoad(apiCall, '/business/devices');
  const team = useLoad(apiCall, '/business/members');
  const report = useLoad(apiCall, '/business/report');
  const [email, setEmail] = useState('');
  async function addDevice() {
    const values = await ask({
      title: 'Tambah perangkat',
      fields: [
        { name: 'type', label: 'Jenis', value: 'Laptop', options: deviceTypes },
        { name: 'brand', label: 'Merek', maxLength: 50, required: true },
        { name: 'model', label: 'Model', maxLength: 80, required: true },
        { name: 'assetTag', label: 'Kode aset (boleh dikosongkan)', maxLength: 80 },
      ],
      confirm: 'Tambah perangkat',
    });
    if (values)
      await attempt(
        notify,
        async () => {
          await apiCall('/business/devices', { method: 'POST', body: values });
          await Promise.all([devices.reload(), report.reload()]);
        },
        'Perangkat ditambahkan.'
      );
  }
  async function addMember(e) {
    e.preventDefault();
    await attempt(
      notify,
      async () => {
        await apiCall('/business/members', { method: 'POST', body: { email } });
        setEmail('');
        await team.reload();
      },
      'Undangan disimpan. Pemilik akun perlu menerimanya dulu.'
    );
  }
  const cancelInvite = (invite) =>
    attempt(
      notify,
      async () => {
        await apiCall(`/business/invites/${invite.id}`, { method: 'DELETE' });
        await team.reload();
      },
      'Undangan dibatalkan.'
    );
  async function removeMember(member) {
    if (!(await ask({ title: `Hapus ${member.name} dari tim?`, text: 'Akses ke perangkat dan servis perusahaan dicabut.', confirm: 'Hapus anggota', danger: true })))
      return;
    await attempt(
      notify,
      async () => {
        await apiCall(`/business/members/${member._id}`, { method: 'DELETE' });
        await team.reload();
      },
      'Anggota dihapus.'
    );
  }
  const r = report.data;
  return (
    <div className="page">
      <PageTitle
        title="Inventaris"
        description="Perangkat perusahaan, anggota tim, dan biaya servisnya."
        action={
          <button className="btn btn-primary" onClick={addDevice}>
            Tambah perangkat
          </button>
        }
      />
      {report.error && <p className="error">{report.error}</p>}
      <Stats
        items={[
          ['Perangkat', r?.deviceCount],
          ['Tiket servis', r?.requestCount],
          ['Biaya disetujui', r && money(r.approvedSpend)],
        ]}
      />
      <Panel title="Perangkat">
        <List source={devices} empty={{ title: 'Belum ada perangkat', text: 'Tambahkan perangkat pertama milik perusahaan.', action: 'Tambah perangkat', onAction: addDevice }}>
          {(d) => (
            <Row
              key={d._id}
              icon={d.type === 'Laptop' ? Laptop : Smartphone}
              title={`${d.brand} ${d.model}`}
              text={[deviceTypes[d.type], d.assetTag].filter(Boolean).join(', ')}
              note={`Ditambahkan ${date(d.createdAt)}`}
            >
              <button className="link" onClick={() => onNewService(d)}>
                Minta servis
              </button>
            </Row>
          )}
        </List>
      </Panel>
      <Panel title="Anggota tim">
        <List source={{ ...team, data: team.data?.members }} empty={{ title: 'Belum ada anggota', text: 'Undang lewat email akun mereka.' }}>
          {(m) => (
            <Row key={m._id} title={m.name} text={displayEmail(m.email)}>
              {String(m._id) === String(team.data.business.ownerId) ? (
                <span>Pemilik</span>
              ) : (
                team.data.canManage && (
                  <button className="link link-danger" onClick={() => removeMember(m)}>
                    Hapus
                  </button>
                )
              )}
            </Row>
          )}
        </List>
        {team.data?.invites.map((i) => (
          <Row key={i.id} title={i.email} text="Menunggu jawaban. Hanya akun yang sudah terdaftar saat diundang yang bisa menerima.">
            <button className="link link-danger" onClick={() => cancelInvite(i)}>
              Batalkan
            </button>
          </Row>
        ))}
        {team.data?.canManage && (
          <form className="inline-form" onSubmit={addMember}>
            <Field label="Email akun pelanggan yang akan diundang" type="email" value={email} onChange={setEmail} required />
            <button className="btn">Undang anggota</button>
          </form>
        )}
      </Panel>
      <Panel title="Riwayat biaya">
        {r?.requests.slice(0, 20).map((row) => (
          <Row key={row.id} title={`${row.device?.brand} ${row.device?.model}`} text={`${row.category}, ${statuses[row.status].toLowerCase()}`} note={date(row.createdAt)}>
            <b>{row.approvedQuoteTotal ? money(row.approvedQuoteTotal) : 'Belum disetujui'}</b>
          </Row>
        ))}
        {r && !r.requests.length && <Empty title="Belum ada biaya" text="Biaya muncul setelah penawaran disetujui." />}
      </Panel>
    </div>
  );
}
