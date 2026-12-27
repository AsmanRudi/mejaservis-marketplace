import { useContext, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { API, conditionText, date, dateTime, heldDeposit, money, paymentMethods, shortId } from '../lib.js';
import { StoreContext, deviceName } from '../ui.jsx';
import { qrGrid } from '../qr.js';

function QrCode({ text }) {
  const grid = useMemo(() => qrGrid(text), [text]);
  const path = grid.map((row, y) => row.map((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : '')).join('')).join('');
  return (
    <svg className="receipt-qr" viewBox={`0 0 ${grid.length + 8} ${grid.length + 8}`} shapeRendering="crispEdges">
      <path d={path} />
    </svg>
  );
}

// Hanya terlihat saat mencetak. Lebarnya mengikuti kertas yang dipilih petugas.
export function Receipt({ service: s, quote, warranty, condition, link, paper }) {
  const store = useContext(StoreContext);
  const facts = [
    ['Tiket', shortId(s._id)],
    ['Diterima', dateTime(s.createdAt)],
    ['Pelanggan', s.customer?.name],
    ['Nomor HP', s.customer?.phone],
    ['Perangkat', deviceName(s)],
    ['Keluhan', s.complaint],
    ['Kelengkapan', s.accessories],
    ['Kondisi', condition && conditionText(condition)],
  ].filter(([, value]) => value);
  const costs = quote
    ? [
        ...quote.items.map((i) => [i.description, i.amount]),
        ['Diagnosis', quote.diagnosisFee],
        ['Kunjungan', quote.visitFee],
        ['Penjemputan', quote.pickupFee],
      ].filter(([, amount]) => amount > 0)
    : [];
  const deposit = heldDeposit(s);
  const rows = (items) =>
    items.map(([label, value], i) => (
      <div key={i}>
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    ));
  return createPortal(
    <section className={`receipt paper-${paper}`} aria-hidden="true">
      {store.logoVersion && <img src={`${API}/store/logo?v=${store.logoVersion}`} alt="" />}
      <h1>{store.storeName || 'Nota servis'}</h1>
      <p>{[store.contactAddress, store.contactPhone].filter(Boolean).join('. ')}</p>
      <dl>{rows(facts)}</dl>
      {(quote || deposit > 0) && (
        <dl>
          {rows([
            ...costs.map(([label, amount]) => [label, money(amount)]),
            ...(quote ? [['Total', money(quote.total)]] : []),
            ...(deposit ? [['Uang muka', money(deposit)]] : []),
            ...(quote && deposit && !s.payment ? [['Sisa', money(Math.max(0, quote.total - deposit))]] : []),
          ])}
        </dl>
      )}
      <p>
        {s.payment
          ? `${deposit ? 'Dilunasi' : 'Dibayar'} ${money(s.payment.amount)}, ${paymentMethods[s.payment.method].toLowerCase()}, ${date(s.payment.at)}.`
          : quote
            ? 'Belum lunas.'
            : 'Biaya diberitahukan setelah perangkat diperiksa.'}
      </p>
      {warranty && <p>Garansi sampai {date(warranty.expiresAt)}. {warranty.termsSnapshot}</p>}
      <QrCode text={link} />
      <p className="receipt-center">Pindai untuk melihat status servis.</p>
      <p>Bawa nota ini saat mengambil perangkat atau mengajukan garansi.</p>
    </section>,
    document.body
  );
}
