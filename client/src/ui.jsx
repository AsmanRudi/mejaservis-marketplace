import { Component, createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BatteryCharging,
  Box,
  ChevronRight,
  Laptop,
  Package,
  Plug,
  Smartphone,
  X,
} from 'lucide-react';
import { API, initials, money, date, methods, statuses, paymentLabels, reviewLabels, shortId } from './lib.js';

export const StoreContext = createContext({});

// preview: logo yang belum disimpan, atau null bila logonya akan dihapus.
export function BrandLockup({ preview }) {
  const store = useContext(StoreContext);
  const saved = store.logoVersion && `${API}/store/logo?v=${store.logoVersion}`;
  const logo = preview === undefined ? saved : preview;
  const letters = initials(store.storeName || '');
  return (
    <span className="brand">
      {logo ? (
        <img className="store-logo" src={logo} alt="" />
      ) : letters ? (
        <span className="brand-initials" aria-hidden="true">{letters}</span>
      ) : (
        <img src="/mejaservis-mark.svg" alt="" />
      )}
      <span>{store.storeName || 'MejaServis'}</span>
    </span>
  );
}

export function Modal({ children, onClose, label = 'Dialog', wide }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? 'modal modal-wide' : 'modal'}
      aria-label={label}
      onCancel={(e) => {
        // Pemilih berkas juga mengirim "cancel"; hanya Esc pada dialog yang menutupnya.
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal-body">
        <button className="modal-close" type="button" aria-label="Tutup" onClick={onClose}>
          <X size={22} />
        </button>
        {children}
      </div>
    </dialog>
  );
}

let openAsk = null;
// Pengganti prompt() dan confirm(): mengembalikan isian, atau null bila dibatalkan.
export const ask = (options) => new Promise((resolve) => openAsk({ ...options, resolve }));
export function AskHost() {
  const [request, setRequest] = useState(null);
  const [values, setValues] = useState({});
  openAsk = (next) => {
    setValues(Object.fromEntries((next.fields || []).map((f) => [f.name, f.value ?? ''])));
    setRequest(next);
  };
  if (!request) return null;
  const finish = (result) => {
    request.resolve(result);
    setRequest(null);
  };
  return (
    <Modal onClose={() => finish(null)} label={request.title}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          finish(values);
        }}
      >
        <div>
          <h2>{request.title}</h2>
          {request.text && <p>{request.text}</p>}
        </div>
        {(request.fields || []).map(({ name, value: _value, ...field }) => (
          <Field
            key={name}
            {...field}
            value={values[name]}
            onChange={(value) => setValues((old) => ({ ...old, [name]: value }))}
          />
        ))}
        <div className="actions">
          <button className={`btn ${request.danger ? 'btn-danger' : 'btn-primary'}`}>
            {request.confirm || 'Simpan'}
          </button>
          <button type="button" className="btn" onClick={() => finish(null)}>
            Batal
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function Toast({ message }) {
  const ref = useRef(null);
  // Popover berada di lapisan teratas, jadi pesan tetap terlihat di atas dialog.
  useEffect(() => {
    ref.current.hidePopover?.();
    if (message) ref.current.showPopover?.();
  }, [message]);
  return (
    <div ref={ref} popover="manual" className="toast" role="status">
      {message}
    </div>
  );
}

export class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="page">
        <Empty
          title="Halaman ini gagal ditampilkan"
          text="Data Anda tetap aman. Muat ulang untuk mencoba lagi."
          action="Muat ulang"
          onAction={() => window.location.reload()}
        />
      </div>
    );
  }
}

