import { useEffect } from 'react';
import { ArrowRight, ArrowUpRight, Box, ChevronRight, PackageCheck, Smartphone } from 'lucide-react';
import { money, methods, statuses, paymentLabels } from './lib.js';

export function BrandLockup() {
  return (
    <span className="brand-lockup">
      <img className="brand-mark" src="/mejaservis-mark.svg" alt="" aria-hidden="true" />
      <span className="brand-name">
        Meja<span>Servis</span>
      </span>
    </span>
  );
}

export function Modal({ children, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-panel" role="dialog" aria-modal="true">
        {children}
      </div>
    </div>
  );
}

export function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder = '',
  required = false,
  minLength,
  maxLength,
  children,
  ...rest
}) {
  return (
    <label className="field-label">
      {label}
      {children || (
        <input
          type={type}
          value={value ?? ''}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder}
          required={required}
          minLength={minLength}
          maxLength={maxLength}
          {...rest}
        />
      )}
    </label>
  );
}

export function PageTitle({ kicker, title, description, action }) {
  return (
    <div className="page-title-row">
      <div>
        <span className="tiny-label">{kicker}</span>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, foot, color }) {
  return (
    <div className="stat-card">
      <span className={`stat-icon ${color}`}>
        <Icon size={18} />
      </span>
      <span className="stat-label">{label}</span>
      <b>{value}</b>
      <small>{foot}</small>
      <span className="stat-trend">
        <ArrowUpRight size={13} />
      </span>
    </div>
  );
}

export function PanelHeading({ title, action, onAction }) {
  return (
    <div className="panel-heading">
      <h3>{title}</h3>
      {action && (
        <button onClick={onAction}>
          {action}
          <ArrowRight size={14} />
        </button>
      )}
    </div>
  );
}

export function ServiceRow({ service: s, onClick }) {
  return (
    <button className="service-list-row" onClick={onClick}>
      <span className="service-list-art">
        <Smartphone size={21} />
      </span>
      <span className="service-list-main">
        <b>
          {s.device?.brand} {s.device?.model}
        </b>
        <small>
          {s.category} <i>·</i> {methods[s.method]}
        </small>
      </span>
      <span className={`status-pill status-${s.status}`}>{statuses[s.status] || s.status}</span>
      <span className="service-date">
        {new Date(s.updatedAt || s.createdAt).toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'short',
        })}
      </span>
      <ChevronRight size={15} />
    </button>
  );
}

export function OrderRow({ order: o, onClick }) {
  return (
    <button className="order-list-row" onClick={onClick}>
      <span className="order-list-art">
        <PackageCheck size={19} />
      </span>
      <span className="order-list-main">
        <b>Pesanan #{String(o._id).slice(-6).toUpperCase()}</b>
        <small>
          {o.items?.length} produk <i>·</i> {o.shipping?.carrier || 'Pengiriman belum dipilih'}
        </small>
      </span>
      <span
        className={`status-pill ${o.paymentStatus === 'paid' ? 'status-delivered' : 'status-awaiting_approval'}`}
      >
        {paymentLabels[o.paymentStatus]}
      </span>
      <b className="order-total-small">{money(o.total)}</b>
      <ChevronRight size={15} />
    </button>
  );
}

export function Empty({ icon: Icon = Box, title, text, action, onAction }) {
  return (
    <div className="empty-state">
      <span>
        <Icon size={24} />
      </span>
      <b>{title}</b>
      <small>{text}</small>
      {action && (
        <button onClick={onAction}>
          {action} <ArrowRight size={13} />
        </button>
      )}
    </div>
  );
}

export function isAdminRole(role) {
  return role === 'admin' || role === 'super_admin';
}
