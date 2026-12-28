import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { Menu } from 'lucide-react';
import { Bell, ShoppingCart } from './icons.jsx';
import { API, attempt, demoAccounts, initials, pageFromHash, readSession } from './lib.js';
import {
  AskHost,
  BrandLockup,
  Empty,
  ErrorBoundary,
  Loading,
  LoginGate,
  Modal,
  StoreContext,
  Toast,
  isAdminRole,
} from './ui.jsx';
import { StoreHome } from './pages/Home.jsx';
import { Landing } from './pages/Landing.jsx';
import { AuthModal } from './pages/Auth.jsx';
import { InfoPage } from './pages/Info.jsx';
import { StatusPage } from './pages/Status.jsx';
import { ServicesPage, ServiceDetail, WarrantyPage } from './pages/Services.jsx';
import { CartPage, CheckoutModal, Marketplace, OrderDetail, OrdersPage, ProductModal } from './pages/Shop.jsx';
import AssistantChat from './AssistantChat.jsx';
import './assistant-chat.css';

const pick = (load, name) => lazy(() => load().then((module) => ({ default: module[name] })));
const Dashboard = pick(() => import('./pages/Dashboard.jsx'), 'Dashboard');
const NotificationPage = pick(() => import('./pages/Dashboard.jsx'), 'NotificationPage');
const ApplyModal = pick(() => import('./pages/Dashboard.jsx'), 'ApplyModal');
const SellerProducts = pick(() => import('./pages/Seller.jsx'), 'SellerProducts');
const DevicePage = pick(() => import('./pages/Business.jsx'), 'DevicePage');
const loadStorePages = () => import('./pages/Store.jsx');
const IntakePage = pick(loadStorePages, 'IntakePage');
const TicketsPage = pick(loadStorePages, 'TicketsPage');
const StaffPage = pick(loadStorePages, 'StaffPage');
const CashPage = pick(() => import('./pages/Finance.jsx'), 'CashPage');
const PartsPage = pick(() => import('./pages/Finance.jsx'), 'PartsPage');
const SignupForm = pick(() => import('./pages/Platform.jsx'), 'SignupForm');
const RentPage = pick(() => import('./pages/Platform.jsx'), 'RentPage');
const AdminPage = pick(() => import('./pages/Admin.jsx'), 'AdminPage');