export function Field({ label, hint, value, onChange, type = 'text', options, ...rest }) {
  if (type === 'checkbox')
    return (
      <label className="check">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          {...rest}
        />
        <span>{label}</span>
      </label>
    );
  const Control = type === 'textarea' ? 'textarea' : options ? 'select' : 'input';
  return (
    <label className="field">
      <span>{label}</span>
      <Control
        {...(Control === 'input' ? { type } : Control === 'textarea' ? { rows: 4 } : {})}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      >
        {options
          ? Object.entries(options).map(([id, text]) => (
              <option key={id} value={id}>
                {text}
              </option>
            ))
          : undefined}
      </Control>
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function PageTitle({ title, description, action }) {
  return (
    <header className="page-title">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </header>
  );
}

export function LoginGate({ title, description, onLogin }) {
  return (
    <div className="page">
      <PageTitle title={title} description={description} />
      <button className="btn btn-primary" onClick={onLogin}>
        Masuk ke akun <ArrowRight size={18} />
      </button>
    </div>
  );
}

const tones = {
  ok: ['approved', 'completed', 'delivered', 'paid', 'resolved', 'read', 'active'],
  bad: ['cancelled', 'rejected', 'disputed', 'exception', 'failed', 'suspended', 'invalid_phone'],
  wait: ['requested', 'pending', 'awaiting_approval', 'awaiting_payment', 'awaiting_seller', 'open'],
  none: ['refunded', 'inactive', 'not_configured', 'not_opted_in', 'simulated', 'label_created'],
};
export function Pill({ status, children }) {
  const tone = Object.keys(tones).find((key) => tones[key].includes(status)) || 'work';
  return (
    <span className={`pill pill-${tone}`}>
      {children || statuses[status] || reviewLabels[status] || status}
    </span>
  );
}

export function Stats({ items }) {
  return (
    <dl className="stats">
      {items.map(([label, value, foot]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value ?? '–'}</dd>
          {foot && <small>{foot}</small>}
        </div>
      ))}
    </dl>
  );
}

export function Panel({ title, text, action, onAction, children }) {
  return (
    <section className="panel">
      {title && (
        <div className="panel-head">
          <div>
            <h2>{title}</h2>
            {text && <p>{text}</p>}
          </div>
          {action && (
            <button className="link" onClick={onAction}>
              {action} <ArrowRight size={17} />
            </button>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

export function Row({ icon: Icon, title, text, note, children, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className="row" onClick={onClick}>
      {Icon && (
        <span className="row-icon">
          <Icon size={21} />
        </span>
      )}
      <span className="row-main">
        <b>{title}</b>
        {text && <span>{text}</span>}
        {note && <span>{note}</span>}
      </span>
      {children && <span className="row-side">{children}</span>}
      {onClick && <ChevronRight size={20} className="row-go" />}
    </Tag>
  );
}

export const deviceName = (row) => [row.device?.brand, row.device?.model].filter(Boolean).join(' ');

export function ServiceRow({ service: s, showCustomer, onClick }) {
  return (
    <Row
      icon={s.device?.type === 'Laptop' ? Laptop : Smartphone}
      title={deviceName(s)}
      text={`${s.category}, ${methods[s.method]?.toLowerCase()}`}
      note={[showCustomer && s.customer?.name, showCustomer && `tiket ${shortId(s._id)}`, date(s.updatedAt || s.createdAt)].filter(Boolean).join(', ')}
      onClick={onClick}
    >
      <Pill status={s.status} />
    </Row>
  );
}

export function OrderRow({ order: o, onClick }) {
  return (
    <Row
      icon={Package}
      title={`Pesanan ${shortId(o._id)}`}
      text={o.items?.map((item) => item.name).join(', ')}
      note={money(o.total)}
      onClick={onClick}
    >
      <Pill status={o.paymentStatus}>{paymentLabels[o.paymentStatus]}</Pill>
    </Row>
  );
}

export function ProductPhoto({ product: p, size = 56 }) {
  if (p.photoVersion)
    return (
      <span className="product-photo">
        <img src={`${API}/products/${p._id}/photo?v=${p.photoVersion}`} alt="" loading="lazy" />
      </span>
    );
  const text = `${p.category} ${p.name}`;
  const Icon = /baterai/i.test(text)
    ? BatteryCharging
    : /laptop/i.test(text)
      ? Laptop
      : /adaptor|charger|kabel/i.test(text)
        ? Plug
        : /phone|galaxy|hp\b|glass/i.test(text)
          ? Smartphone
          : Package;
  return (
    <span className="product-photo">
      <Icon size={size} strokeWidth={1.25} aria-hidden="true" />
    </span>
  );
}

export function Empty({ icon: Icon = Box, title, text, action, onAction }) {
  return (
    <div className="empty">
      <Icon size={30} strokeWidth={1.5} />
      <b>{title}</b>
      <p>{text}</p>
      {action && (
        <button className="btn" onClick={onAction}>
          {action}
        </button>
      )}
    </div>
  );
}
export const Loading = ({ text = 'Memuat data' }) => (
  <div className="skeleton" role="status" aria-label={text}>
    <span />
    <span />
    <span />
  </div>
);

export const isAdminRole = (role) => role === 'admin' || role === 'super_admin';

export function useLoad(apiCall, path) {
  const [state, setState] = useState({});
  const latest = useRef(0);
  const reload = useCallback(async () => {
    // Jawaban lama yang datang terlambat tidak menimpa pilihan terbaru.
    const call = ++latest.current;
    try {
      const data = await apiCall(path);
      if (call === latest.current) setState({ data });
    } catch (error) {
      if (call === latest.current) setState((old) => ({ ...old, error: error.message }));
    }
  }, [apiCall, path]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { ...state, reload };
}

export function List({ source, empty, children }) {
  if (source.error)
    return (
      <div className="error" role="alert">
        {source.error}{' '}
        <button className="link" onClick={source.reload}>
          Coba lagi
        </button>
      </div>
    );
  if (!source.data) return <Loading />;
  return source.data.length ? source.data.map(children) : <Empty {...empty} />;
}
