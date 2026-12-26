import { useContext } from 'react';
import { createPortal } from 'react-dom';
import { API, date, dateTime, money, paymentMethods, shortId } from '../lib.js';
import { StoreContext, deviceName } from '../ui.jsx';

// Hanya terlihat saat mencetak; lebarnya pas untuk printer struk maupun kertas biasa.
export function Receipt({ service: s, quote, warranty }) {
  const store = useContext(StoreContext);
  const facts = [
    ['Tiket', shortId(s._id)],
    ['Diterima', dateTime(s.createdAt)],
    ['Pelanggan', s.customer?.name],
    ['Nomor HP', s.customer?.phone],
    ['Perangkat', deviceName(s)],
    ['Keluhan', s.complaint],
    ['Kelengkapan', s.accessories],
  ].filter(([, value]) => value);
  const costs = quote
    ? [
        ...quote.items.map((i) => [i.description, i.amount]),
        ['Diagnosis', quote.diagnosisFee],
        ['Kunjungan', quote.visitFee],
        ['Penjemputan', quote.pickupFee],
      ].filter(([, amount]) => amount > 0)
    : [];
  const rows = (items) =>
    items.map(([label, value], i) => (
      <div key={i}>
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    ));
  return createPortal(
    <section className="receipt" aria-hidden="true">
      {store.logoVersion && <img src={`${API}/store/logo?v=${store.logoVersion}`} alt="" />}
      <h1>{store.storeName || 'Nota servis'}</h1>
      <p>{[store.contactAddress, store.contactPhone].filter(Boolean).join('. ')}</p>
      <dl>{rows(facts)}</dl>
      {quote && (
        <dl>
          {rows([...costs.map(([label, amount]) => [label, money(amount)]), ['Total', money(quote.total)]])}
        </dl>
      )}
      <p>
        {s.payment
          ? `Dibayar ${money(s.payment.amount)}, ${paymentMethods[s.payment.method].toLowerCase()}, ${date(s.payment.at)}.`
          : quote
            ? 'Belum dibayar.'
            : 'Biaya diberitahukan setelah perangkat diperiksa.'}
      </p>
      {warranty && <p>Garansi sampai {date(warranty.expiresAt)}. {warranty.termsSnapshot}</p>}
      <p>Bawa nota ini saat mengambil perangkat atau mengajukan garansi.</p>
    </section>,
    document.body
  );
}