const resetToken = window.location.hash.match(/^#reset=([a-f0-9]{64})$/)?.[1];
const gates = {
  dashboard: ['Ruang saya', 'Masuk untuk melihat servis, pesanan, dan garansi Anda.'],
  orders: ['Pesanan', 'Masuk untuk melihat pembayaran dan pengiriman pesanan Anda.'],
  warranty: ['Garansi', 'Masuk untuk melihat garansi dan klaim Anda.'],
  notifications: ['Notifikasi', 'Masuk untuk membaca kabar servis dan pesanan Anda.'],
  products: ['Produk saya', 'Masuk dengan akun penjual untuk mengelola produk.'],
  devices: ['Inventaris', 'Masuk dengan akun bisnis untuk mencatat perangkat tim.'],
  admin: ['Kelola toko', 'Masuk sebagai pemilik atau admin untuk mengelola toko.'],
  intake: ['Terima servis', 'Masuk sebagai pemilik atau karyawan toko.'],
  tickets: ['Daftar servis', 'Masuk sebagai pemilik atau karyawan toko.'],
  staff: ['Karyawan', 'Masuk sebagai pemilik toko.'],
  cash: ['Kas dan laporan', 'Masuk sebagai pemilik atau admin toko.'],
  parts: ['Suku cadang', 'Masuk sebagai pemilik atau admin toko.'],
  rent: ['Tagihan sewa', 'Masuk sebagai pemilik toko.'],
};
const roleNav = (role, { platform, rentStatus, plan } = {}) =>
  platform
    ? []
    : role === 'seller'
    ? [['products', 'Produk saya'], ['orders', 'Pesanan']]
    : role.startsWith('technician')
      ? role === 'technician_internal'
        ? [['intake', 'Terima servis'], ['tickets', 'Daftar servis']]
        : []
      : role === 'business'
        ? [['services', 'Buat servis'], ['devices', 'Inventaris'], ['orders', 'Pesanan']]
        : isAdminRole(role)
          ? [
              ['intake', 'Terima servis'],
              ['tickets', 'Daftar servis'],
              ['products', 'Barang'],
              ['orders', 'Pesanan'],
              ...(plan === 'basic' ? [] : [['parts', 'Suku cadang'], ['cash', 'Kas']]),
              ['staff', 'Karyawan'],
              ['admin', 'Kelola toko'],
              ...(rentStatus && role === 'super_admin' ? [['rent', 'Tagihan sewa']] : []),
            ]
          : [['services', 'Buat servis'], ['orders', 'Pesanan'], ['warranty', 'Garansi']];

function App() {
  const [session, setSession] = useState(readSession);
  const [meta, setMeta] = useState(null);
  const [activePage, setActivePage] = useState(pageFromHash);
  const [products, setProducts] = useState([]);
  const [services, setServices] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState([]);
  const [categories, setCategories] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [toast, setToast] = useState('');
  const [modal, setModal] = useState(resetToken ? { type: 'auth', mode: 'login', resetToken } : null);
  const [loading, setLoading] = useState(true);
  const [apiUp, setApiUp] = useState(true);
  const [adminTab, setAdminTab] = useState('store');
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [prefill, setPrefill] = useState({ id: 0 });
  const user = session?.user;
  const userId = user?.id;
  const role = user?.activeRole || user?.roles?.find((r) => r !== 'customer') || 'customer';
  const store = meta?.store || {};
  const demo = meta?.mode === 'demo';
  const platform = Boolean(meta?.platform);
  const landing = (platform || (!user && !store.storeName)) && activePage === 'home';
  const [section, setSection] = useState('');
  useEffect(() => {
    if (!landing) return;
    // Bagian yang melintasi tengah layar menjadi menu yang disorot.
    const watcher = new IntersectionObserver(
      (entries) =>
        entries.forEach(({ target, isIntersecting }) =>
          setSection((old) => (isIntersecting ? target.id : old === target.id ? '' : old))
        ),
      { rootMargin: '-50% 0px -50% 0px' }
    );
    document.querySelectorAll('.landing section[id]').forEach((el) => watcher.observe(el));
    return () => watcher.disconnect();
  }, [landing, meta]);
  const cartCount = cart.reduce((sum, row) => sum + row.quantity, 0);
  const unread = notifications.filter((n) => !n.read).length;
  const notify = useCallback((message) => setToast(message), []);
  const login = () => setModal({ type: 'auth', mode: 'login' });
  const closeModal = () => setModal(null);

  function updateSession(value) {
    setSession(value);
    if (value) localStorage.setItem('techcare-session', JSON.stringify(value));
    else {
      localStorage.removeItem('techcare-session');
      setServices([]);
      setOrders([]);
      setCart([]);
      setNotifications([]);
    }
  }
  const apiCall = useCallback(
    async (path, options = {}) => {
      const response = await fetch(`${API}${path}`, {
        ...options,
        cache: 'no-store',
        credentials: 'include',
        headers: options.body ? { 'Content-Type': 'application/json' } : {},
        body: options.body ? JSON.stringify(options.body) : undefined,
      }).catch(() => {
        throw new Error('Tidak dapat terhubung. Periksa internet Anda lalu coba lagi.');
      });
      const data = response.status === 204 ? null : await response.json().catch(() => ({}));
      if (response.status === 401 && userId) {
        updateSession(null);
        notify('Sesi berakhir. Silakan masuk kembali.');
      }
      if (!response.ok)
        throw Object.assign(new Error(data?.error || `Permintaan gagal (${response.status}).`), { status: response.status });
      return data;
    },
    [userId, notify]
  );
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [m, p, c, t] = await Promise.all(
        ['/meta', '/products', '/services/categories', '/services/technicians'].map((path) =>
          apiCall(path)
        )
      );
      setMeta(m);
      setProducts(p);
      setCategories(c);
      setTechnicians(t);
      setApiUp(true);
      if (userId) {
        const [s, o, cr, n] = await Promise.all(
          ['/services', '/orders', '/cart', '/notifications'].map((path) => apiCall(path))
        );
        setServices(s);
        setOrders(o);
        setNotifications(n);
        setCart(
          cr
            .map((row) => ({ ...row, product: p.find((item) => item._id === row.productId) }))
            .filter((row) => row.product)
        );
      }
    } catch (error) {
      if (userId) notify(error.message);
      setApiUp(false);
    } finally {
      setLoading(false);
    }
  }, [apiCall, userId, notify]);
  useEffect(() => {
    refresh();
  }, [refresh]);
  useEffect(() => {
    // Akun diganti atau keluar di tab lain: tab ini ikut menyesuaikan.
    const onStorage = (event) => {
      if (event.key === 'techcare-session' && readSession()?.user.id !== userId) window.location.reload();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [userId]);
  useEffect(() => {
    if (resetToken) window.history.replaceState(null, '', '#home');
  }, []);
  useEffect(() => {
    // Iklan di halaman toko penyewa mengarah ke #daftar.
    if (!platform || window.location.hash !== '#daftar') return;
    window.history.replaceState(null, '', '#home');
    setModal({ type: 'signup' });
  }, [platform]);
  useEffect(() => {
    document.title = store.storeName ? `${store.storeName} | Servis HP dan laptop` : 'MejaServis untuk toko servis HP dan laptop';
  }, [store.storeName]);
  useEffect(() => {
    const letters = initials(store.storeName || '');
    if (!store.logoVersion && !letters) return;
    const icon = document.querySelector('link[rel=icon]');
    icon.removeAttribute('type');
    icon.href = store.logoVersion
      ? `${API}/store/logo?v=${store.logoVersion}`
      : `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0a7a4f"/><text x="32" y="43" font-family="sans-serif" font-size="30" font-weight="700" text-anchor="middle" fill="#fff">${letters}</text></svg>`)}`;
  }, [store.logoVersion, store.storeName]);
  useEffect(() => {
    if (!userId) return;
    // Socket.IO ada di alamat yang sama dengan web, kecuali di Vercel yang tidak menjalankannya.
    const realtimeUrl =
      import.meta.env.VITE_REALTIME_URL ||
      (import.meta.env.DEV ? API.replace(/\/api$/, '') : __SOCKET__ ? window.location.origin : '');
    const socket = realtimeUrl && io(realtimeUrl, { withCredentials: true });
    let retry;
    if (socket) {
      socket.on('notification', (message) => {
        setNotifications((old) => [message, ...old]);
        notify(message.text || 'Ada kabar baru.');
      });
      // Server memutus sambungan saat sesi diperbarui; jeda memberi waktu cookie baru tersimpan.
      socket.on('disconnect', (reason) => {
        if (reason === 'io server disconnect') retry = setTimeout(() => socket.connect(), 2000);
      });
    }
    const timer = setInterval(() => {
      if (socket?.connected || document.hidden) return;
      apiCall('/notifications').then(setNotifications, () => {});
    }, 60000);
    return () => {
      clearInterval(timer);
      clearTimeout(retry);
      if (socket) socket.disconnect();
    };
  }, [userId, apiCall, notify]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 5000);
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
    if (!userId || activePage !== 'notifications' || !unread) return;
    apiCall('/notifications/read', { method: 'POST' }).catch(() => {});
    return () => setNotifications((old) => old.map((n) => ({ ...n, read: true })));
  }, [activePage, apiCall, userId, unread]);

  const go = (page, tab) => {
    setAdminTab(tab || 'store');
    if (page !== activePage) window.history.pushState(null, '', `#${page}`);
    setModal(null);
    setActivePage(page);
    window.scrollTo(0, 0);
  };
  const startService = (values) => {
    setPrefill({ id: Date.now(), ...values });
    go('services');
  };
  async function addToCart(product, quantity = 1) {
    if (!user) return login();
    await attempt(
      notify,
      async () => {
        await apiCall('/cart', { method: 'POST', body: { productId: product._id, quantity } });
        await refresh();
      },
      `${product.name} masuk ke keranjang.`
    );
  }
  async function authenticate(payload, mode) {
    if (mode === 'reset')
      return apiCall('/auth/password-reset', { method: 'POST', body: payload });
    if (mode === 'reset-confirm')
      return apiCall('/auth/password-reset/confirm', { method: 'POST', body: payload });
    if (mode === 'register')
      await apiCall('/auth/register', {
        method: 'POST',
        body: { name: payload.name, email: payload.email, password: payload.password, phone: payload.phone },
      });
    const next = await apiCall('/auth/login', {
      method: 'POST',
      body: { email: payload.email, password: payload.password },
    }).catch((error) => {
      if (mode !== 'register' || error.status !== 401) throw error;
      throw new Error('Akun belum bisa dibuka. Kalau email ini sudah pernah dipakai mendaftar, masuk dengan kata sandi lamanya.');
    });
    updateSession(next);
    setModal(null);
    if (activePage === 'home') go('dashboard');
    notify(mode === 'register' ? 'Akun berhasil dibuat.' : `Selamat datang, ${next.user.name}.`);
  }
  const loginDemo = (email) =>
    attempt(notify, async () => {
      updateSession(await apiCall('/auth/demo-login', { method: 'POST', body: { email } }));
      go('dashboard');
    });
  async function logout() {
    await apiCall('/auth/logout', { method: 'POST' }).catch(() => {});
    updateSession(null);
    go('home');
  }

  const links = landing
    ? []
    : [
        ['home', 'Beranda'],
        ...(platform ? [] : [['services', 'Servis'], ['marketplace', 'Belanja']]),
      ];
  const sections = [
    ['simulasi', 'Simulasi'],
    ['fitur', 'Fitur'],
    ['cara-kerja', 'Cara kerja'],
    ['paket', 'Paket'],
    ['tanya', 'Tanya jawab'],
  ];
  const subnav = user ? [['dashboard', 'Ringkasan'], ...roleNav(role, meta || {})] : [];
  const navButton = ([id, label]) => (
    <button key={id} aria-current={activePage === id ? 'page' : undefined} onClick={() => go(id)}>
      {label}
    </button>
  );
  const sectionButton = ([id, label]) => (
    <button
      key={id}
      aria-current={section === id || undefined}
      onClick={() => {
        setModal(null);
        setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }));
      }}
    >
      {label}
    </button>
  );
  const shared = { user, role, apiCall, notify, refresh, demo, platform };
  const openService = (id) => setModal({ type: 'service', id });
  const openOrder = (order) => setModal({ type: 'order', order });
  const openProduct = (product) => setModal({ type: 'product', product });
  const staffOnly = (
    <div className="page">
      <Empty title="Halaman ini untuk pengelola toko" text="Pilih peran yang sesuai di Ringkasan bila akun Anda memilikinya." />
    </div>
  );
  const fullPlan = meta?.plan === 'basic' && (
    <div className="page">
      <Empty
        title="Bagian ini ada di paket Lengkap"
        text="Toko ini memakai paket Dasar. Catatan yang sudah ada tetap tersimpan."
        action={role === 'super_admin' ? 'Lihat paket' : undefined}
        onAction={() => go('rent')}
      />
    </div>
  );
  const content = {
    home: () =>
      !meta ? (
        loading ? (
          <div className="page">
            <Loading />
          </div>
        ) : (
          <div className="page">
            <Empty
              title="Layanan belum dapat dihubungi"
              text="Periksa internet Anda, lalu coba lagi."
              action="Coba lagi"
              onAction={refresh}
            />
          </div>
        )
      ) : !landing ? (
        <StoreHome
          products={products}
          categories={categories}
          technicians={technicians}
          onStart={() => go('services')}
          onShop={() => go('marketplace')}
          onProduct={openProduct}
          onAdd={addToCart}
        />
      ) : (
        <Landing
          prices={meta.rentPrices}
          onSignup={platform ? (choice) => setModal({ type: 'signup', choice }) : undefined}
          onDemo={() => (demoAccounts.length ? login() : go('services'))}
        />
      ),
    services: () => (
      <ServicesPage
        key={prefill.id}
        user={user}
        prefill={prefill}
        categories={categories}
        technicians={technicians}
        requests={services}
        notify={notify}
        onLogin={login}
        onOpen={openService}
        onCreate={async (body) => {
          const result = await apiCall('/services', { method: 'POST', body });
          await refresh();
          notify(`${result.requests.length} tiket servis dibuat.`);
          setPrefill({ id: Date.now() });
          go('dashboard');
        }}
      />
    ),
    marketplace: () => (
      <Marketplace
        products={products}
        loading={loading}
        onProduct={openProduct}
        onAdd={addToCart}
        onApply={() => (user ? setModal({ type: 'apply', role: 'seller' }) : login())}
        canApply={!user?.roles.includes('seller')}
      />
    ),
    cart: () => (
      <CartPage
        cart={cart}
        onRemove={(item) =>
          attempt(notify, async () => {
            await apiCall(`/cart/${item._id}`, { method: 'DELETE' });
            await refresh();
          })
        }
        onCheckout={() => setModal({ type: 'checkout' })}
        onShop={() => go('marketplace')}
      />
    ),
    dashboard: () => (
      <Dashboard
        {...shared}
        services={services}
        orders={orders}
        loading={loading}
        onNavigate={go}
        onService={openService}
        onOrder={openOrder}
        onApply={() => setModal({ type: 'apply' })}
        onLogout={logout}
        categories={categories}
        onSession={updateSession}
        onUser={(updated) => updateSession({ user: updated })}
      />
    ),
    orders: () => (
      <OrdersPage {...shared} orders={orders} loading={loading} onDetail={openOrder} onShop={() => go('marketplace')} />
    ),
    products: () => <SellerProducts {...shared} />,
    notifications: () => <NotificationPage notifications={notifications} />,
    devices: () => (
      <DevicePage
        {...shared}
        onNewService={(d) => startService({ brand: d.brand, model: d.model, deviceType: d.type, business: true })}
      />
    ),
    admin: () =>
      isAdminRole(role) ? (
        <AdminPage {...shared} key={adminTab} initialTab={adminTab} onService={openService} onOrder={openOrder} />
      ) : (
        staffOnly
      ),
    intake: () =>
      isAdminRole(role) || role === 'technician_internal' ? (
        <IntakePage {...shared} categories={categories} technicians={technicians} onNavigate={go} onService={openService} />
      ) : (
        staffOnly
      ),
    tickets: () =>
      isAdminRole(role) || role === 'technician_internal' ? (
        <TicketsPage {...shared} services={services} onNavigate={go} onService={openService} />
      ) : (
        staffOnly
      ),
    cash: () => (isAdminRole(role) ? fullPlan || <CashPage {...shared} onService={openService} /> : staffOnly),
    parts: () => (isAdminRole(role) ? fullPlan || <PartsPage {...shared} /> : staffOnly),
    staff: () => (isAdminRole(role) ? <StaffPage {...shared} /> : staffOnly),
    rent: () => (role === 'super_admin' ? <RentPage {...shared} /> : staffOnly),
    warranty: () => <WarrantyPage {...shared} />,
    status: () => <StatusPage key={window.location.hash} apiCall={apiCall} />,
  };
  const gate = !user && gates[activePage];

  return (
    <StoreContext.Provider value={{ ...store, plan: meta?.plan }}>
      <a className="skip" href="#isi" onClick={(e) => { e.preventDefault(); document.getElementById('isi').focus(); }}>
        Langsung ke isi
      </a>
      <header className={`site-header ${landing ? 'landing-header' : ''}`}>
        <div className="wrap">
          <button className="brand-button" onClick={() => go('home')} aria-label="Ke beranda">
            <BrandLockup />
          </button>
          <nav className="main-nav" aria-label="Utama">
            {landing ? sections.map(sectionButton) : links.map(navButton)}
          </nav>
          <div className="header-actions">
            {!landing && !platform && (
              <button className="icon-button" aria-label={`Keranjang, ${cartCount} barang`} onClick={() => go('cart')}>
                <ShoppingCart size={23} />
                {cartCount > 0 && <span className="count">{cartCount}</span>}
              </button>
            )}
            {user ? (
              <>
                <button className="icon-button" aria-label={`Notifikasi, ${unread} belum dibaca`} onClick={() => go('notifications')}>
                  <Bell size={23} />
                  {unread > 0 && <span className="count">{unread > 99 ? '99+' : unread}</span>}
                </button>
                <button className="btn header-account" onClick={() => go('dashboard')}>
                  {user.name.split(' ')[0]}
                </button>
              </>
            ) : (
              <>
                {landing && demoAccounts.length > 0 && (
                  <button className="demo-link" onClick={login}>
                    Contoh toko
                  </button>
                )}
                <button className="btn btn-primary" onClick={login}>
                  Masuk{landing && <span> aplikasi</span>}
                </button>
              </>
            )}
            <button className="icon-button menu-button" aria-label="Buka menu" onClick={() => setModal({ type: 'menu' })}>
              <Menu size={25} />
            </button>
          </div>
        </div>
      </header>
      {user && (
        <nav className={`subnav ${isAdminRole(role) || role === 'technician_internal' ? 'subnav-staff' : ''}`} aria-label="Akun">
          <div className="wrap">{subnav.map(navButton)}</div>
        </nav>
      )}
      {user && ['suspended', 'ended'].includes(meta?.rentStatus) && (
        <p className="notice" role="alert">
          Toko dihentikan sementara, jadi data tidak dapat ditambah.{' '}
          {role === 'super_admin' && (
            <button className="link" onClick={() => go('rent')}>
              Lihat tagihan sewa
            </button>
          )}
        </p>
      )}
      {!apiUp && meta && (
        <p className="notice" role="alert">
          Sambungan terputus.{' '}
          <button className="link" onClick={refresh}>
            Coba lagi
          </button>
        </p>
      )}
      <main id="isi" tabIndex={-1}>
        <ErrorBoundary key={activePage}>
          <Suspense
            fallback={
              <div className="page">
                <Loading />
              </div>
            }
          >
            {gate ? (
              <LoginGate title={gate[0]} description={gate[1]} onLogin={login} />
            ) : content[activePage] ? (
              content[activePage]()
            ) : (
              <InfoPage page={activePage} policies={meta?.policies} />
            )}
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer onNavigate={go} platform={platform} providerUrl={meta?.providerUrl} showAd={role === 'customer' && meta?.plan === 'basic'} sections={landing && sections.map(sectionButton)} />
      {!landing && !platform && role === 'customer' && (
        <AssistantChat
          open={assistantOpen}
          onOpen={() => setAssistantOpen(true)}
          onClose={() => setAssistantOpen(false)}
          onStartService={(summary) => {
            setAssistantOpen(false);
            startService({ complaint: (summary || '').slice(0, 1500) });
          }}
        />
      )}
      {modal && (
        <Modal onClose={closeModal} wide={['service', 'order', 'product'].includes(modal.type)}>
          <Suspense fallback={<Loading />}>
            {modal.type === 'auth' && (
              <AuthModal
                mode={modal.mode}
                resetToken={modal.resetToken}
                canReset={meta?.passwordReset}
                onMode={(mode) => setModal({ type: 'auth', mode })}
                onSubmit={authenticate}
                onDemo={loginDemo}
              />
            )}
            {modal.type === 'signup' && <SignupForm apiCall={apiCall} prices={meta.rentPrices} choice={modal.choice} onClose={closeModal} />}
            {modal.type === 'apply' && <ApplyModal {...shared} initialRole={modal.role} onClose={closeModal} />}
            {modal.type === 'service' && <ServiceDetail {...shared} id={modal.id} />}
            {modal.type === 'product' && (
              <ProductModal
                apiCall={apiCall}
                product={modal.product}
                onAdd={(product, quantity) => {
                  closeModal();
                  addToCart(product, quantity);
                }}
              />
            )}
            {modal.type === 'checkout' && (
              <CheckoutModal
                cart={cart}
                apiCall={apiCall}
                demo={demo}
                onDone={async () => {
                  await refresh();
                  go('orders');
                  notify('Pesanan dibuat. Lanjutkan ke pembayaran.');
                }}
              />
            )}
            {modal.type === 'order' && (
              <OrderDetail
                {...shared}
                order={orders.find((o) => o._id === modal.order._id) || modal.order}
              />
            )}
            {modal.type === 'menu' && (
              <nav className="menu-sheet" aria-label="Menu">
                {landing ? sections.map(sectionButton) : [...links, ...subnav.filter(([id]) => id !== 'services')].map(navButton)}
                {user && <button onClick={logout}>Keluar</button>}
              </nav>
            )}
          </Suspense>
        </Modal>
      )}
      <AskHost />
      <Toast message={toast} />
    </StoreContext.Provider>
  );
}

