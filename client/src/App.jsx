import { useCallback, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bell,
  Bike,
  Box,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  Cpu,
  CreditCard,
  FileCheck2,
  Headphones,
  Heart,
  Menu,
  MessageCircle,
  LogOut,
  PackageCheck,
  Plus,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Star,
  Store,
  Truck,
  UserRound,
  Wrench,
  X,
} from 'lucide-react';
import AssistantChat from './AssistantChat.jsx';
import './assistant-chat.css';
import WhatsAppSettings from './WhatsAppSettings.jsx';
import './whatsapp-settings.css';

const API = (
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:4000/api' : '/api')
).replace(/\/+$/, '');
const money = (value) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value || 0);
const displayEmail = (email) => (email?.endsWith('@techcare.test') ? 'Akun demo' : email);
const roles = {
  customer: 'Customer',
  technician_internal: 'Teknisi internal',
  technician_partner: 'Teknisi mitra',
  seller: 'Seller',
  business: 'Bisnis',
  admin: 'Admin',
  super_admin: 'Super Admin',
};
const methods = {
  walk_in: 'Datang ke toko',
  technician_visit: 'Teknisi ke lokasi',
  pickup_delivery: 'Jemput & antar',
};
const statuses = {
  requested: 'Permintaan baru',
  confirmed: 'Terkonfirmasi',
  diagnosing: 'Diagnosis',
  awaiting_approval: 'Menunggu persetujuan',
  approved: 'Disetujui',
  in_progress: 'Sedang diperbaiki',
  quality_check: 'Pemeriksaan kualitas',
  completed: 'Selesai diperbaiki',
  delivered: 'Sudah diserahkan',
  cancelled: 'Dibatalkan',
  disputed: 'Dalam sengketa',
  pending: 'Menunggu pembayaran',
  paid: 'Dibayar',
  processing: 'Diproses',
  awaiting_payment: 'Menunggu pembayaran',
  refunded: 'Dana dikembalikan',
  shipped: 'Dikirim',
  label_created: 'Label dibuat',
  awaiting_seller: 'Menunggu seller',
  picked_up: 'Dijemput kurir',
  in_transit: 'Dalam perjalanan',
  exception: 'Ada kendala',
  delivered_order: 'Tiba',
};
const paymentLabels = {
  pending: 'Menunggu pembayaran',
  paid: 'Lunas (simulasi)',
  refunded: 'Dana dikembalikan',
};
const whatsappStatuses = {
  pending: 'Menunggu dikirim',
  not_configured: 'API belum dikonfigurasi',
  not_opted_in: 'Belum memberi persetujuan',
  invalid_phone: 'Nomor tidak valid',
  accepted: 'Diterima Meta',
  sent: 'Terkirim',
  delivered: 'Terkirim ke penerima',
  read: 'Dibaca',
  failed: 'Gagal',
};
const demoAccounts = import.meta.env.DEV
  ? [
      { role: 'customer', email: 'customer@techcare.test' },
      { role: 'technician_partner', email: 'technician@techcare.test' },
      { role: 'technician_internal', email: 'internal@techcare.test' },
      { role: 'seller', email: 'seller@techcare.test' },
      { role: 'business', email: 'business@techcare.test' },
      { role: 'admin', email: 'admin@techcare.test' },
      { role: 'super_admin', email: 'superadmin@techcare.test' },
    ]
  : [];

const pages = [
  'home',
  'services',
  'marketplace',
  'cart',
  'dashboard',
  'orders',
  'products',
  'notifications',
  'devices',
  'admin',
  'warranty',
];
function pageFromHash() {
  const page = window.location.hash.slice(1);
  return pages.includes(page) ? page : 'home';
}
function readSession() {
  try {
    return JSON.parse(localStorage.getItem('techcare-session') || 'null');
  } catch {
    return null;
  }
}
function BrandLockup() {
  return (
    <span className="brand-lockup">
      <img className="brand-mark" src="/mejaservis-mark.svg" alt="" aria-hidden="true" />
      <span className="brand-name">
        Meja<span>Servis</span>
      </span>
    </span>
  );
}

function App() {
  const [session, setSession] = useState(readSession);
  const [activePage, setActivePage] = useState(pageFromHash);
  const [products, setProducts] = useState([]);
  const [services, setServices] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState([]);
  const [categories, setCategories] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [toast, setToast] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState('Semua');
  const [filter, setFilter] = useState('Semua');
  const [modal, setModal] = useState(null);
  const [loading, setLoading] = useState(true);
  const [apiUp, setApiUp] = useState(true);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [servicePrefill, setServicePrefill] = useState('');
  const user = session?.user;
  const role = user?.activeRole || user?.roles?.find((r) => r !== 'customer') || 'customer';
  const isStaff = ['admin', 'super_admin'].includes(role);
  const cartCount = cart.reduce((sum, row) => sum + row.quantity, 0);
  const apiCall = useCallback(
    async (path, options = {}) => {
      const headers = {
        ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      };
      const response = await fetch(`${API}${path}`, {
        ...options,
        cache: options.cache || 'no-store',
        headers,
        body: options.body ? JSON.stringify(options.body) : undefined,
      });
      const data = response.status === 204 ? null : await response.json().catch(() => ({}));
      if (response.status === 401 && session?.token) updateSession(null);
      if (!response.ok) throw new Error(data?.error || `Permintaan gagal (${response.status}).`);
      return data;
    },
    [session?.token]
  );
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [p, c, t] = await Promise.all(
        ['/products', '/services/categories', '/services/technicians'].map((path) => apiCall(path))
      );
      setProducts(p);
      setCategories(c);
      setTechnicians(t);
      setApiUp(true);
      if (session?.token) {
        const [s, o, cr, n] = await Promise.all([
          apiCall('/services').catch(() => []),
          apiCall('/orders').catch(() => []),
          apiCall('/cart').catch(() => []),
          apiCall('/notifications').catch(() => []),
        ]);
        setServices(Array.isArray(s) ? s : []);
        setOrders(Array.isArray(o) ? o : []);
        setNotifications(Array.isArray(n) ? n : []);
        setCart(
          cr
            .map((row) => ({ ...row, product: p.find((item) => item._id === row.productId) }))
            .filter((row) => row.product)
        );
      }
    } catch {
      setApiUp(false);
    } finally {
      setLoading(false);
    }
  }, [apiCall, session?.token]);
  useEffect(() => {
    refresh();
  }, [refresh]);
  useEffect(() => {
    const realtimeUrl =
      import.meta.env.VITE_REALTIME_URL ||
      (import.meta.env.DEV ? API.replace(/\/api$/, '') : '');
    if (!session?.token || !realtimeUrl) return;
    const socket = io(realtimeUrl, { auth: { token: session.token } });
    socket.on('notification', (message) => {
      setNotifications((old) => [message, ...old]);
      notify('Info baru di MejaServis.');
    });
    return () => socket.disconnect();
  }, [session?.token]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 2800);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const onBack = () => {
      setModal(null);
      setActivePage(pageFromHash());
    };
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, []);
  useEffect(() => {
    if (activePage !== 'notifications' || !notifications.some((n) => !n.read)) return;
    apiCall('/notifications/read', { method: 'POST' }).catch(() => {});
    return () => setNotifications((old) => old.map((n) => ({ ...n, read: true })));
  }, [activePage, apiCall, notifications.length]);
  const go = (page) => {
    if (page !== activePage) window.history.pushState(null, '', `#${page}`);
    setActivePage(page);
    window.scrollTo(0, 0);
  };
  function notify(message) {
    setToast(message);
  }
  function updateSession(value) {
    setSession(value);
    if (value) localStorage.setItem('techcare-session', JSON.stringify(value));
    else localStorage.removeItem('techcare-session');
  }
  async function addToCart(product, quantity = 1) {
    if (!user) return setModal({ type: 'auth', mode: 'login' });
    try {
      await apiCall('/cart', { method: 'POST', body: { productId: product._id, quantity } });
      await refresh();
      notify(`${product.name} masuk ke keranjang.`);
    } catch (e) {
      notify(e.message);
    }
  }
  async function removeCart(item) {
    try {
      await apiCall(`/cart/${item._id}`, { method: 'DELETE' });
      await refresh();
    } catch (e) {
      notify(e.message);
    }
  }
  async function authenticate(payload, mode = 'login') {
    if (mode === 'reset') return apiCall('/auth/password-reset', { method: 'POST', body: payload });
    if (mode === 'reset-confirm')
      return apiCall('/auth/password-reset/confirm', { method: 'POST', body: payload });
    const result = await apiCall(mode === 'register' ? '/auth/register' : '/auth/login', {
      method: 'POST',
      body: payload,
    });
    const next =
      mode === 'register'
        ? await apiCall('/auth/login', {
            method: 'POST',
            body: { email: payload.email, password: payload.password },
          })
        : result;
    updateSession(next);
    setModal(null);
    notify(
      mode === 'register'
        ? 'Akun berhasil dibuat.'
        : `Selamat datang, ${next.user.name.split(' ')[0]}.`
    );
  }
  async function loginDemo(email) {
    if (!import.meta.env.DEV) return;
    try {
      const result = await apiCall('/auth/demo-login', { method: 'POST', body: { email } });
      updateSession(result);
      setModal(null);
      notify(`Selamat datang, ${result.user.name.split(' ')[0]}.`);
    } catch (e) {
      notify(e.message);
    }
  }
  async function logout() {
    try {
      if (session?.token) await apiCall('/auth/logout', { method: 'POST' });
    } catch {}
    updateSession(null);
    setServices([]);
    setOrders([]);
    setCart([]);
    setNotifications([]);
    go('home');
  }
  const shownProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          (category === 'Semua' || p.category === category) &&
          (!searchTerm ||
            `${p.name} ${p.description} ${p.category}`
              .toLowerCase()
              .includes(searchTerm.toLowerCase()))
      ),
    [products, category, searchTerm]
  );
  const navItems =
    role === 'seller'
      ? [
          ['overview', 'Ringkasan'],
          ['products', 'Produk saya'],
          ['orders', 'Pesanan'],
        ]
      : role.includes('technician')
        ? [
            ['services', 'Tugas servis'],
            ['orders', 'Pendapatan'],
          ]
        : role === 'business'
          ? [
              ['services', 'Servis perusahaan'],
              ['devices', 'Inventaris'],
            ]
          : isStaff
            ? [
                ['overview', 'Ringkasan'],
                ['services', 'Servis'],
                ['orders', 'Pesanan'],
                ['admin', 'Operasional'],
              ]
            : [
                ['services', 'Servis saya'],
                ['orders', 'Pesanan saya'],
                ['warranty', 'Garansi & klaim'],
              ];
  return (
    <div className="app-shell">
      <div className="announcement">
        <span>MEJASERVIS PADANG</span>
        <i /> Perangkat sehat, hati tenang{' '}
        <span className="announcement-right">
          Layanan tersedia di Padang, Sumatera Barat <ArrowUpRight size={12} />
        </span>
      </div>
      <header className="site-header">
        <a
          className="wordmark"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            go('home');
          }}
        >
          <BrandLockup />
        </a>
        <nav className="main-nav">
          <button className={activePage === 'home' ? 'selected' : ''} onClick={() => go('home')}>
            Beranda
          </button>
          <button
            className={activePage === 'services' ? 'selected' : ''}
            onClick={() => go('services')}
          >
            Servis perangkat
          </button>
          <button
            className={activePage === 'marketplace' ? 'selected' : ''}
            onClick={() => go('marketplace')}
          >
            Marketplace
          </button>
          {user && (
            <button
              className={activePage === 'dashboard' ? 'selected' : ''}
              onClick={() => go('dashboard')}
            >
              Ruang saya
            </button>
          )}
        </nav>
        <div className="header-actions">
          <button
            className="icon-button mobile-menu"
            aria-label="Buka menu"
            onClick={() => setModal({ type: 'menu' })}
          >
            <Menu size={19} />
          </button>
          <button
            className="icon-button notification-button"
            aria-label="Notifikasi"
            onClick={() => go(user ? 'notifications' : 'dashboard')}
          >
            <Bell size={18} />
            {notifications.filter((n) => !n.read).length > 0 && (
              <span className="notification-dot" />
            )}
          </button>
          <button
            className="icon-button cart-button"
            aria-label="Keranjang"
            onClick={() => go('cart')}
          >
            <ShoppingCart size={19} />
            {cartCount > 0 && <span className="cart-count">{cartCount}</span>}
          </button>
          {user ? (
            <>
              <button className="profile-chip" onClick={() => go('dashboard')}>
                <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
                <span className="profile-copy">
                  <b>{user.name.split(' ')[0]}</b>
                  <small>{roles[role]}</small>
                </span>
                <ChevronDown size={13} />
              </button>
              <button
                className="button button-logout"
                aria-label="Keluar dari akun"
                title="Keluar dari akun"
                onClick={logout}
              >
                <LogOut size={15} />
                <span>Keluar</span>
              </button>
            </>
          ) : (
            <button
              className="button button-dark button-small"
              onClick={() => setModal({ type: 'auth', mode: 'login' })}
            >
              Masuk <ArrowRight size={14} />
            </button>
          )}
        </div>
      </header>
      {!apiUp && (
        <div className="connection-note">
          <CircleHelp size={16} />{' '}
          {import.meta.env.DEV
            ? 'API belum terhubung. Jalankan server MongoDB dan `npm run dev` untuk memakai alur interaktif.'
            : 'Layanan sedang tidak dapat dihubungi. Periksa koneksi Anda atau coba beberapa saat lagi.'}
        </div>
      )}
      <main>
        {activePage === 'home' && (
          <Home
            products={products}
            onStart={() => go('services')}
            onShop={() => go('marketplace')}
            onProduct={(p) => setModal({ type: 'product', product: p })}
            apiUp={apiUp}
            onDemo={(email) => setModal({ type: 'auth', mode: 'login', email })}
          />
        )}
        {activePage === 'services' && (
          <ServicesPage
            user={user}
            initialComplaint={servicePrefill}
            onClearPrefill={() => setServicePrefill('')}
            products={categories}
            technicians={technicians}
            requests={services}
            onLogin={() => setModal({ type: 'auth', mode: 'login' })}
            onCreate={async (body) => {
              const x = await apiCall('/services', { method: 'POST', body });
              await refresh();
              notify(`${x.requests?.length || 1} tiket servis dibuat.`);
              go('dashboard');
            }}
            onOpen={(id) => setModal({ type: 'service-detail', id })}
          />
        )}
        {activePage === 'marketplace' && (
          <Marketplace
            products={shownProducts}
            categories={products.map((p) => p.category)}
            selectedCategory={category}
            onCategory={setCategory}
            search={searchTerm}
            onSearch={setSearchTerm}
            onProduct={(p) => setModal({ type: 'product', product: p })}
            onAdd={addToCart}
          />
        )}
        {activePage === 'cart' && (
          <CartPage
            cart={cart}
            onRemove={removeCart}
            onCheckout={() =>
              user ? setModal({ type: 'checkout' }) : setModal({ type: 'auth', mode: 'login' })
            }
            onShop={() => go('marketplace')}
          />
        )}
        {activePage === 'dashboard' && (
          <Dashboard
            user={user}
            role={role}
            navItems={navItems}
            services={services}
            orders={orders}
            apiCall={apiCall}
            notify={notify}
            onAssistant={() => setAssistantOpen(true)}
            onLogin={() => setModal({ type: 'auth', mode: 'login' })}
            onNavigate={(page) => go(page)}
            onModal={setModal}
            onRefresh={refresh}
            onUser={(updatedUser) => updateSession({ ...session, user: updatedUser })}
            onRole={async (activeRole) => {
              try {
                const r = await apiCall('/auth/profile', { method: 'PATCH', body: { activeRole } });
                updateSession({ ...session, user: r.user });
              } catch (e) {
                notify(e.message);
              }
            }}
          />
        )}
        {activePage === 'orders' && (
          <OrdersPage
            user={user}
            orders={orders}
            apiCall={apiCall}
            refresh={refresh}
            onLogin={() => setModal({ type: 'auth', mode: 'login' })}
            onDetail={(o) => setModal({ type: 'order-detail', order: o })}
          />
        )}
        {activePage === 'products' && (
          <SellerProducts
            user={user}
            apiCall={apiCall}
            products={products.filter((p) => p.sellerId === user?.id)}
            refresh={refresh}
            notify={notify}
            onLogin={() => setModal({ type: 'auth', mode: 'login' })}
          />
        )}
        {activePage === 'notifications' && (
          <NotificationPage notifications={notifications} onBack={() => go('dashboard')} />
        )}
        {activePage === 'devices' && (
          <DevicePage
            user={user}
            apiCall={apiCall}
            notify={notify}
            onLogin={() => setModal({ type: 'auth', mode: 'login' })}
            onNewService={(d) => {
              go('services');
            }}
          />
        )}
        {activePage === 'admin' && <AdminPage user={user} apiCall={apiCall} notify={notify} />}
        {activePage === 'warranty' && (
          <WarrantyPage
            user={user}
            apiCall={apiCall}
            onLogin={() => setModal({ type: 'auth', mode: 'login' })}
          />
        )}
      </main>
      <Footer
        onShop={() => go('marketplace')}
        onService={() => go('services')}
        onAssistant={() => setAssistantOpen(true)}
      />
      <AssistantChat
        open={assistantOpen}
        onOpen={() => setAssistantOpen(true)}
        onClose={() => setAssistantOpen(false)}
        onStartService={(summary) => {
          setServicePrefill(summary || '');
          setAssistantOpen(false);
          go('services');
        }}
      />
      {modal && (
        <Modal onClose={() => setModal(null)}>
          {modal.type === 'auth' ? (
            <AuthModal
              mode={modal.mode}
              email={modal.email}
              onMode={(mode) => setModal({ ...modal, mode })}
              onSubmit={async (body, mode) => {
                try {
                  const result = await authenticate(body, mode);
                  if (mode.startsWith('reset')) notify(result.message);
                  return result;
                } catch (e) {
                  notify(e.message);
                  if (mode.startsWith('reset')) throw e;
                }
              }}
              onDemo={loginDemo}
            />
          ) : modal.type === 'apply-role' ? (
            <ApplyModal
              role={modal.role || 'seller'}
              apiCall={apiCall}
              notify={notify}
              onClose={() => setModal(null)}
            />
          ) : modal.type === 'new-product' ? (
            <NewProductModal
              apiCall={apiCall}
              refresh={refresh}
              notify={notify}
              onClose={() => setModal(null)}
            />
          ) : modal.type === 'service-detail' ? (
            <ServiceDetail
              id={modal.id}
              apiCall={apiCall}
              refresh={refresh}
              user={user}
              onClose={() => setModal(null)}
              notify={notify}
            />
          ) : modal.type === 'product' ? (
            <ProductModal
              apiCall={apiCall}
              product={modal.product}
              onClose={() => setModal(null)}
              onAdd={(p) => {
                addToCart(p, p._quantity || 1);
                setModal(null);
              }}
            />
          ) : modal.type === 'checkout' ? (
            <CheckoutModal
              cart={cart}
              apiCall={apiCall}
              onClose={() => setModal(null)}
              onDone={async () => {
                setModal(null);
                await refresh();
                go('orders');
                notify('Pesanan dibuat. Selesaikan pembayaran sandbox di halaman pesanan.');
              }}
            />
          ) : modal.type === 'order-detail' ? (
            <OrderDetail
              order={orders.find((o) => o._id === modal.order._id) || modal.order}
              apiCall={apiCall}
              refresh={refresh}
              user={user}
              onClose={() => setModal(null)}
              notify={notify}
            />
          ) : modal.type === 'menu' ? (
            <div className="mobile-nav-sheet">
              <button
                onClick={() => {
                  go('home');
                  setModal(null);
                }}
              >
                Beranda
              </button>
              <button
                onClick={() => {
                  go('services');
                  setModal(null);
                }}
              >
                Servis perangkat
              </button>
              <button
                onClick={() => {
                  go('marketplace');
                  setModal(null);
                }}
              >
                Marketplace
              </button>
              <button
                onClick={() => {
                  go('dashboard');
                  setModal(null);
                }}
              >
                Ruang saya
              </button>
              {user && (
                <button
                  onClick={() => {
                    setModal(null);
                    logout();
                  }}
                >
                  Keluar dari akun
                </button>
              )}
            </div>
          ) : (
            <PrefillModal device={modal.device} onClose={() => setModal(null)} />
          )}
        </Modal>
      )}
      {toast && (
        <div className="toast" role="status">
          <span className="toast-check">
            <Check size={14} />
          </span>
          {toast}
        </div>
      )}
      {loading && (
        <div className="loading-pill">
          <span className="spinner" /> Menyambungkan layanan
        </div>
      )}
    </div>
  );
}

