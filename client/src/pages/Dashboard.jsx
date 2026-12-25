import { useCallback, useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowLeft, ArrowRight, BadgeCheck, Bell, Box, BriefcaseBusiness, Check, ChevronRight, CircleHelp, Clock3, Cpu, CreditCard, FileCheck2, Heart, PackageCheck, Plus, ShieldCheck, ShoppingBag, Smartphone, Star, Store, Truck, UserRound, Wrench, X } from 'lucide-react';
import { money, displayEmail, roles } from '../lib.js';
import { PageTitle, StatCard, PanelHeading, ServiceRow, OrderRow, Empty, isAdminRole } from '../ui.jsx';
import WhatsAppSettings from '../WhatsAppSettings.jsx';
import '../whatsapp-settings.css';

export function Dashboard({
  user,
  role,
  navItems,
  services,
  orders,
  onLogin,
  onNavigate,
  onModal,
  onRefresh,
  onUser,
  onRole,
  apiCall,
  notify,
  onAssistant,
}) {
  if (!user)
    return (
      <div className="inner-page dashboard-login">
        <PageTitle
          kicker="RUANG PRIBADI"
          title={
            <>
              Cerita servis Anda.
              <br />
              <em>Tersimpan rapi di sini.</em>
            </>
          }
          description="Masuk untuk melihat permintaan, pesanan, dan riwayat perangkat Anda."
        />
        <button className="button button-dark" onClick={onLogin}>
          Masuk ke MejaServis <ArrowRight size={15} />
        </button>
        <div className="role-application-card">
          <span className="role-icon">
            <UserRound size={19} />
          </span>
          <span>
            <b>Ingin bergabung sebagai teknisi atau seller?</b>
            <small>Mulai dari membuat akun customer, lalu ajukan peran untuk ditinjau admin.</small>
          </span>
          <button onClick={onLogin}>
            Pelajari <ArrowRight size={14} />
          </button>
        </div>
      </div>
    );
  return (
    <div className="inner-page dashboard-page">
      <div className="dashboard-greeting">
        <div>
          <span className="tiny-label">RUANG KERJA · {roles[role]?.toUpperCase()}</span>
          <h1>
            {role.startsWith('technician') ? (
              'Siap membantu hari ini?'
            ) : role === 'seller' ? (
              'Selamat datang di toko Anda.'
            ) : role === 'business' ? (
              'Semua perangkat, satu kendali.'
            ) : isAdminRole(role) ? (
              'Operasional MejaServis.'
            ) : (
              <>
                Halo, {user.name.split(' ')[0]}
                <span className="serif-accent">.</span>
              </>
            )}
          </h1>
          <p>
            {role.startsWith('technician')
              ? 'Kelola pekerjaan, komunikasi pelanggan, dan penawaran dengan transparan.'
              : role === 'seller'
                ? 'Toko lokal Anda, langsung terhubung dengan pembeli Padang.'
                : role === 'business'
                  ? 'Pantau perangkat dan permintaan servis untuk tim Anda.'
                  : isAdminRole(role)
                    ? 'Tinjau pendaftaran, permintaan, sengketa, dan kesehatan platform.'
                    : 'Senang melihat Anda kembali. Semuanya berjalan baik dari sini.'}
          </p>
        </div>
        <div className="dashboard-user-card">
          <span className="avatar avatar-large">{user.name.slice(0, 1)}</span>
          <span>
            <b>{user.name}</b>
            <small>{displayEmail(user.email)}</small>
            <span className="verified-user">
              <BadgeCheck size={13} /> Akun aktif
            </span>
          </span>
        </div>
      </div>
      <div className="dashboard-layout">
        <aside className="dashboard-sidebar">
          <div className="sidebar-label">RUANG ANDA</div>
          {navItems.map(([id, label]) => (
            <button
              key={id}
              className={
                id === 'services' && window.location.hash === '#service-tab' ? 'active' : ''
              }
              onClick={() =>
                id === 'overview' || id === 'admin'
                  ? onNavigate('admin')
                  : id === 'services'
                    ? onNavigate('services')
                    : id === 'orders'
                      ? onNavigate('orders')
                      : id === 'devices'
                        ? onNavigate('devices')
                        : id === 'warranty'
                          ? onNavigate('warranty')
                          : onNavigate(id)
              }
            >
              <SidebarIcon id={id} />
              {label}
              <ChevronRight size={14} />
            </button>
          ))}
          <div className="sidebar-separator" />
          <div className="sidebar-label">AKUN</div>
          <button onClick={() => onModal({ type: 'apply-role' })}>
            <Plus size={15} /> Ajukan peran <ChevronRight size={14} />
          </button>
          <button onClick={onRefresh}>
            <Clock3 size={15} /> Perbarui data
          </button>
          <div className="sidebar-support">
            <span>
              <CircleHelp size={17} />
            </span>
            <b>Butuh bantuan?</b>
            <small>Tim lokal kami siap membantu.</small>
            <button onClick={onAssistant}>Hubungi MejaServis</button>
          </div>
        </aside>
        <div className="dashboard-main">
          {role === 'customer' && (
            <CustomerOverview
              user={user}
              services={services}
              orders={orders}
              onNavigate={onNavigate}
              onDetail={(id) => onModal({ type: 'service-detail', id })}
            />
          )}
          {role.startsWith('technician') && (
            <TechnicianOverview
              services={services}
              user={user}
              apiCall={apiCall}
              onDetail={(id) => onModal({ type: 'service-detail', id })}
            />
          )}
          {role === 'seller' && (
            <SellerOverview orders={orders} user={user} onNavigate={onNavigate} onModal={onModal} />
          )}
          {role === 'business' && (
            <BusinessOverview
              services={services}
              onNavigate={onNavigate}
              onDetail={(id) => onModal({ type: 'service-detail', id })}
            />
          )}
          {isAdminRole(role) && (
            <AdminOverview services={services} orders={orders} onNavigate={onNavigate} />
          )}
          {(role === 'seller' || role.startsWith('technician')) && (
            <PayoutPanel apiCall={apiCall} notify={notify} />
          )}
          <WhatsAppSettings
            user={user}
            apiCall={apiCall}
            notify={notify}
            onSaved={onUser}
          />
          <div className="role-switcher">
            <span>PERAN AKTIF</span>
            {user.roles.map((r) => (
              <button className={r === role ? 'active' : ''} key={r} onClick={() => onRole(r)}>
                {roles[r] || r}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function PayoutPanel({ apiCall, notify }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const load = useCallback(
    () =>
      apiCall('/payouts/balance')
        .then(setData)
        .catch((e) => setError(e.message)),
    [apiCall]
  );
  useEffect(() => {
    load();
  }, [load]);
  async function requestPayout() {
    if (!data?.available || busy) return;
    setBusy(true);
    try {
      await apiCall('/payouts', { method: 'POST', body: { amount: data.available } });
      notify('Permintaan payout simulasi dicatat. Tidak ada dana nyata yang dipindahkan.');
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="dashboard-panel">
      <PanelHeading title="Saldo mitra" />
      <div className="payout-balance-row">
        <span>
          <small>TERSEDIA UNTUK SIMULASI</small>
          <b>{data ? money(data.available) : 'Memuat saldo…'}</b>
        </span>
        <button
          className="button button-dark"
          disabled={busy || !data?.available}
          onClick={requestPayout}
        >
          {busy ? 'Memproses…' : 'Ajukan payout simulasi'} <ArrowRight size={14} />
        </button>
      </div>
      <p className="payout-disclaimer">
        Payout demo mencatat permintaan seluruh saldo tersedia dan tidak memindahkan dana nyata.
      </p>
      {error && <p className="form-error">{error}</p>}
      {data?.payouts?.slice(0, 3).map((item) => (
        <div className="audit-row" key={item._id}>
          <span>
            <b>{money(item.amount)} · SIMULASI</b>
            <small>{item.label}</small>
          </span>
          <time>{new Date(item.createdAt).toLocaleDateString('id-ID')}</time>
        </div>
      ))}
    </section>
  );
}

export function SidebarIcon({ id }) {
  const icons = {
    overview: ArrowDownLeft,
    services: Wrench,
    products: Box,
    orders: ShoppingBag,
    devices: BriefcaseBusiness,
    warranty: ShieldCheck,
    admin: Cpu,
  };
  const Icon = icons[id] || ArrowRight;
  return <Icon size={15} />;
}

export function CustomerOverview({ user, services, orders, onNavigate, onDetail }) {
  const active = services.filter((s) => !['delivered', 'cancelled'].includes(s.status));
  const unpaid = orders.filter((o) => o.paymentStatus === 'pending');
  const totalSpend = orders
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((s, o) => s + o.total, 0);
  return (
    <>
      <div className="dashboard-welcome-card">
        <div>
          <span className="tiny-label">SEMUANYA TERURUS</span>
          <h2>
            Tenang, kami
            <br />
            <em>menjaganya.</em>
          </h2>
          <p>Setiap perangkat dan pesanan Anda, terpantau hingga selesai.</p>
          <button onClick={() => onNavigate('services')}>
            Buat servis baru <ArrowRight size={15} />
          </button>
        </div>
        <div className="welcome-illustration">
          <div className="welcome-device">
            <Smartphone size={69} />
            <span className="device-sparkle">✳</span>
          </div>
          <span className="device-orbit">✓</span>
        </div>
      </div>
      <div className="dashboard-stats-grid">
        <StatCard
          icon={Wrench}
          label="SERVIS AKTIF"
          value={active.length}
          foot="perbaikan dalam proses"
          color="sage"
        />
        <StatCard
          icon={PackageCheck}
          label="PESANAN"
          value={orders.length}
          foot="pesanan produk Anda"
          color="lavender"
        />
        <StatCard
          icon={CreditCard}
          label="MENUNGGU BAYAR"
          value={unpaid.length}
          foot="transaksi sandbox"
          color="peach"
        />
        <StatCard
          icon={Heart}
          label="SUDAH DIBELANJAKAN"
          value={money(totalSpend)}
          foot="untuk perangkat Anda"
          color="butter"
        />
      </div>
      <div className="dashboard-panel">
        <PanelHeading
          title="Yang sedang berlangsung"
          action="Lihat semua"
          onAction={() => onNavigate('services')}
        />
        {active.length ? (
          active
            .slice(0, 4)
            .map((s) => <ServiceRow key={s._id} service={s} onClick={() => onDetail(s._id)} />)
        ) : (
          <Empty
            icon={Wrench}
            title="Belum ada servis berjalan"
            text="Jika perangkat butuh bantuan, kami siap mulai kapan saja."
            action="Buat permintaan servis"
            onAction={() => onNavigate('services')}
          />
        )}
      </div>
      <div className="dashboard-panel">
        <PanelHeading
          title="Pesanan terbaru"
          action="Lihat semua"
          onAction={() => onNavigate('orders')}
        />
        {orders.length ? (
          orders
            .slice(0, 3)
            .map((o) => <OrderRow key={o._id} order={o} onClick={() => onNavigate('orders')} />)
        ) : (
          <div className="inline-empty">
            Belum ada pesanan.{' '}
            <button onClick={() => onNavigate('marketplace')}>
              Jelajahi pilihan MejaServis <ArrowRight size={13} />
            </button>
          </div>
        )}
      </div>
      <div className="application-invite">
        <span>
          <Store size={19} />
        </span>
        <div>
          <b>Ingin melayani lebih banyak orang?</b>
          <small>Ajukan peran sebagai seller, teknisi, atau akun bisnis untuk mulai.</small>
        </div>
        <button onClick={() => onNavigate('dashboard')}>
          Pelajari <ArrowRight size={14} />
        </button>
      </div>
    </>
  );
}

export function TechnicianOverview({ services, user, onDetail }) {
  const assigned = services.filter((s) => s.technicianId === user?.id || s.status === 'requested');
  const active = assigned.filter((s) => !['delivered', 'cancelled'].includes(s.status));
  const awaiting = assigned.filter((s) => s.status === 'awaiting_approval');
  return (
    <>
      <div className="dashboard-stats-grid">
        <StatCard
          icon={Wrench}
          label="TUGAS SAYA"
          value={active.length}
          foot="pekerjaan aktif"
          color="sage"
        />
        <StatCard
          icon={Clock3}
          label="MENUNGGU PERSETUJUAN"
          value={awaiting.length}
          foot="penawaran pelanggan"
          color="peach"
        />
        <StatCard
          icon={Star}
          label="REPUTASI"
          value="4.9"
          foot="rata-rata dari pelanggan"
          color="butter"
        />
        <StatCard
          icon={Check}
          label="SELESAI BULAN INI"
          value="12"
          foot="tugas tuntas"
          color="lavender"
        />
      </div>
      <div className="dashboard-panel">
        <PanelHeading title="Tugas yang perlu perhatian" action="Semua tugas" />
        <div className="task-tabs">
          <button className="active">
            Semua <span>{assigned.length}</span>
          </button>
          <button>
            Baru <span>{assigned.filter((s) => s.status === 'requested').length}</span>
          </button>
          <button>
            Berjalan{' '}
            <span>
              {
                assigned.filter((s) =>
                  ['confirmed', 'diagnosing', 'approved', 'in_progress', 'quality_check'].includes(
                    s.status
                  )
                ).length
              }
            </span>
          </button>
        </div>
        {assigned.length ? (
          assigned.map((s) => (
            <ServiceRow key={s._id} service={s} onClick={() => onDetail(s._id)} />
          ))
        ) : (
          <Empty
            icon={Wrench}
            title="Belum ada tugas"
            text="Tugas teknisi akan muncul di sini saat pelanggan membuat permintaan."
          />
        )}
      </div>
      <div className="technician-policy">
        <ShieldCheck size={18} />
        <span>
          <b>Persetujuan biaya selalu diutamakan</b>
          <small>
            Jangan mulai perbaikan berbayar sebelum customer menyetujui penawaran melalui platform.
          </small>
        </span>
      </div>
    </>
  );
}

export function SellerOverview({ orders, user, onNavigate, onModal }) {
  const mine = orders.filter((o) => o.items?.some((i) => i.sellerId === user?.id));
  const pending = mine.filter((o) => o.paymentStatus === 'paid');
  return (
    <>
      <div className="dashboard-stats-grid">
        <StatCard
          icon={ShoppingBag}
          label="TOTAL PESANAN"
          value={mine.length}
          foot="pesanan melalui toko"
          color="lavender"
        />
        <StatCard
          icon={Clock3}
          label="SIAP DIKIRIM"
          value={pending.length}
          foot="perlu pembaruan pengiriman"
          color="peach"
        />
        <StatCard
          icon={Box}
          label="PENGIRIMAN MANUAL"
          value={mine.filter((o) => o.shippingChoice === 'manual').length}
          foot="kurir & resi diperbarui seller"
          color="sage"
        />
        <StatCard
          icon={Truck}
          label="LOGISTIK OTOMATIS"
          value={mine.filter((o) => o.shippingChoice === 'automatic').length}
          foot="status dari adapter simulasi"
          color="butter"
        />
      </div>
      <div className="dashboard-panel">
        <PanelHeading
          title="Aktivitas toko"
          action="Kelola produk"
          onAction={() => onNavigate('products')}
        />
        <div className="seller-shortcuts">
          <button onClick={() => onNavigate('products')}>
            <Box size={17} /> Kelola katalog <ArrowRight size={14} />
          </button>
          <button onClick={() => onModal({ type: 'new-product' })}>
            <Plus size={17} /> Tambah produk <ArrowRight size={14} />
          </button>
          <button onClick={() => onNavigate('orders')}>
            <ShoppingBag size={17} /> Kelola pesanan <ArrowRight size={14} />
          </button>
        </div>
        {mine.length ? (
          mine
            .slice(0, 5)
            .map((o) => (
              <OrderRow
                key={o._id}
                order={o}
                onClick={() => onModal({ type: 'order-detail', order: o })}
              />
            ))
        ) : (
          <Empty
            icon={Store}
            title="Pesanan akan muncul di sini"
            text="Tambahkan produk dan bagikan toko Anda ke pelanggan Padang."
            action="Tambahkan produk"
            onAction={() => onModal({ type: 'new-product' })}
          />
        )}
      </div>
      <div className="application-invite seller-shipping-invite">
        <span>
          <Truck size={19} />
        </span>
        <div>
          <b>Hibrida, sesuai cara kerja Anda.</b>
          <small>Atur ongkir & resi manual, atau gunakan layanan simulasi otomatis.</small>
        </div>
        <button onClick={() => onNavigate('orders')}>
          Kelola pesanan <ArrowRight size={14} />
        </button>
      </div>
    </>
  );
}

export function BusinessOverview({ services, onNavigate, onDetail }) {
  const grouped = services.reduce((a, s) => ((a[s.status] = (a[s.status] || 0) + 1), a), {});
  return (
    <>
      <div className="dashboard-welcome-card business-welcome">
        <div>
          <span className="tiny-label">MEJASERVIS UNTUK BISNIS</span>
          <h2>
            Semua perangkat.
            <br />
            <em>Satu kendali.</em>
          </h2>
          <p>Kelola inventaris, servis massal, dan riwayat pekerjaan tim Anda.</p>
          <button onClick={() => onNavigate('devices')}>
            Kelola inventaris <ArrowRight size={15} />
          </button>
        </div>
        <div className="business-illustration">
          <BriefcaseBusiness size={65} />
          <span>✓</span>
        </div>
      </div>
      <div className="dashboard-stats-grid">
        <StatCard
          icon={BriefcaseBusiness}
          label="SERVIS TERDAFTAR"
          value={services.length}
          foot="tiket perangkat perusahaan"
          color="lavender"
        />
        <StatCard
          icon={Clock3}
          label="DALAM PROSES"
          value={
            services.filter((s) => !['completed', 'delivered', 'cancelled'].includes(s.status))
              .length
          }
          foot="sedang ditangani"
          color="sage"
        />
        <StatCard
          icon={Check}
          label="SUDAH SELESAI"
          value={services.filter((s) => ['completed', 'delivered'].includes(s.status)).length}
          foot="riwayat perbaikan"
          color="butter"
        />
        <StatCard
          icon={CreditCard}
          label="ESTIMASI BIAYA"
          value={money(services.reduce((s, r) => s + (r.currentQuote?.total || 0), 0))}
          foot="dari penawaran tersimpan"
          color="peach"
        />
      </div>
      <div className="dashboard-panel">
        <PanelHeading
          title="Servis perangkat tim"
          action="Lihat inventaris"
          onAction={() => onNavigate('devices')}
        />
        {services.length ? (
          services
            .slice(0, 5)
            .map((s) => <ServiceRow key={s._id} service={s} onClick={() => onDetail(s._id)} />)
        ) : (
          <Empty
            icon={Box}
            title="Tambahkan perangkat perusahaan"
            text="Catat perangkat tim dan buat permintaan servis untuk beberapa unit sekaligus."
            action="Kelola inventaris"
            onAction={() => onNavigate('devices')}
          />
        )}
      </div>
    </>
  );
}

export function AdminOverview({ services, orders, onNavigate }) {
  return (
    <>
      <div className="dashboard-stats-grid">
        <StatCard
          icon={UserRound}
          label="PENGGUNA"
          value="—"
          foot="lihat ringkasan admin"
          color="lavender"
        />
        <StatCard
          icon={Wrench}
          label="TIKET SERVIS"
          value={services.length}
          foot="dapat dimoderasi"
          color="sage"
        />
        <StatCard
          icon={ShoppingBag}
          label="PESANAN"
          value={orders.length}
          foot="status transaksi terpantau"
          color="peach"
        />
        <StatCard
          icon={ShieldCheck}
          label="AUDIT & SENGKETA"
          value="Buka panel"
          foot="riwayat tindakan terlacak"
          color="butter"
        />
      </div>
      <div className="dashboard-panel">
        <PanelHeading
          title="Ikhtisar aktivitas terbaru"
          action="Buka operasional admin"
          onAction={() => onNavigate('admin')}
        />
        <div className="admin-shortcuts">
          <button onClick={() => onNavigate('admin')}>
            <UserRound size={18} />
            <span>
              <b>Persetujuan peran</b>
              <small>Verifikasi permohonan seller & teknisi</small>
            </span>
            <ArrowRight size={15} />
          </button>
          <button onClick={() => onNavigate('admin')}>
            <ShieldCheck size={18} />
            <span>
              <b>Sengketa & garansi</b>
              <small>Ikuti eskalasi dengan histori jelas</small>
            </span>
            <ArrowRight size={15} />
          </button>
          <button onClick={() => onNavigate('admin')}>
            <FileCheck2 size={18} />
            <span>
              <b>Audit & konfigurasi</b>
              <small>Kelola kebijakan demo platform</small>
            </span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>
    </>
  );
}

export function NotificationPage({ notifications, onBack }) {
  return (
    <div className="inner-page notification-page">
      <PageTitle
        kicker="PEMBARUAN AKUN"
        title={
          <>
            Perkembangan terbaru.
            <br />
            <em>Semua tercatat rapi.</em>
          </>
        }
        description="Notifikasi servis dan pesanan terkait akun Anda."
        action={
          <button className="text-link" onClick={onBack}>
            <ArrowLeft size={15} /> Kembali
          </button>
        }
      />
      <div className="notification-list">
        {notifications.length ? (
          notifications.map((n) => (
            <div key={n._id} className="notification-item">
              <span>
                <Bell size={17} />
              </span>
              <div>
                <b>{n.type?.replaceAll('.', ' ')}</b>
                <p>{n.text}</p>
                <small>{new Date(n.createdAt).toLocaleString('id-ID')}</small>
              </div>
              {!n.read && <span className="notification-unread" />}
            </div>
          ))
        ) : (
          <Empty
            icon={Bell}
            title="Belum ada kabar baru"
            text="Pembaruan servis dan pesanan Anda akan muncul di sini."
          />
        )}
      </div>
    </div>
  );
}

export function ApplyModal({ role, onClose, apiCall, notify }) {
  return (
    <div className="apply-role-card">
      <span className="role-icon">
        <Store size={20} />
      </span>
      <span>
        <b>Ajukan peran seller</b>
        <small>Admin akan memeriksa pengajuan sebelum fitur seller aktif.</small>
      </span>
      <button
        onClick={async () => {
          if (!apiCall) return onClose();
          try {
            await apiCall('/role-applications', {
              method: 'POST',
              body: { role, details: 'Pengajuan peran dari marketplace MejaServis.' },
            });
            notify?.('Pengajuan peran dikirim untuk ditinjau.');
            onClose();
          } catch (e) {
            notify?.(e.message);
          }
        }}
      >
        Ajukan <ArrowRight size={14} />
      </button>
      <button className="modal-x" onClick={onClose}>
        <X size={17} />
      </button>
    </div>
  );
}

export function PrefillModal({ device, onClose }) {
  return (
    <div className="prefill-note">
      <span className="role-icon">
        <Check size={18} />
      </span>
      <span>
        <b>
          Siap untuk {device?.brand} {device?.model}
        </b>
        <small>Detail perangkat telah dipilih. Lengkapi form servis untuk membuat tiketnya.</small>
      </span>
      <button className="modal-x" onClick={onClose}>
        <X size={17} />
      </button>
    </div>
  );
}
