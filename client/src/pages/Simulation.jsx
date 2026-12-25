import { useState } from 'react';
import { ArrowRight, Check, RotateCcw, ShieldCheck } from 'lucide-react';
import { date, money, paymentMethods } from '../lib.js';
import { Field } from '../ui.jsx';

const cases = {
  layar: ['Layar retak', 'Samsung A54', 'Jatuh dari meja, sebagian layar tidak bisa disentuh.', 650000],
  baterai: ['Baterai boros', 'iPhone 11', 'Penuh di pagi hari, siang sudah mati.', 380000],
  cas: ['Tidak bisa dicas', 'Redmi Note 12', 'Kabel sudah diganti, tetap tidak mengisi.', 175000],
};
const steps = ['Terima', 'Tawarkan biaya', 'Disetujui', 'Kerjakan', 'Serahkan'];
const warrantyDays = 30;

export function Simulation() {
  const [step, setStep] = useState(0);
  const [kind, setKind] = useState('layar');
  const [price, setPrice] = useState(cases.layar[3]);
  const [rejected, setRejected] = useState(false);
  const [method, setMethod] = useState('cash');
  const [problem, device, complaint] = cases[kind];
  const total = Number(price) || 0;
  const news = [
    [1, `Tiket ${device} diterima. Teknisi sedang memeriksa.`],
    [2, `Rincian biaya ${money(total)} menunggu jawaban Anda.`],
    [3, 'Anda menyetujui biaya. Teknisi mulai bekerja.'],
    [4, `${device} selesai diperbaiki dan siap diambil.`],
    [5, `Pembayaran ${money(total)} dicatat.`],
  ].filter(([from]) => step >= from);
  const next = () => setStep(step + 1);
  function restart() {
    setStep(0);
    setRejected(false);
    setPrice(cases[kind][3]);
  }
  return (
    <section className={`sim ${step === 2 ? 'sim-customer-turn' : ''}`} aria-label="Simulasi alur servis">
      <ol className="sim-steps">
        {steps.map((label, i) => (
          <li key={label} className={i < step ? 'done' : ''} aria-current={i === step ? 'step' : undefined}>
            {i < step && <Check size={17} />}
            {label}
          </li>
        ))}
      </ol>
      <div className="sim-shop">
        <h2>Layar toko</h2>
        {step === 0 && (
          <>
            <p>Seorang pelanggan datang. Pilih kerusakannya.</p>
            <div className="choices" role="radiogroup" aria-label="Kerusakan">
              {Object.entries(cases).map(([id, row]) => (
                <button
                  key={id}
                  role="radio"
                  aria-checked={kind === id}
                  onClick={() => {
                    setKind(id);
                    setPrice(row[3]);
                  }}
                >
                  <b>{row[0]}</b>
                  <span>{row[1]}</span>
                </button>
              ))}
            </div>
            <button className="btn btn-primary" onClick={next}>
              Terima perangkat <ArrowRight size={18} />
            </button>
          </>
        )}
        {step > 0 && (
          <dl className="facts">
            <div>
              <dt>Perangkat</dt>
              <dd>{device}</dd>
            </div>
            <div>
              <dt>Keluhan</dt>
              <dd>
                {problem}. {complaint}
              </dd>
            </div>
            {step > 1 && (
              <div>
                <dt>Biaya</dt>
                <dd>
                  {money(total)}, garansi {warrantyDays} hari
                </dd>
              </div>
            )}
          </dl>
        )}
        {step === 1 && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              setRejected(false);
              next();
            }}
          >
            {rejected && <p>Pelanggan menolak. Ubah biayanya, lalu kirim lagi.</p>}
            <Field
              label="Biaya komponen dan pengerjaan (Rp)"
              type="number"
              min="1000"
              max="100000000"
              value={price}
              onChange={setPrice}
              required
            />
            <button className="btn btn-primary">
              Kirim ke pelanggan <ArrowRight size={18} />
            </button>
          </form>
        )}
        {step === 2 && <p>Menunggu jawaban. Sekarang Anda jadi pelanggan: jawab di HP-nya.</p>}
        {step === 3 && (
          <>
            <p>Biaya disetujui, jadi teknisi boleh mulai.</p>
            <button className="btn btn-primary" onClick={next}>
              Tandai selesai diperbaiki <Check size={18} />
            </button>
          </>
        )}
        {step === 4 && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              next();
            }}
          >
            <Field
              label={`Pelanggan membayar ${money(total)} lewat`}
              value={method}
              onChange={setMethod}
              options={{ cash: 'Tunai', transfer: 'Transfer', qris: 'QRIS' }}
            />
            <button className="btn btn-primary">
              Catat dan serahkan <Check size={18} />
            </button>
          </form>
        )}
        {step === 5 && (
          <>
            <p>
              Selesai. {money(total)} ({paymentMethods[method].toLowerCase() === 'qris' ? 'QRIS' : paymentMethods[method].toLowerCase()}) masuk ke
              laporan hari ini, dan garansi sudah ada di HP pelanggan.
            </p>
            <button className="btn" onClick={restart}>
              <RotateCcw size={18} /> Ulangi simulasi
            </button>
          </>
        )}
      </div>
      <div className="sim-phone">
        <h2>HP pelanggan</h2>
        <div aria-live="polite">
          {!news.length && <p>Kabar servis akan muncul di sini.</p>}
          {news.map(([from, text]) => (
            <p className="sim-news" key={from}>
              {text}
            </p>
          ))}
          {step === 1 && rejected && <p className="sim-news">Anda menolak biaya sebelumnya.</p>}
          {step === 5 && (
            <p className="sim-warranty">
              <ShieldCheck size={24} />
              <span>
                <b>Garansi {device}</b>
                Berlaku sampai {date(Date.now() + warrantyDays * 86400000)}
              </span>
            </p>
          )}
        </div>
        {step === 2 && (
          <div className="actions">
            <button className="btn btn-primary" onClick={next}>
              Setujui {money(total)}
            </button>
            <button
              className="btn"
              onClick={() => {
                setRejected(true);
                setStep(1);
              }}
            >
              Tolak
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
