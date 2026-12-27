import { useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { Boxes, Wallet } from '../icons.jsx';
import { download, workbook } from '../xlsx.js';
import { attempt, date, money, paymentMethods, shortId } from '../lib.js';
import { Empty, Field, List, Loading, PageTitle, Panel, Pill, Row, Stats, ask, deviceName, useLoad } from '../ui.jsx';

const expenseCategories = {
  parts: 'Belanja suku cadang',
  goods: 'Belanja barang jualan',
  salary: 'Gaji',
  rent: 'Sewa tempat',
  utilities: 'Listrik, air, internet',
  transport: 'Ongkos jalan',
  other: 'Lainnya',
};
// Tanggal kas memakai WIB di semua zona waktu perangkat.
const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const lastMonths = () => {
  const [year, month] = today().split('-').map(Number);
  return Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => {
      const at = new Date(Date.UTC(year, month - 1 - i, 1));
      return [at.toISOString().slice(0, 7), at.toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' })];
    })
  );
};
const numbers = (values, ...names) => ({ ...values, ...Object.fromEntries(names.map((n) => [n, Number(values[n])])) });

export function CashPage({ apiCall, notify, onService }) {
  const [month, setMonth] = useState(today().slice(0, 7));
  const { data, error, reload } = useLoad(apiCall, `/admin/cash?month=${month}`);
  const run = (action, message) =>
    attempt(
      notify,
      async () => {
        await action();
        await reload();
      },
      message
    );
  async function add() {
    const values = await ask({
      title: 'Catat pengeluaran',
      text: 'Belanja suku cadang lebih baik dicatat lewat Tambah stok di menu Suku cadang, supaya stoknya ikut bertambah.',
      fields: [
        { name: 'category', label: 'Untuk apa', value: 'utilities', options: expenseCategories },
        { name: 'amount', label: 'Jumlah (Rp)', type: 'number', min: 1, max: 1000000000, required: true },
        { name: 'date', label: 'Tanggal', type: 'date', value: today(), max: today(), required: true },
        { name: 'method', label: 'Dibayar dari', value: 'cash', options: { cash: 'Uang tunai', transfer: 'Rekening' } },
        { name: 'note', label: 'Catatan (boleh dikosongkan)', maxLength: 200 },
      ],
      confirm: 'Catat pengeluaran',
    });
    if (values) run(() => apiCall('/admin/expenses', { method: 'POST', body: numbers(values, 'amount') }), 'Pengeluaran dicatat.');
  }
  async function remove(e) {
    if (
      await ask({
        title: `Hapus pengeluaran ${money(e.amount)}?`,
        text: e.category === 'parts' ? 'Stok suku cadang tidak ikut berkurang. Ubah stoknya di menu Suku cadang.' : undefined,
        confirm: 'Hapus',
        danger: true,
      })
    )
      run(() => apiCall(`/admin/expenses/${e._id}`, { method: 'DELETE' }), 'Pengeluaran dihapus.');
  }
  // Semua angka diambil dari laporan yang sedang tampil.
  function exportExcel() {
    const t = data.totals;
    const isoDay = (at) => new Date(new Date(at).getTime() + 7 * 3600e3).toISOString().slice(0, 10);
    download(
      workbook([
        {
          name: 'Ringkasan',
          rows: [
            ['Keterangan', 'Rupiah'],
            ['Uang masuk', t.cashIn + t.bankIn],
            ['Uang keluar', t.cashOut + t.bankOut],
            ['Sisa', t.cashIn + t.bankIn - t.cashOut - t.bankOut],
            ['Untung servis', t.profit],
            ['Komisi teknisi', t.commission],
          ],
        },
        { name: 'Per hari', rows: [['Tanggal', 'Masuk', 'Keluar'], ...data.days.map((d) => [d.date, d.in, d.out])] },
        {
          name: 'Servis',
          rows: [
            ['Tanggal dibayar', 'Tiket', 'Perangkat', 'Jenis servis', 'Biaya', 'Modal', 'Untung', 'Komisi'],
            ...data.services.map((s) => [isoDay(s.paidAt), shortId(s._id), deviceName(s), s.category, s.amount, s.cost, s.profit, s.commission]),
          ],
        },
        {
          name: 'Pengeluaran',
          rows: [
            ['Tanggal', 'Untuk apa', 'Jumlah', 'Dibayar dari', 'Catatan'],
            ...data.expenses.map((e) => [e.date, expenseCategories[e.category], e.amount, paymentMethods[e.method], e.note]),
          ],
        },
        {
          name: 'Komisi',
          rows: [['Teknisi', 'Jumlah servis', 'Untung servis', 'Komisi'], ...data.technicians.map((p) => [p.name, p.services, p.profit, p.commission])],
        },
      ]),
      `kas-${month}.xlsx`
    );
  }
  const t = data?.month === month ? data.totals : null;
  const moneyIn = t && t.cashIn + t.bankIn;
  const moneyOut = t && t.cashOut + t.bankOut;
  return (
    <div className="page">
      <PageTitle
        title="Kas dan laporan"
        description="Uang masuk dari servis dan barang terhitung sendiri. Anda hanya mencatat pengeluaran."
        action={
          <div className="actions">
            <button className="btn btn-primary" onClick={add}>
              <Plus size={18} /> Catat pengeluaran
            </button>
            <button className="btn" onClick={exportExcel} disabled={!t}>
              <Download size={18} /> Unduh Excel
            </button>
          </div>
        }
      />
      <div className="month-pick">
        <Field label="Bulan" value={month} onChange={setMonth} options={lastMonths()} />
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : !t ? (
        <Loading />
      ) : (
        <>
          <Stats
            items={[
              ['Uang masuk', money(moneyIn)],
              ['Uang keluar', money(moneyOut)],
              ['Sisa bulan ini', money(moneyIn - moneyOut)],
              ['Untung servis', money(t.profit), 'Servis lunas dikurangi modal suku cadang'],
            ]}
          />
          <div className="split">
            <Panel title="Asal uang">
              <dl className="sums">
                {[
                  ['Servis', t.service],
                  ['Barang jualan', t.goods],
                  ['Masuk tunai', t.cashIn],
                  ['Masuk lewat rekening', t.bankIn],
                  ['Keluar tunai', t.cashOut],
                  ['Keluar dari rekening', t.bankOut],
                  ...(t.depositsIn ? [['Termasuk uang muka servis', t.depositsIn]] : []),
                  ...(t.depositsOut ? [['Termasuk uang muka dikembalikan', t.depositsOut]] : []),
                  ...(t.refunds ? [['Termasuk uang dikembalikan ke pembeli', t.refunds]] : []),
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{money(value)}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
            <Panel title="Per hari">
              {data.days.map((d) => (
                <Row key={d.date} title={date(d.date)} text={`Masuk ${money(d.in)}, keluar ${money(d.out)}`}>
                  <b>{money(d.in - d.out)}</b>
                </Row>
              ))}
              {!data.days.length && <p>Belum ada uang masuk atau keluar pada bulan ini.</p>}
            </Panel>
          </div>
          <Panel title="Komisi teknisi" text="Dihitung dari untung servis yang sudah lunas. Atur persennya di menu Karyawan.">
            {data.technicians.map((p) => (
              <Row key={p._id} title={p.name} text={`${p.services} servis, untung ${money(p.profit)}`}>
                <b>{money(p.commission)}</b>
              </Row>
            ))}
            {!data.technicians.length && <p>Belum ada komisi pada bulan ini.</p>}
            {data.technicians.length > 0 && <p>Setelah komisi dibayarkan, catat sebagai pengeluaran Gaji supaya sisa kasnya benar.</p>}
          </Panel>
          <Panel title="Pengeluaran">
            {data.expenses.map((e) => (
              <Row
                key={e._id}
                title={expenseCategories[e.category]}
                text={e.note}
                note={`${date(e.date)}, ${paymentMethods[e.method].toLowerCase()}`}
              >
                <b>{money(e.amount)}</b>
                <button className="link link-danger" onClick={() => remove(e)}>
                  Hapus
                </button>
              </Row>
            ))}
            {!data.expenses.length && (
              <Empty icon={Wallet} title="Belum ada pengeluaran" text="Catat listrik, gaji, dan belanja supaya sisa uangnya benar." />
            )}
          </Panel>
          <Panel title="Untung tiap servis" text="Servis yang dibayar pada bulan ini.">
            {data.services.map((s) => (
              <Row
                key={s._id}
                title={deviceName(s)}
                text={`${s.category}, dibayar ${date(s.paidAt)}`}
                note={`Biaya ${money(s.amount)}, modal ${money(s.cost)}${s.commission ? `, komisi ${money(s.commission)}` : ''}`}
                onClick={() => onService(s._id)}
              >
                <b>{money(s.profit)}</b>
              </Row>
            ))}
            {!data.services.length && <p>Belum ada servis yang dibayar.</p>}
          </Panel>
        </>
      )}
    </div>
  );
}

export function PartsPage({ apiCall, notify }) {
  const source = useLoad(apiCall, '/parts');
  const run = (path, method, body, message) =>
    attempt(
      notify,
      async () => {
        await apiCall(path, { method, body });
        await source.reload();
      },
      message
    );
  const fields = (p = {}) => [
    { name: 'name', label: 'Nama suku cadang', placeholder: 'LCD Oppo A17', value: p.name, minLength: 2, maxLength: 120, required: true },
    { name: 'stock', label: p._id ? 'Stok menurut hitungan Anda' : 'Stok sekarang', type: 'number', min: 0, max: 100000, value: p.stock ?? 0, required: true },
    { name: 'cost', label: 'Harga modal per buah (Rp)', type: 'number', min: 0, max: 1000000000, value: p.cost, required: true },
    { name: 'minStock', label: 'Ingatkan bila stok tersisa', type: 'number', min: 0, max: 100000, value: p.minStock ?? 1, required: true },
  ];
  async function add() {
    const values = await ask({
      title: 'Tambah suku cadang',
      text: 'Isi stok yang sudah ada di toko. Belanja berikutnya dicatat lewat Tambah stok.',
      fields: fields(),
    });
    if (values) run('/parts', 'POST', numbers(values, 'stock', 'cost', 'minStock'), 'Suku cadang disimpan.');
  }
  async function edit(p) {
    const values = await ask({ title: `Ubah ${p.name}`, fields: fields(p) });
    if (!values) return;
    // Hanya yang berubah, supaya stok yang baru terpakai teknisi tidak tertimpa.
    const changed = Object.fromEntries(Object.entries(numbers(values, 'stock', 'cost', 'minStock')).filter(([k, v]) => v !== p[k]));
    if (Object.keys(changed).length) run(`/parts/${p._id}`, 'PATCH', changed, 'Suku cadang disimpan.');
  }
  async function restock(p) {
    const values = await ask({
      title: `Tambah stok ${p.name}`,
      text: 'Uang belanjanya langsung tercatat sebagai pengeluaran di Kas.',
      fields: [
        { name: 'quantity', label: 'Jumlah yang dibeli', type: 'number', min: 1, max: 100000, value: 1, required: true },
        { name: 'unitCost', label: 'Harga beli per buah (Rp)', type: 'number', min: 0, max: 1000000000, value: p.cost, required: true },
        { name: 'method', label: 'Dibayar dari', value: 'cash', options: { cash: 'Uang tunai', transfer: 'Rekening' } },
      ],
      confirm: 'Tambah stok',
    });
    if (values) run(`/parts/${p._id}/restock`, 'POST', numbers(values, 'quantity', 'unitCost'), 'Stok bertambah dan belanjanya tercatat di Kas.');
  }
  return (
    <div className="page">
      <PageTitle
        title="Suku cadang"
        description="Stok berkurang saat teknisi mencatat suku cadang di tiket servis. Harga modal hanya terlihat oleh pemilik dan admin."
        action={
          <button className="btn btn-primary" onClick={add}>
            <Plus size={18} /> Tambah suku cadang
          </button>
        }
      />
      <List source={source} empty={{ icon: Boxes, title: 'Belum ada suku cadang', text: 'Catat LCD, baterai, dan komponen lain yang Anda simpan.', action: 'Tambah suku cadang', onAction: add }}>
        {(p) => (
          <Row key={p._id} title={p.name} text={`Stok ${p.stock}, modal ${money(p.cost)}`}>
            {!p.active ? (
              <Pill status="inactive">Tidak dipakai</Pill>
            ) : (
              p.stock <= p.minStock && <Pill status={p.stock ? 'pending' : 'failed'}>{p.stock ? 'Hampir habis' : 'Habis'}</Pill>
            )}
            {p.active && (
              <button className="link" onClick={() => restock(p)}>
                Tambah stok
              </button>
            )}
            <button className="link" onClick={() => edit(p)}>
              Ubah
            </button>
            <button className="link" onClick={() => run(`/parts/${p._id}`, 'PATCH', { active: !p.active }, p.active ? 'Suku cadang tidak ditawarkan lagi ke teknisi.' : 'Suku cadang dipakai lagi.')}>
              {p.active ? 'Berhenti pakai' : 'Pakai lagi'}
            </button>
          </Row>
        )}
      </List>
    </div>
  );
}

// Bagian di tiket servis. Pelanggan tidak melihatnya.
export function ServiceParts({ service, apiCall, notify, manager }) {
  const path = `/services/${service._id}/parts`;
  const used = useLoad(apiCall, path);
  const run = (url, options, message) =>
    attempt(
      notify,
      async () => {
        await apiCall(url, options);
        await used.reload();
      },
      message
    );
  async function add() {
    let parts;
    if (!(await attempt(notify, async () => (parts = (await apiCall('/parts')).filter((p) => p.stock > 0 && p.active !== false))))) return;
    if (!parts.length) return notify('Belum ada suku cadang yang tersedia. Isi dulu di menu Suku cadang.');
    const values = await ask({
      title: 'Pakai suku cadang',
      text: 'Stoknya langsung berkurang.',
      fields: [
        { name: 'partId', label: 'Suku cadang', value: parts[0]._id, options: Object.fromEntries(parts.map((p) => [p._id, `${p.name} (stok ${p.stock})`])) },
        { name: 'quantity', label: 'Jumlah', type: 'number', min: 1, max: 100, value: 1, required: true },
      ],
      confirm: 'Pakai',
    });
    if (values) run(path, { method: 'POST', body: numbers(values, 'quantity') }, 'Suku cadang dicatat.');
  }
  const rows = used.data || [];
  const paid = service.payment ? service.payment.amount + (service.payment.deposit || 0) : 0;
  const cost = rows.reduce((sum, u) => sum + (u.cost || 0) * u.quantity, 0);
  return (
    <Panel title="Suku cadang terpakai" text="Hanya terlihat oleh petugas toko." action="Pakai suku cadang" onAction={add}>
      {used.error && <p className="error">{used.error}</p>}
      {rows.map((u) => (
        <Row key={u._id} title={u.name} text={`${u.quantity} buah${manager ? `, modal ${money(u.cost * u.quantity)}` : ''}`}>
          <button className="link" onClick={() => run(`${path}/${u._id}`, { method: 'DELETE' }, 'Suku cadang dikembalikan ke stok.')}>
            Kembalikan
          </button>
        </Row>
      ))}
      {used.data && !rows.length && <p>Belum ada.</p>}
      {manager && service.payment && (
        <p>
          Untung servis ini <b>{money(paid - cost)}</b>, dari biaya {money(paid)} dikurangi modal {money(cost)}.
        </p>
      )}
    </Panel>
  );
}
