import { useEffect, useRef, useState } from 'react';
import { attempt, deviceParts } from '../lib.js';
import { Field } from '../ui.jsx';
import { PhotoField } from './Services.jsx';

export const emptyCondition = { faults: [], untested: false, note: '', signature: undefined };

function SignaturePad({ onChange }) {
  const ref = useRef(null);
  const pen = useRef(null);
  const [signed, setSigned] = useState(false);
  useEffect(() => {
    const canvas = ref.current;
    // Garis tetap tajam di layar HP tanpa membuat gambarnya besar.
    canvas.width = canvas.offsetWidth * 1.5;
    canvas.height = canvas.offsetHeight * 1.5;
  }, []);
  const point = (e) => {
    const box = ref.current.getBoundingClientRect();
    return [(e.clientX - box.left) * (ref.current.width / box.width), (e.clientY - box.top) * (ref.current.height / box.height)];
  };
  function line(e) {
    if (!pen.current) return;
    const context = ref.current.getContext('2d');
    const next = point(e);
    context.lineWidth = 3.5;
    context.lineCap = 'round';
    context.strokeStyle = '#14211a';
    context.beginPath();
    context.moveTo(...pen.current);
    context.lineTo(...next);
    context.stroke();
    pen.current = next;
  }
  function stop() {
    if (!pen.current) return;
    pen.current = null;
    setSigned(true);
    onChange(ref.current.toDataURL('image/png'));
  }
  return (
    <div className="field">
      <span>Tanda tangan pelanggan (boleh dikosongkan)</span>
      <canvas
        ref={ref}
        className="signature"
        role="img"
        aria-label="Kotak tanda tangan, gambar dengan jari atau mouse"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pen.current = point(e);
          line(e);
        }}
        onPointerMove={line}
        onPointerUp={stop}
        onPointerCancel={stop}
      />
      <small>Dengan tanda tangan ini pelanggan setuju bahwa kondisi di atas sesuai saat perangkat diserahkan.</small>
      {signed && (
        <button
          type="button"
          className="link"
          onClick={() => {
            ref.current.getContext('2d').clearRect(0, 0, ref.current.width, ref.current.height);
            setSigned(false);
            onChange(undefined);
          }}
        >
          Ulangi tanda tangan
        </button>
      )}
    </div>
  );
}

export function ConditionFields({ value, onChange }) {
  const set = (patch) => onChange((old) => ({ ...old, ...patch }));
  return (
    <>
      <fieldset className="condition">
        <legend>Kondisi saat diterima</legend>
        <p>Centang bagian yang bermasalah.</p>
        <Field
          type="checkbox"
          label="Perangkat mati, belum bisa diperiksa"
          value={value.untested}
          onChange={(untested) => set({ untested, ...(untested && { faults: [] }) })}
        />
        {!value.untested &&
          Object.entries(deviceParts).map(([id, label]) => (
            <Field
              key={id}
              type="checkbox"
              label={label}
              value={value.faults.includes(id)}
              onChange={(on) => onChange((old) => ({ ...old, faults: on ? [...old.faults, id] : old.faults.filter((f) => f !== id) }))}
            />
          ))}
      </fieldset>
      <Field label="Catatan kondisi (boleh dikosongkan)" value={value.note} onChange={(note) => set({ note })} placeholder="Bodi lecet di sudut kiri" maxLength={300} />
      <SignaturePad onChange={(signature) => set({ signature })} />
    </>
  );
}

// Untuk servis yang dipesan online, saat perangkatnya sampai di toko.
export function ConditionForm({ apiCall, id, photos, onDone }) {
  const [value, setValue] = useState(emptyCondition);
  const [media, setMedia] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        if (await attempt(setError, () => apiCall(`/services/${id}/condition`, { method: 'POST', body: { ...value, media } }))) onDone();
        setBusy(false);
      }}
    >
      <div>
        <h2>Catat kondisi saat diterima</h2>
        <p>Catatan ini tidak bisa diubah setelah disimpan.</p>
      </div>
      <ConditionFields value={value} onChange={setValue} />
      {photos && <PhotoField media={media} setMedia={setMedia} setError={setError} />}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-primary" disabled={busy}>
        {busy ? 'Menyimpan…' : 'Simpan kondisi'}
      </button>
    </form>
  );
}