function Home({ products, onStart, onShop, onProduct, apiUp, onDemo }) {
  const productChips = products.slice(0, 3);
  return (
    <>
      <section className="hero-grid">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="live-dot" /> REPARASI YANG TERASA MANUSIAWI
          </div>
          <h1>
            Semua perangkat.
            <br />
            Satu <span className="serif-accent">tangan ahli.</span>
          </h1>
          <p className="hero-description">
            Dari layar retak sampai laptop yang melambat, kami bantu setiap langkah—dengan teknisi
            tepercaya, harga transparan, dan kabar yang jelas.
          </p>
          <div className="hero-actions">
            <button className="button button-dark" onClick={onStart}>
              Perlu servis? Mulai di sini <ArrowRight size={16} />
            </button>
            <button className="text-link" onClick={onShop}>
              Jelajahi toko <ArrowUpRight size={16} />
            </button>
          </div>
          <div className="trust-strip">
            <div className="trust-avatars">
              <span>RA</span>
              <span>DS</span>
              <span>IF</span>
              <span>+</span>
            </div>
            <div>
              <b>1.200+ Padang tersenyum</b>
              <small>dan perangkatnya berfungsi kembali</small>
            </div>
            <span className="trust-divider" />
            <div className="rating-stars">
              <div>★★★★★</div>
              <span>4,9 dari 5</span>
            </div>
          </div>
        </div>
        <div className="hero-visual">
          <img
            className="hero-photo"
            src="https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=1500&q=85"
            alt="Teknisi memeriksa dan memperbaiki perangkat elektronik"
          />
          <div className="photo-wash" />
          <div className="hero-image-label">
            <span className="label-icon">
              <Wrench size={15} />
            </span>
            <span>
              <b>Dirawat oleh ahli</b>
              <small>Teknisi terverifikasi di Padang</small>
            </span>
            <span className="label-check">
              <BadgeCheck size={19} />
            </span>
          </div>
          <div className="floating-repair-card">
            <span className="repair-pictogram">
              <Smartphone size={21} />
            </span>
            <span>
              <small>PERBAIKAN TERBARU</small>
              <b>Layar kembali bening</b>
              <small>
                iPhone 13 <i>·</i> Padang Barat
              </small>
            </span>
            <div className="mini-avatars">
              <span>R</span>
              <span>D</span>
            </div>
          </div>
          <div className="hero-photo-counter">
            <span>01</span> <i /> 03
          </div>
        </div>
        <aside className="hero-side-note">
          <span className="side-rule" />
          PERCAYA PROSESNYA
          <br />
          <b>01 / 03</b>
        </aside>
      </section>
      <div className="marquee-bar">
        <span>✳ &nbsp;Perbaikan dengan penuh perhatian</span>
        <i />
        <span>Teknisi berpengalaman di kota sendiri</span>
        <i />
        <span>Biaya jelas sebelum kami mulai</span>
        <i />
        <span>Garansi tertulis. Hati lebih tenang.</span>
      </div>
      <section className="trust-metrics">
        <div>
          <span className="metric-overline">SUDAH DIPERCAYA</span>
          <b>
            4,9<span className="gold-dot">★</span>
          </b>
          <small>rata-rata ulasan servis</small>
        </div>
        <div className="metric-divider" />
        <div>
          <span className="metric-overline">HATI-HATI DITANGANI</span>
          <b>
            98<span className="metric-unit">%</span>
          </b>
          <small>pelanggan datang dari rekomendasi</small>
        </div>
        <div className="metric-divider" />
        <div>
          <span className="metric-overline">GARANSI SERVIS</span>
          <b>
            30<span className="metric-unit"> hari</span>
          </b>
          <small>dukungan setelah perbaikan</small>
        </div>
        <div className="metric-divider" />
        <div className="location-metric">
          <span className="location-icon">
            <ArrowDownLeft size={19} />
          </span>
          <span>
            <b>Dari Kota Padang</b>
            <small>Jangkauan lokal, perhatian personal</small>
          </span>
          <ChevronRight size={16} />
        </div>
      </section>
      <section className="section service-intro">
        <div className="section-index">01 / LAYANAN</div>
        <div className="section-content">
          <div className="section-heading-row">
            <div>
              <h2>
                Perangkat bermasalah?
                <br />
                <span className="serif-accent">Kami mulai dari sini.</span>
              </h2>
              <p>
                Ceritakan yang Anda alami. Kami urus sisanya,
                <br className="desktop-break" /> dari diagnosis sampai perangkat kembali.
              </p>
            </div>
            <button className="button button-cream" onClick={onStart}>
              Lihat semua layanan <ArrowRight size={15} />
            </button>
          </div>
          <div className="service-cards">
            <button className="service-card repair-card" onClick={onStart}>
              <div className="service-card-top">
                <span className="service-icon">
                  <Smartphone size={23} />
                </span>
                <span className="service-number">01</span>
              </div>
              <div>
                <span className="tiny-label">PRAKTIS DARI AWAL</span>
                <h3>Servis HP</h3>
                <p>Layar, baterai, port, perangkat lunak, dan berbagai masalah lainnya.</p>
              </div>
              <span className="round-arrow">
                <ArrowUpRight size={15} />
              </span>
              <div className="card-decoration decoration-phone">
                <Smartphone size={103} />
              </div>
            </button>
            <button className="service-card laptop-card" onClick={onStart}>
              <div className="service-card-top">
                <span className="service-icon light-icon">
                  <BriefcaseBusiness size={22} />
                </span>
                <span className="service-number">02</span>
              </div>
              <div>
                <span className="tiny-label">KEMBALI FOKUS KERJA</span>
                <h3>Servis laptop</h3>
                <p>Laptop yang lambat, panas, atau butuh perhatian lebih.</p>
              </div>
              <span className="round-arrow light-arrow">
                <ArrowUpRight size={15} />
              </span>
              <div className="card-decoration decoration-laptop">
                <Cpu size={95} />
              </div>
            </button>
            <button className="service-card business-card" onClick={onStart}>
              <div className="service-card-top">
                <span className="service-icon">
                  <BriefcaseBusiness size={22} />
                </span>
                <span className="service-number">03</span>
              </div>
              <div>
                <span className="tiny-label">UNTUK TIM ANDA</span>
                <h3>Servis bisnis</h3>
                <p>Kelola kebutuhan servis beberapa perangkat dalam satu tempat.</p>
              </div>
              <span className="round-arrow">
                <ArrowUpRight size={15} />
              </span>
              <div className="card-decoration decoration-business">
                <Box size={96} />
              </div>
            </button>
          </div>
        </div>
      </section>
      <section className="section process-section">
        <div className="section-index">02 / PROSES</div>
        <div className="section-content">
          <div className="section-heading-row">
            <div>
              <h2>
                Jelas di setiap <span className="serif-accent">langkah.</span>
              </h2>
              <p>Tanpa kejutan. Anda tetap pegang kendali sejak awal.</p>
            </div>
            <span className="process-caption">
              <ShieldCheck size={17} /> Harga disetujui sebelum pengerjaan
            </span>
          </div>
          <div className="process-steps">
            <div className="process-step">
              <span className="step-id">A</span>
              <div className="step-glyph">
                <MessageCircle size={22} />
              </div>
              <div>
                <small>LANGKAH PERTAMA</small>
                <h3>Ceritakan masalahnya</h3>
                <p>Pilih perangkat, metode servis, dan jadwal yang cocok.</p>
              </div>
              <ArrowRight className="step-arrow" size={18} />
            </div>
            <div className="process-step">
              <span className="step-id">B</span>
              <div className="step-glyph">
                <Sparkles size={22} />
              </div>
              <div>
                <small>DIAGNOSIS AWAL</small>
                <h3>Teknisi periksa, Anda menyetujui</h3>
                <p>Estimasi dan penawaran perlu persetujuan sebelum perbaikan.</p>
              </div>
              <ArrowRight className="step-arrow" size={18} />
            </div>
            <div className="process-step">
              <span className="step-id">C</span>
              <div className="step-glyph">
                <PackageCheck size={22} />
              </div>
              <div>
                <small>SELESAI DENGAN TENANG</small>
                <h3>Terima perangkat & garansi</h3>
                <p>Pantau prosesnya dan simpan bukti garansi di akun Anda.</p>
              </div>
              <Check className="step-arrow last-step" size={18} />
            </div>
          </div>
        </div>
      </section>
      <section className="section technicians-section">
        <div className="section-index">03 / ORANG DI BALIK LAYANAN</div>
        <div className="section-content">
          <div className="section-heading-row">
            <div>
              <h2>
                Dikenal. Dipercaya.
                <br />
                <span className="serif-accent">Bekerja sepenuh hati.</span>
              </h2>
              <p>
                Teknisi terverifikasi yang benar-benar
                <br className="desktop-break" /> peduli dengan perangkat Anda.
              </p>
            </div>
            <button className="text-link" onClick={onStart}>
              Temukan teknisi <ArrowRight size={15} />
            </button>
          </div>
          <div className="tech-story-row">
            <div className="tech-story-photo">
              <img
                src="https://images.unsplash.com/photo-1581092795360-fd1ca04f0952?auto=format&fit=crop&w=1050&q=82"
                alt="Teknisi lokal memperbaiki komputer di meja kerjanya"
              />
              <div className="tech-photo-caption">
                <span className="verified-badge">
                  <BadgeCheck size={16} />
                </span>
                <span>
                  <b>Teknisi terverifikasi</b>
                  <small>Identitas dan pengalaman telah ditinjau</small>
                </span>
              </div>
            </div>
            <div className="tech-stories">
              {[
                {
                  name: 'Dimas Saputra',
                  skill: 'Spesialis layar & baterai',
                  city: 'Padang Barat',
                  rating: '4.9',
                  avatar: 'D',
                  className: 'avatar-olive',
                  jobs: '128 servis selesai',
                },
                {
                  name: 'Intan Fitria',
                  skill: 'Spesialis perangkat lunak',
                  city: 'Kuranji',
                  rating: '4.8',
                  avatar: 'I',
                  className: 'avatar-lilac',
                  jobs: '96 servis selesai',
                },
                {
                  name: 'Rizky Pratama',
                  skill: 'Teknisi laptop & data',
                  city: 'Padang Timur',
                  rating: '5.0',
                  avatar: 'R',
                  className: 'avatar-peach',
                  jobs: '201 servis selesai',
                },
              ].map((t) => (
                <div className="technician-row" key={t.name}>
                  <div className={`tech-avatar ${t.className}`}>{t.avatar}</div>
                  <div className="tech-name">
                    <b>
                      {t.name} <BadgeCheck size={14} />
                    </b>
                    <small>
                      {t.skill} <i>·</i> {t.city}
                    </small>
                  </div>
                  <span className="tech-jobs">{t.jobs}</span>
                  <span className="tech-rating">
                    <Star size={13} fill="currentColor" />
                    {t.rating}
                  </span>
                  <ChevronRight size={16} />
                </div>
              ))}
              <div className="technician-bottom-note">
                <span className="online-dot" /> Semua teknisi kami lolos verifikasi & pemeriksaan
                latar
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="shop-preview">
        <div className="section-index">04 / PILIHAN TOKO</div>
        <div className="shop-content">
          <div className="section-heading-row">
            <div>
              <span className="tiny-label">DIPILIH DENGAN CERMAT</span>
              <h2>
                Yang dibutuhkan.
                <br />
                <span className="serif-accent">Dari seller tepercaya.</span>
              </h2>
              <p>
                Perangkat dan aksesori pilihan, diperiksa oleh seller
                <br className="desktop-break" /> lokal yang kami percaya.
              </p>
            </div>
            <button className="button button-dark" onClick={onShop}>
              Ke toko online <ArrowRight size={16} />
            </button>
          </div>
          <div className="product-preview-grid">
            {productChips.map((p, i) => (
              <ProductPreview key={p._id} product={p} index={i} onClick={() => onProduct(p)} />
            ))}
          </div>
        </div>
      </section>
      <section className="bottom-cta">
        <span className="cta-ornament">✳</span>
        <div>
          <span className="tiny-label">KAMI SIAP MEMBANTU</span>
          <h2>
            Perangkat Anda layak
            <br />
            ditangani dengan <span className="serif-accent">baik.</span>
          </h2>
          <p>Tim lokal yang peduli. Proses yang jujur. Hasil yang bisa Anda andalkan.</p>
        </div>
        <button className="button button-light" onClick={onStart}>
          Buat permintaan servis <ArrowRight size={16} />
        </button>
        <span className="cta-decoration">✳</span>
      </section>
      <section className="faq-band">
        <span className="tiny-label">JAWABAN YANG ANDA CARI</span>
        <b>Masih ada yang ingin ditanyakan?</b>
        <button onClick={onStart}>
          Kami senang membantu <ArrowUpRight size={14} />
        </button>
      </section>
      <div className="visually-hidden" aria-hidden>
        {apiUp ? 'Layanan tersambung' : 'Layanan luring'}
      </div>
    </>
  );
}

