import { useCallback, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { ArrowRight, ArrowUpRight, Bell, Check, ChevronDown, CircleHelp, Menu, MessageCircle, LogOut, ShoppingCart } from 'lucide-react';
import { API, roles, pageFromHash, readSession } from './lib.js';
import { BrandLockup, Modal } from './ui.jsx';
import { Home } from './pages/Home.jsx';
import { AuthModal } from './pages/Auth.jsx';
import { ServicesPage, ServiceDetail, WarrantyPage } from './pages/Services.jsx';
import { Marketplace, ProductModal, CartPage, CheckoutModal, OrdersPage, OrderDetail } from './pages/Shop.jsx';
import { SellerProducts, NewProductModal } from './pages/Seller.jsx';
import { Dashboard, NotificationPage, ApplyModal, PrefillModal } from './pages/Dashboard.jsx';
import { DevicePage } from './pages/Business.jsx';
import { AdminPage } from './pages/Admin.jsx';
import AssistantChat from './AssistantChat.jsx';
import './assistant-chat.css';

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

export default App;