function Footer({ onNavigate, platform, providerUrl, showAd, sections }) {
  const links = [
    ...(sections || platform ? [] : [['services', 'Servis'], ['marketplace', 'Belanja']]),
    ['contact', 'Kontak'],
    ['terms', 'Ketentuan layanan'],
    ['privacy', 'Kebijakan privasi'],
  ];
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div>
          <BrandLockup />
          {sections && <p>Aplikasi tiket, biaya, dan garansi untuk toko servis HP dan laptop.</p>}
        </div>
        {sections && (
          <nav aria-label="Isi halaman">
            <b>Isi halaman</b>
            {sections}
          </nav>
        )}
        <nav aria-label="Kaki halaman">
          {sections && <b>Layanan</b>}
          {links.map(([id, label]) => (
            <button key={id} onClick={() => onNavigate(id)}>
              {label}
            </button>
          ))}
        </nav>
        {!sections && !platform && (
          <div className="provider">
            <a
              className="provider-brand"
              href={providerUrl || undefined}
              target="_blank"
              rel="noopener"
            >
              <img src="/mejaservis-mark.svg" alt="" />
              <span>
                Didukung oleh <b>MejaServis</b>
              </span>
            </a>
            {providerUrl && showAd && (
              <p>
                Mau punya web untuk toko servis HP dan aksesoris?{' '}
                <a href={`${providerUrl}/#daftar`} target="_blank" rel="noopener">
                  Buat toko Anda
                </a>
              </p>
            )}
          </div>
        )}
        <small>MejaServis, dibuat oleh Rudi Asman Salim</small>
      </div>
    </footer>
  );
}

export default App;