function ProductPreview({ product, index, onClick }) {
  return (
    <button className={`product-preview product-preview-${index + 1}`} onClick={onClick}>
      <div className="preview-art">
        <span>{product.image || '📱'}</span>
        <span className="preview-heart">
          <Heart size={16} />
        </span>
        {product.condition === 'used' && (
          <span className="preview-condition">TERPILIH · BEKAS</span>
        )}
      </div>
      <div className="preview-details">
        <span>
          {product.category} <i>·</i>{' '}
          {product.condition === 'used' ? 'Bekas terverifikasi' : 'Garansi seller'}
        </span>
        <b>{product.name}</b>
        <div>
          <strong>{money(product.price)}</strong>
          <small>
            <Star size={11} fill="currentColor" /> 4.8
          </small>
        </div>
      </div>
    </button>
  );
}

function Footer({ onShop, onService, onAssistant }) {
  return (
    <footer className="site-footer">
      <div className="footer-top">
        <div className="footer-brand">
          <a className="wordmark" href="#" onClick={(e) => e.preventDefault()}>
            <BrandLockup />
          </a>
          <p>Peduli pada perangkat, hadir untuk orang-orang di Padang.</p>
        </div>
        <div className="footer-col">
          <b>LAYANAN</b>
          <button onClick={onService}>Servis HP & laptop</button>
          <button onClick={onService}>Servis perusahaan</button>
          <button onClick={onService}>Garansi perbaikan</button>
        </div>
        <div className="footer-col">
          <b>MARKETPLACE</b>
          <button onClick={onShop}>Perangkat pilihan</button>
          <button onClick={onShop}>Aksesori</button>
          <button onClick={onShop}>Seller lokal</button>
        </div>
        <div className="footer-col footer-contact">
          <b>BANTUAN MEJASERVIS</b>
          <span>Padang, Sumatera Barat</span>
          <button onClick={onAssistant}>
            Tanya asisten MejaServis <MessageCircle size={14} />
          </button>
          <span>Senin – Sabtu, 09.00 – 18.00 WIB</span>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 MejaServis Padang. Dibuat dengan perhatian. Programer Rudi Asman Salim.</span>
        <div>
          <span>Privasi Anda penting</span>
          <i />
          <span>Ketentuan layanan</span>
          <i />
          <span className="footer-location">
            <span className="online-dot" /> Beroperasi di Padang
          </span>
        </div>
      </div>
    </footer>
  );
}

function Modal({ children, onClose }) {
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

function AuthModal({ mode, email, onMode, onSubmit, onDemo }) {
  const [form, setForm] = useState({
    name: '',
    email: email || '',
    password: '',
    phone: '',
    token: '',
  });
  const [resetMode, setResetMode] = useState(false),
    [resetStage, setResetStage] = useState('request'),
    [busy, setBusy] = useState(false);
  useEffect(() => setForm((old) => ({ ...old, email: email || old.email })), [email]);
  async function submit(e) {
    e.preventDefault();
    if (resetMode) {
      setBusy(true);
      try {
        await onSubmit(
          resetStage === 'request'
            ? { email: form.email }
            : { email: form.email, token: form.token, password: form.password },
          resetStage === 'request' ? 'reset' : 'reset-confirm'
        );
        setResetStage(resetStage === 'request' ? 'confirm' : 'done');
      } catch {
      } finally {
        setBusy(false);
      }
      return;
    }
    onSubmit(form, mode);
  }
  return (
    <div className="auth-modal">
      <div className="modal-kicker">
        <span className="brand-glyph">
          <Cpu size={18} />
        </span>{' '}
        AKUN MEJASERVIS
      </div>
      <h2>
        {resetMode
          ? resetStage === 'done'
            ? 'Kata sandi diperbarui.'
            : 'Pulihkan akses Anda.'
          : mode === 'register'
            ? 'Mulai dengan tenang.'
            : 'Selamat datang kembali.'}
      </h2>
      <p>
        {resetMode
          ? resetStage === 'request'
            ? 'Kami akan mengirim token reset melalui adapter email demo.'
            : 'Masukkan token dari log server demo dan kata sandi baru Anda.'
          : 'Kelola servis, pembelian, dan garansi Anda di satu tempat.'}
      </p>
      {resetMode ? (
        resetStage === 'done' ? (
          <div className="stack-form">
            <p>Silakan masuk kembali menggunakan kata sandi baru.</p>
            <button
              className="button button-dark button-full"
              onClick={() => {
                setResetMode(false);
                setResetStage('request');
                onMode('login');
              }}
            >
              Kembali ke masuk <ArrowRight size={15} />
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="stack-form">
            <Field
              label="Alamat email"
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
              type="email"
              placeholder="nama@email.com"
              required
            />
            {resetStage === 'confirm' && (
              <>
                <Field
                  label="Token reset dari log server"
                  value={form.token}
                  onChange={(v) => setForm({ ...form, token: v })}
                  minLength={64}
                  maxLength={64}
                  required
                />
                <Field
                  label="Kata sandi baru"
                  value={form.password}
                  onChange={(v) => setForm({ ...form, password: v })}
                  type="password"
                  placeholder="Minimal 8 karakter"
                  minLength={8}
                  required
                />
              </>
            )}
            {resetStage === 'confirm' && (
              <small>
                Jika email terdaftar, token sudah dicetak oleh adapter email demo pada terminal
                server.
              </small>
            )}
            <button className="button button-dark button-full" disabled={busy}>
              {busy
                ? 'Memproses...'
                : resetStage === 'request'
                  ? 'Kirim instruksi reset'
                  : 'Simpan kata sandi baru'}{' '}
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              className="auth-back-link"
              onClick={() => {
                setResetMode(false);
                setResetStage('request');
              }}
            >
              Kembali ke masuk
            </button>
          </form>
        )
      ) : (
        <>
          <form onSubmit={submit} className="stack-form">
            {mode === 'register' && (
              <Field
                label="Nama lengkap"
                value={form.name}
                onChange={(v) => setForm({ ...form, name: v })}
                placeholder="Nama Anda"
                required
              />
            )}
            <Field
              label="Alamat email"
              value={form.email}
              onChange={(v) => setForm({ ...form, email: v })}
              type="email"
              placeholder="nama@email.com"
              required
            />
            {mode === 'register' && (
              <Field
                label="Nomor telepon (opsional)"
                value={form.phone}
                onChange={(v) => setForm({ ...form, phone: v })}
                placeholder="08..."
              />
            )}
            <Field
              label="Kata sandi"
              value={form.password}
              onChange={(v) => setForm({ ...form, password: v })}
              type="password"
              placeholder="Minimal 8 karakter"
              minLength={8}
              required
            />
            <button className="button button-dark button-full" type="submit">
              {mode === 'register' ? 'Buat akun gratis' : 'Masuk ke akun'} <ArrowRight size={15} />
            </button>
          </form>
          {mode === 'login' && demoAccounts.length > 0 && (
            <button className="auth-back-link" onClick={() => setResetMode(true)}>
              Lupa kata sandi?
            </button>
          )}
          <div className="auth-switch">
            {mode === 'register' ? 'Sudah punya akun?' : 'Belum pernah ke sini?'}{' '}
            <button onClick={() => onMode(mode === 'register' ? 'login' : 'register')}>
              {mode === 'register' ? 'Masuk' : 'Buat akun'}
            </button>
          </div>
          {mode === 'login' && demoAccounts.length > 0 && (
            <>
              <div className="demo-divider">
                <span /> ATAU COBA AKUN DEMO <span />
              </div>
              <div className="demo-account-list">
                {demoAccounts.map((a) => (
                  <button key={a.role} onClick={() => onDemo(a.email)}>
                    <span>{roles[a.role]}</span>
                    <span>Akun demo</span>
                    <ArrowRight size={13} />
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
function Field({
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

function ServicesPage({
  user,
  products,
  technicians,
  requests,
  onLogin,
  onCreate,
  onOpen,
  initialComplaint,
  onClearPrefill,
}) {
  const [deviceType, setDeviceType] = useState('Phone'),
    [brand, setBrand] = useState(''),
    [model, setModel] = useState(''),
    [categoryId, setCategoryId] = useState(''),
    [category, setCategory] = useState(''),
    [complaint, setComplaint] = useState(''),
    [method, setMethod] = useState('walk_in'),
    [preferredTechnicianId, setTechnician] = useState(''),
    [address, setAddress] = useState(''),
    [scheduledAt, setDate] = useState(''),
    [busy, setBusy] = useState(false),
    [businessMode, setBusinessMode] = useState(false),
    [batchText, setBatchText] = useState(''),
    [media, setMedia] = useState([]),
    [mediaError, setMediaError] = useState('');
  const relevant = products.filter((c) =>
    deviceType === 'Phone'
      ? ['Phone', 'Semua'].includes(c.deviceType)
      : c.deviceType === 'Laptop' || c.deviceType === 'Semua'
  );
  useEffect(() => {
    if (!initialComplaint) return;
    setComplaint(initialComplaint.slice(0, 1500));
    onClearPrefill?.();
  }, [initialComplaint, onClearPrefill]);
  useEffect(() => {
    if (relevant.length && !relevant.find((x) => x._id === categoryId)) {
      setCategoryId(relevant[0]._id);
      setCategory(relevant[0].name);
    }
  }, [relevant, categoryId]);
  async function addMedia(event) {
    const files = Array.from(event.target.files || []);
    if (media.length + files.length > 3) {
      setMediaError('Maksimal tiga foto per tiket.');
      event.target.value = '';
      return;
    }
    if (
      files.some(
        (file) =>
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 200 * 1024
      )
    ) {
      setMediaError('Gunakan JPEG, PNG, atau WebP maksimal 200 KB per foto.');
      event.target.value = '';
      return;
    }
    try {
      const loaded = await Promise.all(
        files.map(
          (file) =>
            new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = reject;
              reader.readAsDataURL(file);
            })
        )
      );
      setMedia((old) => [...old, ...loaded]);
      setMediaError('');
    } catch {
      setMediaError('Foto tidak dapat dibaca.');
    }
    event.target.value = '';
  }
  async function submit(e) {
    e.preventDefault();
    if (!user) return onLogin();
    setBusy(true);
    try {
      const common = { brand, model, type: deviceType, category, complaint };
      const body = {
        device: common,
        categoryId,
        category,
        complaint,
        method,
        preferredTechnicianId: preferredTechnicianId || undefined,
        address: address || undefined,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
        businessRequest: businessMode,
        media: businessMode ? [] : media,
      };
      if (businessMode && batchText.trim())
        body.devices = batchText
          .trim()
          .split('\n')
          .filter(Boolean)
          .slice(0, 25)
          .map((line) => {
            const [b = brand, m = model, c = category, issue = complaint] = line
              .split('|')
              .map((s) => s.trim());
            return {
              brand: b,
              model: m,
              category: c,
              complaint: issue,
              type: /laptop/i.test(`${b} ${m}`) ? 'Laptop' : 'Phone',
            };
          });
      await onCreate(body);
    } catch (e2) {
      alert(e2.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="inner-page services-page">
      <PageTitle
        kicker="RUANG SERVIS"
        title={
          <>
            Perangkat bermasalah?
            <br />
            <em>Mari kita cari solusinya.</em>
          </>
        }
        description="Mulai dengan cerita Anda. Teknisi lokal akan membantu menemukan langkah yang paling tepat—tanpa ada biaya perbaikan sebelum Anda setuju."
      />
      <div className="service-layout">
        <form className="form-card service-form" onSubmit={submit}>
          <div className="form-heading">
            <span>01</span>
            <div>
              <h3>Ceritakan sedikit tentang perangkat Anda</h3>
              <p>Beberapa detail membantu kami menyiapkan bantuan yang tepat.</p>
            </div>
          </div>
          {user?.roles?.includes('business') && (
            <label className="toggle-field">
              <input
                type="checkbox"
                checked={businessMode}
                onChange={(e) => setBusinessMode(e.target.checked)}
              />
              <span>
                <BriefcaseBusiness size={17} /> Permintaan perusahaan (hingga 25 perangkat)
              </span>
            </label>
          )}
          <div className="form-row">
            <Field label="Jenis perangkat" value={deviceType} onChange={(v) => setDeviceType(v)}>
              <select value={deviceType} onChange={(e) => setDeviceType(e.target.value)}>
                <option>Phone</option>
                <option>Laptop</option>
                <option>Tablet</option>
                <option>Other</option>
              </select>
            </Field>
            <Field
              label="Merek"
              value={brand}
              onChange={setBrand}
              placeholder="Contoh: Samsung"
              required
              maxLength={50}
            />
          </div>
          <Field
            label="Model perangkat"
            value={model}
            onChange={setModel}
            placeholder="Contoh: Galaxy S23"
            required
            maxLength={80}
          />
          <Field
            label="Kategori servis"
            value={categoryId}
            onChange={(id) => {
              setCategoryId(id);
              setCategory(products.find((c) => c._id === id)?.name || '');
            }}
          >
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setCategory(products.find((c) => c._id === e.target.value)?.name || '');
              }}
            >
              {relevant.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} · {money(c.minPrice)}–{money(c.maxPrice)}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label="Apa yang terjadi?"
            value={complaint}
            onChange={setComplaint}
            placeholder="Ceritakan kapan masalah mulai terasa dan apa yang Anda amati..."
            required
          >
            <textarea
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
              minLength={10}
              maxLength={1500}
              required
              rows={4}
              placeholder="Ceritakan kapan masalah mulai terasa dan apa yang Anda amati..."
            />
          </Field>
          <label className="field-label">
            Foto kondisi perangkat (maks. 3)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={businessMode}
              onChange={addMedia}
            />
            <small>
              JPEG, PNG, atau WebP · maksimal 200 KB per foto. Disimpan pada tiket servis.
            </small>
          </label>
          {mediaError && <p className="form-error">{mediaError}</p>}
          {media.length > 0 && (
            <div className="service-media-preview">
              {media.map((src, index) => (
                <div key={index}>
                  <img src={src} alt={`Lampiran kondisi ${index + 1}`} />
                  <button
                    type="button"
                    onClick={() => setMedia((items) => items.filter((_, i) => i !== index))}
                  >
                    Hapus
                  </button>
                </div>
              ))}
            </div>
          )}
          {businessMode && (
            <Field
              label="Daftar perangkat (satu perangkat per baris)"
              value={batchText}
              onChange={setBatchText}
            >
              <textarea
                rows={4}
                value={batchText}
                onChange={(e) => setBatchText(e.target.value)}
                placeholder={
                  'Format: merek | model | kategori | keluhan\nSamsung | A54 | Ganti layar | Layar retak setelah terjatuh'
                }
              />
            </Field>
          )}
          <div className="service-method-heading">
            <b>Pilih cara servis yang paling nyaman</b>
            <small>Metode & biaya yang berlaku dikonfirmasi sebelum jadwal.</small>
          </div>
          <div className="method-cards">
            {[
              ['walk_in', 'Datang langsung', 'Serahkan perangkat di tempat servis', Store],
              ['technician_visit', 'Teknisi ke lokasi', 'Kami menemui Anda di Padang', Wrench],
              ['pickup_delivery', 'Jemput & antar', 'Kurir kami bantu membawa perangkat', Truck],
            ].map(([id, title, copy, Icon]) => (
              <button
                type="button"
                key={id}
                className={`method-card ${method === id ? 'method-selected' : ''}`}
                onClick={() => setMethod(id)}
              >
                <Icon size={18} />
                <span>
                  <b>{title}</b>
                  <small>{copy}</small>
                </span>
                {method === id && <Check size={15} />}
              </button>
            ))}
          </div>
          {method !== 'walk_in' && (
            <Field
              label={method === 'pickup_delivery' ? 'Alamat penjemputan' : 'Alamat kunjungan'}
              value={address}
              onChange={setAddress}
              placeholder="Jalan, nomor, kelurahan, Padang"
              required
              maxLength={240}
            />
          )}
          <Field label="Jadwal pilihan (opsional)" value={scheduledAt} onChange={setDate}>
            <input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setDate(e.target.value)}
              min={new Date().toISOString().slice(0, 16)}
            />
          </Field>
          <Field
            label="Teknisi pilihan (opsional)"
            value={preferredTechnicianId}
            onChange={setTechnician}
          >
            <select value={preferredTechnicianId} onChange={(e) => setTechnician(e.target.value)}>
              <option value="">Rekomendasikan teknisi terbaik</option>
              {technicians.map((t) => (
                <option key={t.userId} value={t.userId}>
                  {t.user?.name || 'Teknisi'} · ★ {t.rating} · {t.areas?.join(', ')}
                </option>
              ))}
            </select>
          </Field>
          <div className="estimate-note">
            <Sparkles size={17} />
            <span>
              <b>Diagnosis awal berbantuan AI</b>
              <small>
                Hasil berupa indikasi, bukan diagnosis final. Biaya perbaikan menunggu persetujuan
                Anda.
              </small>
            </span>
          </div>
          <button className="button button-dark button-full" type="submit" disabled={busy}>
            {busy ? 'Mengirim...' : user ? 'Buat permintaan servis' : 'Masuk untuk melanjutkan'}{' '}
            <ArrowRight size={15} />
          </button>
        </form>
        <aside className="service-aside">
          <div className="aside-quote">
            <span className="quote-mark">“</span>
            <p>
              Sebelum memperbaiki, kami memastikan Anda tahu apa yang terjadi—dan berapa biayanya.
            </p>
            <span className="aside-quote-sign">Prinsip MejaServis · Padang</span>
          </div>
          <div className="aside-price">
            <b>TRANSPARAN SEJAK AWAL</b>
            <h3>
              Anda yang
              <br />
              menentukan.
            </h3>
            <ul>
              <li>
                <Check size={15} /> Kisaran harga terlihat sebelum booking
              </li>
              <li>
                <Check size={15} /> Biaya diagnosis diinformasikan dahulu
              </li>
              <li>
                <Check size={15} /> Persetujuan wajib sebelum servis
              </li>
              <li>
                <Check size={15} /> Catatan digital dan riwayat servis
              </li>
            </ul>
            <span className="aside-price-note">
              <ShieldCheck size={15} /> Harga baru tidak berubah sepihak
            </span>
          </div>
          {user && (
            <div className="aside-open-requests">
              <b>Permintaan terbaru</b>
              {requests.slice(0, 3).map((r) => (
                <button key={r._id} onClick={() => onOpen(r._id)}>
                  <span>
                    <b>
                      {r.device?.brand} {r.device?.model}
                    </b>
                    <small>{statuses[r.status]}</small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
              {!requests.length && <small>Permintaan servis Anda akan muncul di sini.</small>}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function PageTitle({ kicker, title, description, action }) {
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

function Marketplace({
  products,
  categories,
  selectedCategory,
  onCategory,
  search,
  onSearch,
  onProduct,
  onAdd,
}) {
  const unique = [...new Set(categories)];
  const [sort, setSort] = useState('featured');
  const sorted = [...products].sort((a, b) =>
    sort === 'low' ? a.price - b.price : sort === 'high' ? b.price - a.price : b.stock - a.stock
  );
  return (
    <div className="inner-page marketplace-page">
      <PageTitle
        kicker="TOKO PILIHAN MEJASERVIS"
        title={
          <>
            Dipilih dengan cermat.
            <br />
            <em>Dikirim dengan perhatian.</em>
          </>
        }
        description="Perangkat dan aksesori pilihan dari seller Padang tepercaya. Harga jelas dan pilihan pengiriman terlihat sebelum checkout."
        action={
          <div className="seller-prompt">
            <span>Jual di MejaServis</span>
            <button onClick={() => window.dispatchEvent(new Event('open-seller-apply'))}>
              Gabung seller <ArrowRight size={14} />
            </button>
          </div>
        }
      />
      <div className="market-banner">
        <span className="market-banner-icon">
          <ShieldCheck size={24} />
        </span>
        <span>
          <b>Seller terverifikasi. Pengiriman transparan.</b>
          <small>Pilih seller tepercaya, lihat biaya kirim, lalu bayar di sandbox demo.</small>
        </span>
        <span className="market-banner-locations">
          PADANG & SEKITARNYA <ArrowUpRight size={14} />
        </span>
      </div>
      <div className="market-toolbar">
        <div className="category-tabs">
          <button
            className={selectedCategory === 'Semua' ? 'active' : ''}
            onClick={() => onCategory('Semua')}
          >
            Semua pilihan <span>{products.length}</span>
          </button>
          {unique.map((c) => (
            <button
              className={selectedCategory === c ? 'active' : ''}
              key={c}
              onClick={() => onCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="market-controls">
          <label className="market-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Cari perangkat..."
            />
            <kbd>/</kbd>
          </label>
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="featured">Pilihan kami</option>
            <option value="low">Harga terendah</option>
            <option value="high">Harga tertinggi</option>
          </select>
        </div>
      </div>
      <div className="market-heading">
        <div>
          <span className="tiny-label">KATALOG PADANG</span>
          <h2>Temukan yang pas.</h2>
        </div>
        <span>
          {sorted.length} produk tersedia <span className="online-dot" />
        </span>
      </div>
      {sorted.length ? (
        <div className="product-grid">
          {sorted.map((p, i) => (
            <ProductCard
              key={p._id}
              product={p}
              index={i}
              onClick={() => onProduct(p)}
              onAdd={() => onAdd(p)}
            />
          ))}
        </div>
      ) : (
        <Empty
          icon={Search}
          title="Belum ada yang cocok"
          text="Coba kategori atau kata kunci lain."
        />
      )}
      <div className="market-bottom-note">
        <span>
          <BadgeCheck size={16} /> Produk baru dilengkapi garansi seller
        </span>
        <span>
          <Truck size={16} /> Ongkir transparan sebelum checkout
        </span>
        <span>
          <ShieldCheck size={16} /> Pembayaran sandbox untuk demo
        </span>
      </div>
      <SellerApplicationListener />
    </div>
  );
}

function SellerApplicationListener() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const cb = () => setShow(true);
    window.addEventListener('open-seller-apply', cb);
    return () => window.removeEventListener('open-seller-apply', cb);
  }, []);
  return show ? <ApplyModal role="seller" onClose={() => setShow(false)} /> : null;
}

function ProductCard({ product: p, index, onClick, onAdd }) {
  const agotado = p.stock < 1;
  return (
    <article className="product-card">
      <button className={`product-art product-art-${index % 5}`} onClick={onClick}>
        <span className="product-icon-emoji">{p.image || '📦'}</span>
        <span className="product-art-glow" />
        <span className="product-condition-label">
          {p.condition === 'used' ? 'BEKAS TERPILIH' : 'BARU'}
        </span>
        <span className="product-heart">
          <Heart size={17} />
        </span>
        <span className="product-art-category">{p.category.toUpperCase()}</span>
      </button>
      <div className="product-card-copy">
        <span className="product-meta">
          {p.category} <i>·</i> {p.sellerId?.name || 'Seller Padang'} <BadgeCheck size={12} />
        </span>
        <button className="product-name" onClick={onClick}>
          {p.name}
        </button>
        <p>{p.description}</p>
        {p.condition === 'used' && (
          <span className="used-product-note">
            <Check size={12} /> Checklist kondisi tersedia
          </span>
        )}
        <div className="product-price-row">
          <div>
            <b>{money(p.price)}</b>
            <small>{p.stock > 0 ? `${p.stock} tersedia` : 'Stok habis'}</small>
          </div>
          <button
            className="add-cart-button"
            disabled={agotado}
            onClick={onAdd}
            aria-label="Tambah ke keranjang"
          >
            <Plus size={17} />
          </button>
        </div>
      </div>
    </article>
  );
}

function ProductModal({ apiCall, product: p, onClose, onAdd }) {
  const [qty, setQty] = useState(1),
    [reviews, setReviews] = useState([]);
  useEffect(() => {
    apiCall(`/products/${p._id}/reviews`)
      .then(setReviews)
      .catch(() => setReviews([]));
  }, [apiCall, p._id]);
  const average = reviews.length
    ? reviews.reduce((sum, row) => sum + row.rating, 0) / reviews.length
    : 0;
  return (
    <div className="product-modal">
      <button className="modal-x" onClick={onClose}>
        <X size={18} />
      </button>
      <div className="product-modal-art">
        <span>{p.image || '📦'}</span>
        <div className="product-modal-stamp">
          <ShieldCheck size={16} /> PILIHAN MEJASERVIS
        </div>
      </div>
      <div className="product-modal-copy">
        <span className="tiny-label">
          {p.category} · {p.condition === 'used' ? 'BEKAS TERPILIH' : 'KONDISI BARU'}
        </span>
        <h2>{p.name}</h2>
        <p>{p.description}</p>
        {p.condition === 'used' && (
          <div className="condition-detail">
            <b>YANG TELAH DIPERIKSA SELLER</b>
            <ul>
              {p.conditionChecklist?.map((item) => (
                <li key={item}>
                  <Check size={14} />
                  {item}
                </li>
              ))}
            </ul>
            <small>{p.damageNotes}</small>
          </div>
        )}
        <div className="product-modal-price">
          {money(p.price)}
          <small>{p.stock} unit tersedia</small>
        </div>
        <label className="field-label">
          Jumlah
          <div className="quantity-stepper">
            <button onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
            <span>{qty}</span>
            <button disabled={qty >= p.stock} onClick={() => setQty(Math.min(p.stock, qty + 1))}>
              +
            </button>
          </div>
        </label>
        <div className="product-modal-shipping">
          <Truck size={17} />
          <span>
            <b>Opsi pengiriman di checkout</b>
            <small>Seller memilih kurir manual atau simulasi logistik otomatis.</small>
          </span>
        </div>
        <div className="product-reviews">
          <b>
            Ulasan pelanggan{' '}
            {reviews.length ? `· ${average.toFixed(1)} / 5 (${reviews.length})` : ''}
          </b>
          {reviews.slice(0, 5).map((row) => (
            <article key={row._id}>
              <span>
                {'★'.repeat(row.rating)}
                {'☆'.repeat(5 - row.rating)}
              </span>
              <p>{row.review}</p>
              <small>
                {row.customerName} · {new Date(row.createdAt).toLocaleDateString('id-ID')}
              </small>
            </article>
          ))}
          {!reviews.length && (
            <small>Belum ada ulasan. Pembeli dapat memberi ulasan setelah pesanan diterima.</small>
          )}
        </div>
        <button
          className="button button-dark button-full"
          disabled={p.stock < 1}
          onClick={() => onAdd({ ...p, _quantity: qty })}
        >
          Tambah ke keranjang <ShoppingCart size={16} />
        </button>
      </div>
    </div>
  );
}
function CartPage({ cart, onRemove, onCheckout, onShop }) {
  const sub = cart.reduce((sum, i) => sum + i.product.price * i.quantity, 0);
  return (
    <div className="inner-page cart-page">
      <PageTitle
        kicker="KERANJANG ANDA"
        title={
          <>
            Sedikit lagi.
            <br />
            <em>Siap untuk checkout.</em>
          </>
        }
        description="Periksa pilihan Anda. Metode dan biaya pengiriman akan dikonfirmasi sebelum pembayaran."
      />
      <div className="cart-layout">
        <div className="cart-items">
          {cart.length ? (
            cart.map((i) => (
              <article className="cart-item" key={i._id}>
                <div className="cart-item-art">{i.product.image || '📱'}</div>
                <div className="cart-item-info">
                  <span className="tiny-label">
                    {i.product.category} ·{' '}
                    {i.product.condition === 'used' ? 'BEKAS TERPILIH' : 'BARU'}
                  </span>
                  <b>{i.product.name}</b>
                  <small>
                    Jumlah {i.quantity} <i>·</i> Seller lokal Padang
                  </small>
                </div>
                <strong>{money(i.product.price * i.quantity)}</strong>
                <button className="cart-remove" onClick={() => onRemove(i)}>
                  Hapus
                </button>
              </article>
            ))
          ) : (
            <div className="empty-cart">
              <div className="empty-cart-icon">
                <ShoppingBag size={26} />
              </div>
              <h3>Keranjang Anda masih kosong.</h3>
              <p>Temukan aksesori dan perangkat pilihan dari seller tepercaya.</p>
              <button className="button button-dark" onClick={onShop}>
                Lihat marketplace <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>
        {cart.length > 0 && (
          <aside className="cart-summary">
            <span className="tiny-label">RINGKASAN PESANAN</span>
            <div>
              <span>Jumlah produk</span>
              <b>{cart.reduce((s, i) => s + i.quantity, 0)}</b>
            </div>
            <div>
              <span>Subtotal barang</span>
              <b>{money(sub)}</b>
            </div>
            <div>
              <span>Pengiriman</span>
              <b>Dikonfirmasi checkout</b>
            </div>
            <div className="summary-rule" />
            <div className="cart-total">
              <span>Subtotal produk</span>
              <b>{money(sub)}</b>
            </div>
            <button className="button button-dark button-full" onClick={onCheckout}>
              Lanjut ke pengiriman <ArrowRight size={15} />
            </button>
            <small>
              <ShieldCheck size={13} /> Pembayaran sandbox · tidak ada dana nyata
            </small>
          </aside>
        )}
      </div>
    </div>
  );
}

function CheckoutModal({ cart, apiCall, onClose, onDone }) {
  const [address, setAddress] = useState(''),
    [shippingChoice, setChoice] = useState('automatic'),
    [paymentMethod, setPayment] = useState('sandbox_transfer'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [preview, setPreview] = useState(null);
  const subtotal = cart.reduce((s, i) => s + i.product.price * i.quantity, 0);
  useEffect(() => {
    if (shippingChoice !== 'automatic' || address.length < 5) return;
    let cancelled = false;
    const timer = setTimeout(
      () =>
        apiCall('/shipping/quote', {
          method: 'POST',
          body: { productIds: cart.map((i) => i.product._id), address },
        })
          .then((x) => !cancelled && setPreview(x))
          .catch(() => {}),
      400
    );
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [shippingChoice, address, cart, apiCall]);
  const shippingCost =
    shippingChoice === 'manual' ? cart[0]?.product?.manualShippingCost : preview?.cost;
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await apiCall('/checkout', {
        method: 'POST',
        body: { address, shippingChoice, paymentMethod },
      });
      onDone();
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="checkout-modal">
      <button className="modal-x" onClick={onClose}>
        <X size={18} />
      </button>
      <span className="tiny-label">CHECKOUT AMAN</span>
      <h2>Ke mana kami mengirim?</h2>
      <p>Biaya pengiriman ini akan dikunci bersama pesanan Anda.</p>
      <form onSubmit={submit} className="stack-form">
        <Field
          label="Alamat lengkap"
          value={address}
          onChange={setAddress}
          placeholder="Jalan, nomor, kelurahan, Padang"
          required
          maxLength={240}
        />
        <div className="checkout-shipping-label">
          <b>Metode pengiriman</b>
          <small>Pilihan seller dan ongkir disimpan bersama pesanan.</small>
        </div>
        <div className="shipping-choices">
          <button
            type="button"
            className={`shipping-choice ${shippingChoice === 'automatic' ? 'selected' : ''}`}
            onClick={() => setChoice('automatic')}
          >
            <Truck size={18} />
            <span>
              <b>Logistik otomatis</b>
              <small>{preview?.carrier || 'Bandingkan kurir simulasi'}</small>
            </span>
            <i />
          </button>
          <button
            type="button"
            className={`shipping-choice ${shippingChoice === 'manual' ? 'selected' : ''}`}
            onClick={() => setChoice('manual')}
          >
            <Store size={18} />
            <span>
              <b>Kurir seller</b>
              <small>Pilih biaya yang ditampilkan seller</small>
            </span>
            <i />
          </button>
        </div>
        {shippingChoice === 'manual' ? (
          <div className="shipping-estimate">
            <Store size={16} />
            <span>
              <b>{cart[0]?.product?.manualCourier || 'Kurir ditetapkan seller'}</b> ·{' '}
              {money(cart[0]?.product?.manualShippingCost)} · Ongkir dikunci dari konfigurasi seller
            </span>
          </div>
        ) : (
          <div className="shipping-estimate">
            <Truck size={16} />
            <span>
              {preview
                ? `${preview.carrier}: ${money(preview.cost)} · ${preview.eta}`
                : 'Estimasi pengiriman Padang tersedia setelah alamat diisi.'}
            </span>
          </div>
        )}
        <label className="checkout-payment">
          <CreditCard size={17} />
          <span>
            <b>Pembayaran sandbox</b>
            <small>Simulasi transfer bank · tidak ada dana nyata</small>
          </span>
          <select value={paymentMethod} onChange={(e) => setPayment(e.target.value)}>
            <option value="sandbox_transfer">Transfer</option>
            <option value="sandbox_card">Kartu</option>
          </select>
        </label>
        <div className="checkout-total">
          <span>Subtotal barang</span>
          <b>{money(subtotal)}</b>
        </div>
        <div className="checkout-total">
          <span>Ongkos kirim</span>
          <b>{shippingCost == null ? 'Isi alamat dahulu' : money(shippingCost)}</b>
        </div>
        <div className="checkout-total">
          <span>Total bayar</span>
          <b>{shippingCost == null ? '—' : money(subtotal + shippingCost)}</b>
        </div>
        <p className="checkout-lock-note">
          <ShieldCheck size={14} /> Metode dan ongkir dikunci pada pesanan. Perubahan sepihak tidak
          diperbolehkan.
        </p>
        {error && <p className="form-error">{error}</p>}
        <button className="button button-dark button-full" disabled={busy}>
          {busy ? 'Membuat pesanan...' : 'Buat pesanan'} <ArrowRight size={15} />
        </button>
      </form>
    </div>
  );
}

function Dashboard({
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
function PayoutPanel({ apiCall, notify }) {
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

function isAdminRole(role) {
  return role === 'admin' || role === 'super_admin';
}
function SidebarIcon({ id }) {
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

function CustomerOverview({ user, services, orders, onNavigate, onDetail }) {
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

function TechnicianOverview({ services, user, onDetail }) {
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

function SellerOverview({ orders, user, onNavigate, onModal }) {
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

function SellerProducts({ user, apiCall, products, refresh, notify, onLogin }) {
  if (!user)
    return (
      <div className="inner-page">
        <PageTitle
          kicker="KATALOG SELLER"
          title={
            <>
              Produk pilihan.
              <br />
              <em>Dipercaya pembeli.</em>
            </>
          }
          description="Masuk dengan akun seller untuk mengelola katalog dan stok Anda."
        />
        <button className="button button-dark" onClick={onLogin}>
          Masuk <ArrowRight size={14} />
        </button>
      </div>
    );
  return (
    <div className="seller-products-inner">
      <PageTitle
        kicker="KATALOG TOKO ANDA"
        title={
          <>
            Semua produk.
            <br />
            <em>Semua dalam kendali.</em>
          </>
        }
        description="Atur stok, metode pengiriman, dan ongkir yang akan terlihat pembeli saat checkout."
        action={
          <button
            className="button button-dark"
            onClick={() => window.dispatchEvent(new Event('new-seller-product'))}
          >
            <Plus size={15} /> Tambah produk
          </button>
        }
      />
      <div className="seller-product-list">
        {products.map((p) => (
          <article className="seller-product-row" key={p._id}>
            <span>{p.image || '📦'}</span>
            <div>
              <b>{p.name}</b>
              <small>
                {p.sku} · {p.condition === 'used' ? 'Bekas' : 'Baru'} · {money(p.price)}
              </small>
            </div>
            <span className="seller-product-shipping">
              {p.shippingType === 'manual'
                ? `${p.manualCourier || 'Kurir manual'} · ${money(p.manualShippingCost)}`
                : 'Logistik otomatis'}
            </span>
            <label className="stock-edit">
              Stok
              <input
                type="number"
                min="0"
                max="100000"
                key={p.stock}
                defaultValue={p.stock}
                onBlur={async (e) => {
                  if (e.target.value === '') e.target.value = p.stock;
                  if (Number(e.target.value) === p.stock) return;
                  try {
                    await apiCall(`/products/${p._id}`, {
                      method: 'PATCH',
                      body: { stock: Number(e.target.value) },
                    });
                    await refresh();
                  } catch (err) {
                    notify(err.message);
                  }
                }}
              />
            </label>
            <span className={`status-pill ${p.active ? 'status-delivered' : 'status-cancelled'}`}>
              {p.active ? 'Aktif' : 'Nonaktif'}
            </span>
          </article>
        ))}
        {!products.length && (
          <Empty
            icon={Box}
            title="Katalog Anda masih kosong"
            text="Tambahkan produk untuk mulai menerima pesanan dari pelanggan."
            action="Tambah produk"
            onAction={() => window.dispatchEvent(new Event('new-seller-product'))}
          />
        )}
      </div>
      <NewProductListener apiCall={apiCall} refresh={refresh} notify={notify} />
    </div>
  );
}

function NewProductListener({ apiCall, refresh, notify }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const fn = () => setOpen(true);
    window.addEventListener('new-seller-product', fn);
    return () => window.removeEventListener('new-seller-product', fn);
  }, []);
  return open ? (
    <NewProductModal
      apiCall={apiCall}
      refresh={refresh}
      notify={notify}
      onClose={() => setOpen(false)}
    />
  ) : null;
}

function NewProductModal({ apiCall, refresh, notify, onClose }) {
  const [form, setForm] = useState({
      name: '',
      category: 'Aksesori',
      price: 0,
      stock: 1,
      condition: 'new',
      shippingType: 'automatic',
      manualCourier: 'JNE REG',
      manualShippingCost: 18000,
      description: '',
      image: '📦',
      conditionChecklist: [],
      damageNotes: '',
    }),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        stock: Number(form.stock),
        manualShippingCost: Number(form.manualShippingCost),
        conditionChecklist: form.condition === 'used' ? form.conditionChecklist : undefined,
        damageNotes: form.condition === 'used' ? form.damageNotes : undefined,
      };
      await apiCall('/products', { method: 'POST', body: payload });
      await refresh();
      notify('Produk ditambahkan ke katalog.');
      onClose();
    } catch (e2) {
      setError(e2.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="new-product-modal">
      <button className="modal-x" onClick={onClose}>
        <X size={18} />
      </button>
      <span className="tiny-label">KATALOG SELLER</span>
      <h2>Tambahkan produk.</h2>
      <p>Informasi kondisi dan pengiriman akan terlihat sebelum checkout.</p>
      <form className="stack-form" onSubmit={submit}>
        <Field
          label="Nama produk"
          value={form.name}
          onChange={(v) => setForm({ ...form, name: v })}
          required
          maxLength={120}
        />
        <div className="form-row">
          <Field
            label="Kategori"
            value={form.category}
            onChange={(v) => setForm({ ...form, category: v })}
            required
            maxLength={60}
          />
          <Field
            label="Harga (Rp)"
            value={form.price}
            onChange={(v) => setForm({ ...form, price: v })}
            type="number"
            min="0"
            required
          />
        </div>
        <div className="form-row">
          <Field
            label="Stok"
            value={form.stock}
            onChange={(v) => setForm({ ...form, stock: v })}
            type="number"
            min="0"
            required
          />
          <Field
            label="Kondisi"
            value={form.condition}
            onChange={(v) => setForm({ ...form, condition: v })}
          >
            <select
              value={form.condition}
              onChange={(e) => setForm({ ...form, condition: e.target.value })}
            >
              <option value="new">Baru</option>
              <option value="used">Bekas</option>
            </select>
          </Field>
        </div>
        {form.condition === 'used' && (
          <>
            <Field
              label="Checklist kondisi (pisahkan koma)"
              value={form.conditionChecklist.join(', ')}
              onChange={(v) =>
                setForm({
                  ...form,
                  conditionChecklist: v
                    .split(',')
                    .map((x) => x.trim())
                    .filter(Boolean),
                })
              }
              placeholder="Layar mulus, baterai sehat, fungsi normal"
              required
            />
            <Field
              label="Catatan kerusakan/kekurangan"
              value={form.damageNotes}
              onChange={(v) => setForm({ ...form, damageNotes: v })}
              required
            />
          </>
        )}
        <Field
          label="Deskripsi"
          value={form.description}
          onChange={(v) => setForm({ ...form, description: v })}
          required
          maxLength={1600}
        >
          <textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            required
            minLength={10}
            maxLength={1600}
            rows={3}
          />
        </Field>
        <Field
          label="Emoji produk"
          value={form.image}
          onChange={(v) => setForm({ ...form, image: v })}
          maxLength={20}
        />
        <div className="checkout-shipping-label">
          <b>Pengiriman hybrid</b>
          <small>Tetapkan metode. Ongkir manual akan dikunci saat checkout.</small>
        </div>
        <Field
          label="Metode"
          value={form.shippingType}
          onChange={(v) => setForm({ ...form, shippingType: v })}
        >
          <select
            value={form.shippingType}
            onChange={(e) => setForm({ ...form, shippingType: e.target.value })}
          >
            <option value="automatic">Logistik otomatis simulasi</option>
            <option value="manual">Kurir & ongkir ditetapkan seller</option>
          </select>
        </Field>
        {form.shippingType === 'manual' && (
          <div className="form-row">
            <Field
              label="Kurir"
              value={form.manualCourier}
              onChange={(v) => setForm({ ...form, manualCourier: v })}
              required
              maxLength={80}
            />
            <Field
              label="Ongkir (Rp)"
              value={form.manualShippingCost}
              onChange={(v) => setForm({ ...form, manualShippingCost: v })}
              type="number"
              min="0"
              required
            />
          </div>
        )}
        {error && <p className="form-error">{error}</p>}
        <button className="button button-dark button-full" disabled={busy}>
          {busy ? 'Menyimpan...' : 'Simpan produk'} <Check size={14} />
        </button>
      </form>
    </div>
  );
}

function BusinessOverview({ services, onNavigate, onDetail }) {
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

function AdminOverview({ services, orders, onNavigate }) {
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

function StatCard({ icon: Icon, label, value, foot, color }) {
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
function PanelHeading({ title, action, onAction }) {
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
function ServiceRow({ service: s, onClick }) {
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
function OrderRow({ order: o, onClick }) {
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
function Empty({ icon: Icon = Box, title, text, action, onAction }) {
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

function ServiceDetail({ id, apiCall, refresh, user, onClose, notify }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [note, setNote] = useState(''),
    [busy, setBusy] = useState(false),
    [quote, setQuote] = useState({
      diagnosis: '',
      diagnosisFee: 0,
      visitFee: 0,
      pickupFee: 0,
      items: [{ description: 'Komponen dan biaya pengerjaan', amount: 0 }],
      warrantyDays: 30,
      warrantyTerms:
        'Garansi sesuai ketentuan servis. Tidak mencakup kerusakan baru, benturan, atau cairan.',
    }),
    [tab, setTab] = useState('overview'),
    [message, setMessage] = useState(''),
    [reviewRating, setReviewRating] = useState('5'),
    [reviewText, setReviewText] = useState(''),
    [reviewBusy, setReviewBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const x = await apiCall(`/services/${id}`);
      setData(x);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [apiCall, id]);
  useEffect(() => {
    load();
  }, [load]);
  async function status(next) {
    setBusy(true);
    try {
      await apiCall(`/services/${id}/status`, { method: 'PATCH', body: { status: next, note } });
      await load();
      await refresh();
      notify('Status servis diperbarui.');
    } catch (e) {
      notify(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function decision(quoteId, decision) {
    try {
      await apiCall(`/services/${id}/quotes/${quoteId}/decision`, {
        method: 'POST',
        body: { decision },
      });
      await load();
      await refresh();
      notify(
        decision === 'approve'
          ? 'Penawaran disetujui.'
          : 'Penawaran ditolak; teknisi dapat mengirim revisi.'
      );
    } catch (e) {
      notify(e.message);
    }
  }
  async function sendQuote(e) {
    e.preventDefault();
    try {
      const parsed = {
        ...quote,
        diagnosisFee: Number(quote.diagnosisFee),
        visitFee: Number(quote.visitFee),
        pickupFee: Number(quote.pickupFee),
        warrantyDays: Number(quote.warrantyDays),
        items: quote.items.map((i) => ({ ...i, amount: Number(i.amount) })),
      };
      await apiCall(`/services/${id}/quotes`, { method: 'POST', body: parsed });
      await load();
      await refresh();
      notify('Penawaran dikirim untuk persetujuan pelanggan.');
    } catch (e) {
      notify(e.message);
    }
  }
  async function sendMessage(e) {
    e.preventDefault();
    if (!message.trim()) return;
    try {
      await apiCall(`/services/${id}/messages`, { method: 'POST', body: { text: message } });
      setMessage('');
      await load();
    } catch (e) {
      notify(e.message);
    }
  }
  async function sendReview(e) {
    e.preventDefault();
    setReviewBusy(true);
    try {
      await apiCall(`/services/${id}/reviews`, {
        method: 'POST',
        body: { rating: Number(reviewRating), review: reviewText },
      });
      setReviewText('');
      await load();
      await refresh();
      notify('Terima kasih, ulasan servis Anda tersimpan.');
    } catch (e) {
      notify(e.message);
    } finally {
      setReviewBusy(false);
    }
  }
  if (error)
    return (
      <div className="service-detail-modal">
        <button className="modal-x" onClick={onClose}>
          <X size={18} />
        </button>
        <Empty icon={CircleHelp} title="Belum dapat membuka tiket" text={error} />
      </div>
    );
  if (!data)
    return (
      <div className="modal-loading">
        <span className="spinner" /> Memuat catatan servis
      </div>
    );
  const s = data.request,
    latest = data.quotes?.[0],
    technician =
      ['technician_internal', 'technician_partner'].some((r) => user?.roles?.includes(r)) &&
      String(s.technicianId) === user?.id,
    customer = String(s.customerId) === user?.id;
  return (
    <div className="service-detail-modal">
      <button className="modal-x" onClick={onClose}>
        <X size={18} />
      </button>
      <div className="detail-topline">
        <span className="tiny-label">TIKET SERVIS · #{String(s._id).slice(-6).toUpperCase()}</span>
        <span className={`status-pill status-${s.status}`}>{statuses[s.status]}</span>
      </div>
      <h2>
        {s.device?.brand} {s.device?.model}
      </h2>
      <p>
        {s.category} <i>·</i> {methods[s.method]}
      </p>
      <div className="detail-tabs">
        <button className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>
          Ringkasan
        </button>
        <button className={tab === 'quotes' ? 'active' : ''} onClick={() => setTab('quotes')}>
          Penawaran ({data.quotes.length})
        </button>
        <button className={tab === 'messages' ? 'active' : ''} onClick={() => setTab('messages')}>
          Pesan ({data.messages.length})
        </button>
        <button className={tab === 'history' ? 'active' : ''} onClick={() => setTab('history')}>
          Riwayat
        </button>
        {customer && s.status === 'delivered' && (
          <button className={tab === 'review' ? 'active' : ''} onClick={() => setTab('review')}>
            Ulasan
          </button>
        )}
      </div>
      {tab === 'overview' && (
        <div className="detail-body">
          <div className="detail-description">
            <b>Keluhan</b>
            <p>{s.complaint}</p>
            {s.media?.length > 0 && (
              <div className="service-media-gallery">
                {s.media.map((src, index) => (
                  <img key={index} src={src} alt={`Foto perangkat ${index + 1}`} />
                ))}
              </div>
            )}
            <b>Diagnosis awal berbantuan AI</b>
            <div className={`ai-report ${s.diagnosis?.safetyFlag ? 'safety-report' : ''}`}>
              <Sparkles size={16} />
              <span>
                {s.diagnosis?.summary}
                <small>{s.diagnosis?.disclaimer}</small>
              </span>
            </div>
            <div className="service-timeline">
              <b>Proses servis</b>
              {[
                'requested',
                'confirmed',
                'diagnosing',
                'awaiting_approval',
                'approved',
                'in_progress',
                'quality_check',
                'completed',
                'delivered',
              ].map((st, i) => (
                <div
                  className={`timeline-row ${s.status === st ? 'current' : data.activity.some((a) => a.event === st) ? 'done' : ''}`}
                  key={st}
                >
                  <span>{i + 1}</span>
                  <b>{statuses[st]}</b>
                </div>
              ))}
            </div>
          </div>
          <aside className="detail-side-card">
            <span className="tiny-label">PERANGKAT ANDA</span>
            <p>
              {s.device?.type} <i>·</i> Tiket {String(s._id).slice(-6).toUpperCase()}
            </p>
            <span className="tiny-label">TEKNISI</span>
            <p>{s.technician?.name || 'Mencari teknisi'}</p>
            <span className="tiny-label">BIAYA DIAGNOSIS</span>
            <p>{s.currentQuoteId ? money(latest?.diagnosisFee) : 'Belum ditetapkan'}</p>
            {latest && (
              <>
                <span className="tiny-label">TOTAL PENAWARAN</span>
                <p>
                  <b>{money(latest.total)}</b>
                </p>
              </>
            )}
            <span className="tiny-label">PERSYETUJUAN</span>
            <p>{s.quoteApproved ? 'Telah disetujui' : 'Pekerjaan berbayar belum diizinkan'}</p>
          </aside>
        </div>
      )}
      {tab === 'quotes' && (
        <div className="detail-body quote-body">
          {data.quotes.map((q) => (
            <div className="quote-card" key={q._id}>
              <div className="quote-card-top">
                <span>
                  <b>Penawaran revisi {q.revision}</b>
                  <small>{new Date(q.createdAt).toLocaleString('id-ID')}</small>
                </span>
                <span className={`status-pill status-${q.status}`}>
                  {q.status === 'pending'
                    ? 'Menunggu keputusan'
                    : q.status === 'approved'
                      ? 'Disetujui'
                      : 'Ditolak'}
                </span>
              </div>
              <p>{q.diagnosis}</p>
              <div className="quote-items">
                {q.items.map((i, n) => (
                  <div key={n}>
                    <span>{i.description}</span>
                    <b>{money(i.amount)}</b>
                  </div>
                ))}
              </div>
              <div className="quote-fees">
                <span>Diagnosis · {money(q.diagnosisFee)}</span>
                <span>Kunjungan · {money(q.visitFee)}</span>
                <span>Penjemputan · {money(q.pickupFee)}</span>
              </div>
              <div className="quote-total">
                <span>Total biaya yang diajukan</span>
                <b>{money(q.total)}</b>
              </div>
              <small>
                Garansi snapshot: {q.warrantyDays} hari · {q.warrantyTerms}
              </small>
              {customer && q.status === 'pending' && (
                <div className="quote-actions">
                  <button className="button button-dark" onClick={() => decision(q._id, 'approve')}>
                    Setujui & lanjutkan <Check size={14} />
                  </button>
                  <button className="button button-cream" onClick={() => decision(q._id, 'reject')}>
                    Tolak penawaran
                  </button>
                </div>
              )}
            </div>
          ))}
          {!data.quotes.length && (
            <Empty
              icon={FileCheck2}
              title="Belum ada penawaran"
              text="Teknisi mengirimkan rincian biaya setelah diagnosis perangkat."
            />
          )}
          {technician && (
            <form className="quote-create-form" onSubmit={sendQuote}>
              <b>Kirim penawaran terperinci</b>
              <Field
                label="Ringkasan diagnosis"
                value={quote.diagnosis}
                onChange={(v) => setQuote({ ...quote, diagnosis: v })}
                required
              />
              <div className="form-row">
                <Field
                  label="Biaya diagnosis (Rp)"
                  type="number"
                  value={quote.diagnosisFee}
                  onChange={(v) => setQuote({ ...quote, diagnosisFee: v })}
                />
                <Field
                  label="Biaya kunjungan (Rp)"
                  type="number"
                  value={quote.visitFee}
                  onChange={(v) => setQuote({ ...quote, visitFee: v })}
                />
              </div>
              <div className="form-row">
                <Field
                  label="Biaya penjemputan (Rp)"
                  type="number"
                  value={quote.pickupFee}
                  onChange={(v) => setQuote({ ...quote, pickupFee: v })}
                />
                <Field
                  label="Komponen & pengerjaan (Rp)"
                  type="number"
                  value={quote.items[0].amount}
                  onChange={(v) =>
                    setQuote({
                      ...quote,
                      items: [{ description: quote.items[0].description, amount: v }],
                    })
                  }
                />
              </div>
              <Field
                label="Garansi (hari)"
                type="number"
                value={quote.warrantyDays}
                onChange={(v) => setQuote({ ...quote, warrantyDays: v })}
              />
              <Field
                label="Ketentuan garansi"
                value={quote.warrantyTerms}
                onChange={(v) => setQuote({ ...quote, warrantyTerms: v })}
              />
              <button className="button button-dark">
                Kirim penawaran <ArrowRight size={15} />
              </button>
            </form>
          )}
        </div>
      )}
      {tab === 'messages' && (
        <div className="chat-panel">
          {data.messages.map((m) => (
            <div
              key={m._id}
              className={`chat-message ${String(m.userId) === user?.id ? 'mine' : ''}`}
            >
              <span>{m.text}</span>
              <small>{new Date(m.createdAt).toLocaleString('id-ID')}</small>
            </div>
          ))}
          {!data.messages.length && (
            <Empty
              icon={MessageCircle}
              title="Percakapan dimulai di sini"
              text="Pesan terkait servis tersimpan bersama tiket Anda."
            />
          )}
          <form onSubmit={sendMessage} className="chat-compose">
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tulis pesan tentang servis ini..."
            />
            <button aria-label="Kirim pesan">
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
      {tab === 'history' && (
        <div className="activity-list">
          {[...data.activity].reverse().map((a, i) => (
            <div key={i}>
              <span>
                <Check size={13} />
              </span>
              <div>
                <b>{statuses[a.event] || a.event}</b>
                <small>
                  {a.note} · {new Date(a.at).toLocaleString('id-ID')}
                </small>
              </div>
            </div>
          ))}
        </div>
      )}
      {tab === 'review' && customer && s.status === 'delivered' && (
        <div className="detail-body quote-body">
          {data.review ? (
            <div className="quote-card">
              <b>Ulasan Anda · {'★'.repeat(data.review.rating)}</b>
              <p>{data.review.review}</p>
              <small>{new Date(data.review.createdAt).toLocaleString('id-ID')}</small>
            </div>
          ) : (
            <form className="quote-create-form" onSubmit={sendReview}>
              <b>Bagaimana pengalaman servis Anda?</b>
              <Field label="Penilaian" value={reviewRating} onChange={setReviewRating}>
                <select value={reviewRating} onChange={(e) => setReviewRating(e.target.value)}>
                  <option value="5">5 · Sangat puas</option>
                  <option value="4">4 · Puas</option>
                  <option value="3">3 · Cukup</option>
                  <option value="2">2 · Kurang puas</option>
                  <option value="1">1 · Tidak puas</option>
                </select>
              </Field>
              <Field label="Ceritakan pengalaman Anda" value={reviewText} onChange={setReviewText}>
                <textarea
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  required
                  minLength={10}
                  maxLength={1000}
                  rows={4}
                  placeholder="Apa yang sudah berjalan baik atau perlu diperbaiki?"
                />
              </Field>
              <button className="button button-dark" disabled={reviewBusy}>
                {reviewBusy ? 'Menyimpan…' : 'Kirim ulasan'} <Star size={14} />
              </button>
            </form>
          )}
        </div>
      )}
      <div className="detail-bottom-actions">
        {customer && s.status === 'awaiting_approval' && (
          <button className="button button-dark" onClick={() => setTab('quotes')}>
            Tinjau penawaran <ArrowRight size={14} />
          </button>
        )}
        {technician && s.status === 'requested' && (
          <button
            className="button button-dark"
            onClick={async () => {
              try {
                await apiCall(`/services/${id}/assign`, { method: 'POST', body: {} });
                await load();
                await refresh();
                notify('Anda menerima tiket.');
              } catch (e) {
                notify(e.message);
              }
            }}
          >
            Terima tugas <Check size={14} />
          </button>
        )}
        {technician && s.status === 'confirmed' && (
          <button className="button button-cream" onClick={() => status('diagnosing')}>
            Mulai diagnosis <ArrowRight size={14} />
          </button>
        )}
        {technician && s.status === 'approved' && (
          <button className="button button-dark" onClick={() => status('in_progress')}>
            Mulai perbaikan <Wrench size={14} />
          </button>
        )}
        {technician && s.status === 'in_progress' && (
          <button className="button button-dark" onClick={() => status('quality_check')}>
            Pemeriksaan kualitas <Check size={14} />
          </button>
        )}
        {technician && s.status === 'quality_check' && (
          <button className="button button-dark" onClick={() => status('completed')}>
            Tandai selesai <Check size={14} />
          </button>
        )}
        {technician && s.status === 'completed' && (
          <button className="button button-dark" onClick={() => status('delivered')}>
            Perangkat diserahkan <Check size={14} />
          </button>
        )}
        {customer && ['requested', 'confirmed'].includes(s.status) && (
          <button className="button button-cream" onClick={() => status('cancelled')}>
            Batalkan permintaan
          </button>
        )}
        {customer && s.status === 'delivered' && data.warranty && (
          <button
            className="button button-cream"
            onClick={async () => {
              const description = prompt('Jelaskan masalah garansi (minimal 10 karakter)');
              if (!description) return;
              try {
                await apiCall(`/services/${id}/warranty-claims`, {
                  method: 'POST',
                  body: { description },
                });
                await load();
                notify('Klaim garansi dikirim.');
              } catch (e) {
                notify(e.message);
              }
            }}
          >
            Ajukan klaim garansi
          </button>
        )}
      </div>
    </div>
  );
}

function OrdersPage({ user, orders, apiCall, refresh, onLogin, onDetail }) {
  const [busy, setBusy] = useState('');
  if (!user)
    return (
      <div className="inner-page">
        <PageTitle
          kicker="PESANAN ANDA"
          title={
            <>
              Setiap pesanan.
              <br />
              <em>Terpantau sampai tiba.</em>
            </>
          }
          description="Masuk untuk melihat status pembayaran, seller, dan pelacakan pengiriman."
        />
        <button className="button button-dark" onClick={onLogin}>
          Masuk ke akun <ArrowRight size={15} />
        </button>
      </div>
    );
  async function pay(id) {
    setBusy(id);
    try {
      await apiCall(`/orders/${id}/pay`, { method: 'POST', body: {} });
      await refresh();
    } catch (e) {
      alert(e.message);
    } finally {
      setBusy('');
    }
  }
  return (
    <div className="inner-page orders-page">
      <PageTitle
        kicker="RIWAYAT PESANAN"
        title={
          <>
            Semua berjalan
            <br />
            <em>setransparan mungkin.</em>
          </>
        }
        description="Status pembayaran dan pengiriman tersimpan bersama setiap pesanan Anda."
      />
      <div className="orders-list">
        {orders.length ? (
          orders.map((o) => (
            <article className="order-card" key={o._id}>
              <div className="order-card-header">
                <div>
                  <span className="tiny-label">
                    PESANAN #{String(o._id).slice(-6).toUpperCase()}
                  </span>
                  <small>
                    {new Date(o.createdAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </small>
                </div>
                <div>
                  <span
                    className={`status-pill ${o.paymentStatus === 'paid' ? 'status-delivered' : 'status-awaiting_approval'}`}
                  >
                    {paymentLabels[o.paymentStatus]}
                  </span>
                </div>
              </div>
              <div className="order-items-preview">
                {o.items.map((i) => (
                  <div key={i.productId}>
                    <span>📦</span>
                    <b>{i.name}</b>
                    <small>× {i.quantity}</small>
                  </div>
                ))}
              </div>
              <div className="order-card-footer">
                <span>
                  <Truck size={16} /> {o.shipping?.carrier} <i>·</i>{' '}
                  {statuses[o.status] || o.status}
                </span>
                <b>{money(o.total)}</b>
              </div>
              {o.paymentStatus === 'pending' && String(o.userId) === user.id && (
                <button
                  className="button button-dark"
                  disabled={busy === o._id}
                  onClick={() => pay(o._id)}
                >
                  {busy === o._id ? 'Memproses...' : 'Bayar dengan sandbox'}{' '}
                  <ArrowRight size={14} />
                </button>
              )}
              <button className="text-link" onClick={() => onDetail(o)}>
                Lihat detail <ArrowRight size={14} />
              </button>
            </article>
          ))
        ) : (
          <Empty
            icon={ShoppingBag}
            title="Belum ada pesanan"
            text="Pilihan perangkat dan aksesori lokal menunggu Anda di toko."
          />
        )}
      </div>
    </div>
  );
}

function OrderDetail({ order: o, apiCall, refresh, user, onClose, notify }) {
  const [ship, setShip] = useState(null),
    [messages, setMessages] = useState([]),
    [returns, setReturns] = useState([]),
    [text, setText] = useState(''),
    [tracking, setTracking] = useState(''),
    [note, setNote] = useState(''),
    [status, setStatus] = useState('in_transit');
  const isSeller = o.items?.some((i) => String(i.sellerId) === user?.id),
    isBuyer = String(o.userId) === user?.id,
    returnRows = returns.filter((row) => String(row.orderId) === o._id);
  const canReview = isBuyer && o.paymentStatus === 'paid' && ship?.status === 'delivered';
  async function syncAutomaticShipment() {
    try {
      const updated = await apiCall(`/shipments/${ship._id}/sync`, { method: 'POST', body: {} });
      setShip(updated);
      await refresh();
      notify('Status logistik simulasi diperbarui.');
    } catch (error) {
      notify(error.message);
    }
  }
  const loadReturns = useCallback(
    () =>
      apiCall('/returns')
        .then(setReturns)
        .catch(() => setReturns([])),
    [apiCall]
  );
  useEffect(() => {
    Promise.all([
      apiCall('/shipments'),
      apiCall(`/orders/${o._id}/messages`).catch(() => []),
      apiCall('/returns').catch(() => []),
    ]).then(([shipments, chat, returnData]) => {
      setShip(shipments.find((s) => String(s.orderId) === o._id) || null);
      setMessages(chat);
      setReturns(returnData);
    });
  }, [apiCall, o._id]);
  async function updateShipment(e) {
    e.preventDefault();
    try {
      const x = await apiCall(`/shipments/${ship._id}`, {
        method: 'PATCH',
        body: { status, trackingNumber: tracking || undefined, note },
      });
      setShip(x);
      await refresh();
      notify('Pelacakan pengiriman diperbarui.');
    } catch (error) {
      notify(error.message);
    }
  }
  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    try {
      const message = await apiCall(`/orders/${o._id}/messages`, {
        method: 'POST',
        body: { text },
      });
      setMessages([...messages, message]);
      setText('');
    } catch (error) {
      notify(error.message);
    }
  }
  async function reviewProduct(item) {
    const score = Number(prompt('Beri rating 1 sampai 5'));
    if (!Number.isInteger(score) || score < 1 || score > 5) return;
    const review = prompt('Tulis ulasan (minimal 5 karakter)');
    if (!review?.trim()) return;
    try {
      await apiCall(`/orders/${o._id}/reviews`, {
        method: 'POST',
        body: { productId: item.productId, rating: score, review },
      });
      notify('Ulasan terkirim.');
    } catch (error) {
      notify(error.message);
    }
  }
  async function requestReturn(item) {
    const quantity = Number(
      prompt(`Jumlah yang ingin diretur (maksimal ${item.quantity})`, String(item.quantity))
    );
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > item.quantity) return;
    const reason = prompt('Jelaskan alasan retur (minimal 10 karakter)');
    if (!reason?.trim()) return;
    try {
      await apiCall(`/orders/${o._id}/returns`, {
        method: 'POST',
        body: { productId: item.productId, quantity, reason },
      });
      notify('Permintaan retur dikirim ke seller.');
      await loadReturns();
    } catch (error) {
      notify(error.message);
    }
  }
  async function decideReturn(row, decision) {
    const reason = prompt(
      decision === 'approved' ? 'Catatan persetujuan retur' : 'Alasan penolakan retur'
    );
    if (!reason?.trim()) return;
    try {
      await apiCall(`/returns/${row._id}`, { method: 'PATCH', body: { decision, reason } });
      notify('Permintaan retur diperbarui.');
      await loadReturns();
    } catch (error) {
      notify(error.message);
    }
  }
  return (
    <div className="order-detail-modal">
      <button className="modal-x" onClick={onClose}>
        <X size={18} />
      </button>
      <span className="tiny-label">PESANAN #{String(o._id).slice(-6).toUpperCase()}</span>
      <h2>Detail pesanan</h2>
      <p>{new Date(o.createdAt).toLocaleString('id-ID')}</p>
      <div className="order-detail-products">
        {o.items?.map((item) => (
          <div key={item.productId}>
            <span>📦</span>
            <b>{item.name}</b>
            <small>
              {item.quantity} × {money(item.unitPrice)}
            </small>
            {canReview && (
              <button className="auth-back-link" onClick={() => reviewProduct(item)}>
                Beri ulasan
              </button>
            )}
            {canReview && (
              <button className="auth-back-link" onClick={() => requestReturn(item)}>
                Ajukan retur
              </button>
            )}
          </div>
        ))}
      </div>
      <div className="order-detail-total">
        <span>Subtotal</span>
        <b>{money(o.subtotal)}</b>
      </div>
      <div className="order-detail-total">
        <span>Pengiriman · {o.shipping?.carrier}</span>
        <b>{money(o.shippingCostSnapshot)}</b>
      </div>
      <div className="order-detail-total total">
        <span>Total</span>
        <b>{money(o.total)}</b>
      </div>
      <div className="tracking-card">
        <div className="tracking-title">
          <Truck size={18} />
          <span>
            <b>{ship?.carrier || o.shipping?.carrier}</b>
            <small>
              {ship?.trackingNumber || 'Nomor resi belum tersedia'} ·{' '}
              {statuses[ship?.status] || ship?.status}
            </small>
          </span>
          <span className={`status-pill status-${ship?.status}`}>
            {ship?.method === 'automatic' ? 'OTOMATIS' : 'MANUAL'}
          </span>
        </div>
        {ship?.tracking?.map((event, i) => (
          <div className="tracking-event" key={i}>
            <span />
            <b>{statuses[event.status] || event.status}</b>
            <small>
              {event.note} · {new Date(event.at).toLocaleString('id-ID')}
            </small>
          </div>
        ))}
      </div>
      {isSeller &&
        ship?.method === 'automatic' &&
        ['picked_up', 'in_transit'].includes(ship.status) && (
          <button className="button button-cream button-full" onClick={syncAutomaticShipment}>
            Sinkronkan status logistik simulasi <Truck size={15} />
          </button>
        )}
      {returnRows.length > 0 && (
        <div className="order-chat">
          <b>Permintaan retur</b>
          {returnRows.map((row) => (
            <div className="order-chat-message" key={row._id}>
              <span>
                {o.items.find((item) => String(item.productId) === String(row.productId))?.name} ·{' '}
                {row.quantity} unit — {row.reason}
              </span>
              <small>
                <span className={`status-pill status-${row.status}`}>
                  {{ requested: 'Menunggu tinjauan', approved: 'Disetujui', rejected: 'Ditolak' }[row.status]}
                </span>
                {row.decisionReason && ` · ${row.decisionReason}`}
              </small>
              {isSeller && row.status === 'requested' && (
                <div>
                  <button className="approve-button" onClick={() => decideReturn(row, 'approved')}>
                    Setujui
                  </button>{' '}
                  <button className="reject-button" onClick={() => decideReturn(row, 'rejected')}>
                    Tolak
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {isSeller && ship?.method === 'manual' && (
        <form className="seller-tracking-form" onSubmit={updateShipment}>
          <b>Perbarui pengiriman manual</b>
          <div className="form-row">
            <Field label="Status" value={status} onChange={setStatus}>
              <select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="awaiting_seller">Menunggu seller</option>
                <option value="picked_up">Dijemput kurir</option>
                <option value="in_transit">Dalam perjalanan</option>
                <option value="delivered">Tiba di pembeli</option>
                <option value="exception">Ada kendala</option>
              </select>
            </Field>
            <Field
              label="Nomor resi (opsional)"
              value={tracking}
              onChange={setTracking}
              placeholder="Nomor resi"
              maxLength={100}
            />
          </div>
          <Field
            label="Catatan untuk pembeli"
            value={note}
            onChange={setNote}
            placeholder="Contoh: Paket sudah diserahkan ke kurir."
            maxLength={300}
          />
          <button className="button button-dark">
            Simpan pembaruan <ArrowRight size={14} />
          </button>
        </form>
      )}
      {o.paymentStatus === 'pending' && isBuyer && (
        <button
          className="button button-dark button-full"
          onClick={async () => {
            try {
              await apiCall(`/orders/${o._id}/pay`, { method: 'POST', body: {} });
              await refresh();
              notify('Pembayaran sandbox berhasil.');
            } catch (error) {
              notify(error.message);
            }
          }}
        >
          Bayar dengan sandbox <CreditCard size={15} />
        </button>
      )}
      <div className="order-chat">
        <b>Pesan terkait pesanan</b>
        {messages.map((message) => (
          <div className="order-chat-message" key={message._id}>
            <span>{message.text}</span>
            <small>{new Date(message.createdAt).toLocaleString('id-ID')}</small>
          </div>
        ))}
        <form onSubmit={send}>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Tulis pesan untuk pembeli / seller..."
          />
          <button>
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}
function NotificationPage({ notifications, onBack }) {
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

function DevicePage({ user, apiCall, notify, onLogin, onNewService }) {
  const [devices, setDevices] = useState([]),
    [form, setForm] = useState({ brand: '', model: '', type: 'Phone', assetTag: '' }),
    [loading, setLoading] = useState(false),
    [error, setError] = useState('');
  const load = useCallback(
    () =>
      apiCall('/business/devices')
        .then(setDevices)
        .catch((e) => setError(e.message)),
    [apiCall]
  );
  useEffect(() => {
    if (user) load();
  }, [user, load]);
  async function create(e) {
    e.preventDefault();
    setLoading(true);
    try {
      await apiCall('/business/devices', { method: 'POST', body: form });
      setForm({ brand: '', model: '', type: 'Phone', assetTag: '' });
      await load();
    } catch (e2) {
      setError(e2.message);
    } finally {
      setLoading(false);
    }
  }
  if (!user)
    return (
      <div className="inner-page">
        <PageTitle
          kicker="INVENTARIS BISNIS"
          title={
            <>
              Semua perangkat.
              <br />
              <em>Satu kendali.</em>
            </>
          }
          description="Masuk menggunakan akun bisnis untuk mencatat perangkat milik tim."
        />
        <button className="button button-dark" onClick={onLogin}>
          Masuk ke akun <ArrowRight size={15} />
        </button>
      </div>
    );
  return (
    <div className="inner-page devices-page">
      <PageTitle
        kicker="INVENTARIS PERUSAHAAN"
        title={
          <>
            Perangkat dalam
            <br />
            <em>perhatian Anda.</em>
          </>
        }
        description="Catat aset perusahaan dengan detail yang aman, kemudian minta servis untuk satu atau beberapa perangkat sekaligus."
      />
      <div className="business-inventory-summary">
        <span>
          <BriefcaseBusiness size={20} />
        </span>
        <div>
          <b>Inventaris MejaServis Business</b>
          <small>{devices.length} perangkat tercatat · Data tersimpan dalam akun organisasi</small>
        </div>
        <span className="business-secure">
          <ShieldCheck size={14} /> Aman & pribadi
        </span>
      </div>
      <form className="form-card device-create-form" onSubmit={create}>
        <div className="form-heading">
          <span>+</span>
          <div>
            <h3>Catat perangkat perusahaan</h3>
            <p>Nomor seri opsional. Cukup tambahkan empat digit terakhir bila diperlukan.</p>
          </div>
        </div>
        <div className="form-row">
          <Field
            label="Merek"
            value={form.brand}
            onChange={(v) => setForm({ ...form, brand: v })}
            placeholder="Lenovo"
            required
            maxLength={50}
          />
          <Field
            label="Model"
            value={form.model}
            onChange={(v) => setForm({ ...form, model: v })}
            placeholder="ThinkPad T14"
            required
            maxLength={80}
          />
        </div>
        <div className="form-row">
          <Field label="Jenis" value={form.type} onChange={(v) => setForm({ ...form, type: v })}>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option>Phone</option>
              <option>Laptop</option>
              <option>Tablet</option>
              <option>Other</option>
            </select>
          </Field>
          <Field
            label="Kode aset internal"
            value={form.assetTag}
            onChange={(v) => setForm({ ...form, assetTag: v })}
            placeholder="OPS-001"
            maxLength={80}
          />
        </div>
        <button className="button button-dark" disabled={loading}>
          {loading ? 'Menyimpan...' : 'Tambah ke inventaris'} <Plus size={15} />
        </button>
      </form>
      {error && <p className="form-error">{error}</p>}
      <div className="devices-grid">
        {devices.map((d) => (
          <article className="device-card" key={d._id}>
            <span>
              <BriefcaseBusiness size={20} />
            </span>
            <small>{d.assetTag || d.type}</small>
            <h3>
              {d.brand} {d.model}
            </h3>
            <p>
              {d.type} <i>·</i> Ditambahkan {new Date(d.createdAt).toLocaleDateString('id-ID')}
            </p>
            <button onClick={() => onNewService(d)}>
              Minta servis perangkat ini <ArrowRight size={14} />
            </button>
          </article>
        ))}
        {!devices.length && (
          <Empty
            icon={Box}
            title="Belum ada perangkat"
            text="Mulai dengan menambahkan aset perusahaan pertama Anda."
          />
        )}
      </div>
      {user?.roles?.includes('business') && <BusinessTeamPanel apiCall={apiCall} notify={notify} />}
    </div>
  );
}

function BusinessTeamPanel({ apiCall, notify }) {
  const [data, setData] = useState(null),
    [report, setReport] = useState(null),
    [email, setEmail] = useState(''),
    [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const [team, summary] = await Promise.all([
        apiCall('/business/members'),
        apiCall('/business/report'),
      ]);
      setData(team);
      setReport(summary);
      setError('');
    } catch (e) {
      setError(e.message);
    }
  }, [apiCall]);
  useEffect(() => {
    load();
  }, [load]);
  async function addMember(e) {
    e.preventDefault();
    try {
      await apiCall('/business/members', { method: 'POST', body: { email } });
      setEmail('');
      notify('Anggota ditambahkan ke organisasi.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
  async function removeMember(member) {
    if (!confirm(`Hapus ${member.name} dari organisasi?`)) return;
    try {
      await apiCall(`/business/members/${member._id}`, { method: 'DELETE' });
      notify('Anggota dihapus.');
      await load();
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <section className="business-team-panel">
      <div className="business-team-head">
        <span className="tiny-label">ORGANISASI & LAPORAN</span>
        <h3>Tim dan biaya servis</h3>
        <p>
          {data?.business?.name || 'Organisasi Anda'} · Ringkasan inventaris dan pekerjaan yang
          sudah disetujui.
        </p>
      </div>
      {error && <p className="form-error">{error}</p>}
      <div className="business-report-stats">
        <div>
          <small>PERANGKAT</small>
          <b>{report?.deviceCount ?? '—'}</b>
        </div>
        <div>
          <small>TIKET SERVIS</small>
          <b>{report?.requestCount ?? '—'}</b>
        </div>
        <div>
          <small>BIAYA DISETUJUI</small>
          <b>{money(report?.approvedSpend)}</b>
        </div>
      </div>
      <div className="business-team-columns">
        <div>
          <b>Anggota organisasi</b>
          {data?.members?.map((member) => (
            <div className="business-member-row" key={member._id}>
              <span>{member.name}</span>
              <small>{displayEmail(member.email)}</small>
              {data.canManage && String(member._id) !== String(data.business.ownerId) && (
                <button onClick={() => removeMember(member)}>Hapus</button>
              )}
            </div>
          ))}
          {data?.canManage && (
            <form className="business-member-form" onSubmit={addMember}>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email akun bisnis yang sudah disetujui"
                required
              />
              <button className="button button-dark">Tambah anggota</button>
            </form>
          )}
        </div>
        <div>
          <b>Riwayat biaya</b>
          {report?.requests?.slice(0, 8).map((row) => (
            <div className="business-member-row" key={row.id}>
              <span>
                {row.device?.brand} {row.device?.model}
              </span>
              <small>
                {row.category} · {statuses[row.status]} · {money(row.approvedQuoteTotal)}
              </small>
            </div>
          ))}
          {!report?.requests?.length && (
            <small>Permintaan servis perusahaan akan muncul di sini.</small>
          )}
        </div>
      </div>
    </section>
  );
}
function AdminPage({ user, apiCall, notify }) {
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

function AdminServiceAssignments({ requests, technicians, onAssign }) {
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

function AdminSellerVerification({ apiCall, notify }) {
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
function AdminTechnicianVerification({ apiCall, notify }) {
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
function AdminWarrantyClaims({ apiCall, notify }) {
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
function AdminApplications({ items, onDecision }) {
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
function AdminDisputes({ items, onResolve }) {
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
function AdminServiceCategories({ apiCall, notify }) {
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
function CategoryEditor({ category, onSave }) {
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

function AdminPayments({ items, apiCall, notify, onChanged }) {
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

function AdminUsers({ items, apiCall, notify, onChanged }) {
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
function AdminSettings({ value, onChange, onSubmit }) {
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
function AdminAudit({ items }) {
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

function WarrantyPage({ user, apiCall, onLogin }) {
  const [claims, setClaims] = useState([]),
    [error, setError] = useState('');
  useEffect(() => {
    if (user)
      apiCall('/services')
        .then((rows) =>
          Promise.all(
            // Garansi baru terbit setelah perangkat diserahkan.
            rows.filter((s) => ['delivered', 'disputed'].includes(s.status)).map(async (s) => {
              const d = await apiCall(`/services/${s._id}`);
              return { service: s, ...d };
            })
          )
        )
        .then(setClaims)
        .catch((e) => setError(e.message));
  }, [apiCall, user]);
  if (!user)
    return (
      <div className="inner-page">
        <PageTitle
          kicker="GARANSI MEJASERVIS"
          title={
            <>
              Dukungan yang tetap
              <br />
              <em>menyertai setelah servis.</em>
            </>
          }
          description="Masuk untuk melihat sertifikat garansi digital dan riwayat klaim Anda."
        />
        <button className="button button-dark" onClick={onLogin}>
          Masuk ke akun <ArrowRight size={15} />
        </button>
      </div>
    );
  const warranties = claims.filter((x) => x.warranty);
  return (
    <div className="inner-page warranty-page">
      <PageTitle
        kicker="GARANSI & KLAIM"
        title={
          <>
            Layanan selesai.
            <br />
            <em>Perhatian tetap berlanjut.</em>
          </>
        }
        description="Sertifikat digital menyimpan masa berlaku dan ketentuan garansi yang disetujui untuk setiap transaksi."
      />
      {error && <p className="form-error">{error}</p>}
      <div className="warranty-list">
        {warranties.map((x) => (
          <article className="warranty-card" key={x._id}>
            <div className="warranty-card-head">
              <span>
                <ShieldCheck size={22} />
              </span>
              <span className="tiny-label">SERTIFIKAT GARANSI DIGITAL</span>
              <span className="status-pill status-delivered">AKTIF</span>
            </div>
            <h3>
              {x.request.device?.brand} {x.request.device?.model}
            </h3>
            <p>
              {x.request.category} <i>·</i> Servis selesai{' '}
              {new Date(x.warranty.issuedAt).toLocaleDateString('id-ID')}
            </p>
            <div className="warranty-card-details">
              <div>
                <small>BERLAKU SAMPAI</small>
                <b>
                  {new Date(x.warranty.expiresAt).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </b>
              </div>
              <div>
                <small>DURASI SNAPSHOT</small>
                <b>{x.warranty.daysSnapshot} hari</b>
              </div>
            </div>
            <div className="warranty-terms">{x.warranty.termsSnapshot}</div>
            <button
              className="button button-cream"
              onClick={async () => {
                const description = prompt(
                  'Jelaskan masalah yang ingin diklaim (minimal 10 karakter)'
                );
                if (!description) return;
                try {
                  await apiCall(`/services/${x._id}/warranty-claims`, {
                    method: 'POST',
                    body: { description },
                  });
                  alert('Klaim garansi dikirim untuk ditinjau.');
                } catch (e) {
                  alert(e.message);
                }
              }}
            >
              Ajukan klaim garansi <ArrowRight size={14} />
            </button>
            {x.claims?.map((c) => (
              <div className="claim-history" key={c._id}>
                <span className={`status-pill status-${c.status}`}>{c.status}</span>
                <span>{c.description}</span>
              </div>
            ))}
          </article>
        ))}
        {!warranties.length && (
          <Empty
            icon={ShieldCheck}
            title="Sertifikat akan muncul setelah servis selesai"
            text="Ketentuan garansi dan masa berlaku dicatat sebagai snapshot saat Anda menyetujui penawaran."
          />
        )}
      </div>
    </div>
  );
}

function ApplyModal({ role, onClose, apiCall, notify }) {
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
function PrefillModal({ device, onClose }) {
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

export default App;
