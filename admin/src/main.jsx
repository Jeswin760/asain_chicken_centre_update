import React, { createContext, useContext, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { Activity, ArrowDown, ArrowRight, ArrowUp, Boxes, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Drumstick, ClipboardList, Clock3, Download, Ellipsis, Filter, LayoutDashboard, LogOut, MapPin, Menu, MoreHorizontal, Package, Plus, Search, Settings, ShieldCheck, ShoppingBag, SlidersHorizontal, Truck, Users, X } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api, { apiBaseUrl } from './api';
import './style.css';
import './map.css';
const uploadOrigin = (apiBaseUrl.startsWith('/') ? window.location.origin : apiBaseUrl).replace(/\/api\/?$/, '');
const imageUrl = url => url ? /^https?:\/\//i.test(url) ? url : `${uploadOrigin}${url.startsWith('/') ? '' : '/'}${url}` : '';
const productUnit = product => product?.category === 'Eggs' ? 'egg' : product?.unit;
const stockUnit = product => product?.category === 'Eggs' ? ' eggs' : ` ${product?.unit || ''}`;
const sanitizePhone = value => value.replace(/\D/g, '').slice(0, 10);
const isValidPhone = value => /^\d{10}$/.test(value);
const Auth = createContext(null);
function useAuth() {
  return useContext(Auth);
}
function Provider({
  children
}) {
  const [user, setUser] = useState(null),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    if (localStorage.getItem('acc-token')) api.get('/auth/me').then(r => setUser(r.data.user)).catch(() => localStorage.removeItem('acc-token')).finally(() => setLoading(false));else setLoading(false);
  }, []);
  const login = async (phone, password) => {
    const r = await api.post('/auth/login', {
      phone,
      password
    });
    if (!['admin', 'staff'].includes(r.data.user.role)) throw Error('This account does not have dashboard access');
    localStorage.setItem('acc-token', r.data.token);
    setUser(r.data.user);
  };
  const logout = () => {
    localStorage.removeItem('acc-token');
    setUser(null);
  };
  return <Auth.Provider value={{
    user,
    login,
    logout,
    loading
  }}>{children}</Auth.Provider>;
}
const nav = [['Overview', '/', LayoutDashboard], ['Orders', '/orders', ClipboardList], ['Products', '/products', Package], ['Inventory', '/inventory', Boxes], ['Customers', '/customers', Users]];
function Login() {
  const {
      login
    } = useAuth(),
    [phone, setPhone] = useState(''),
    [password, setPassword] = useState(''),
    [err, setErr] = useState(''),
    [busy, setBusy] = useState(false);
  const go = useNavigate();
  return <div className="login-page">
    <div className="login-brand"><div className="brand-icon"><Drumstick size={25} /></div><span>ASIAN<span className="gold"> CHICKEN</span><br />CENTRE</span></div>
    <div className="login-card">
      <div className="eyebrow">HOSUR · OPERATIONS</div>
      <h1>Welcome back.</h1>
      <p>Sign in to manage your store.</p>
      <form onSubmit={async e => {
        e.preventDefault();
        if (!isValidPhone(phone)) {
          setErr('Enter a valid 10-digit phone number.');
          return;
        }
        setBusy(true);
        setErr('');
        try {
          await login(phone, password);
          go('/');
        } catch (e) {
          setErr(e.response?.data?.message || e.message);
        } finally {
          setBusy(false);
        }
      }}>
        <label>Phone number<input type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} value={phone} onChange={e => setPhone(sanitizePhone(e.target.value))} placeholder="10-digit phone number" required /></label>
        <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" required /></label>
        {err && <div className="error">{err}</div>}
        <button className="btn primary full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}<ArrowRight size={17} /></button>
      </form>
      <small>Access is limited to authorised store staff.</small>
    </div>
  </div>;
}
function Shell() {
  const {
    user,
    logout,
    loading
  } = useAuth();
  const [side, setSide] = useState(false);
  if (loading) return <div className="loading">Loading your workspace…</div>;
  if (!user) return <Login />;
  return <div className="app-shell"><aside className={side ? 'sidebar open' : 'sidebar'}><div className="brand"><div className="brand-icon"><Drumstick size={22} /></div><div>ASIAN CHICKEN<span>CENTRE · HOSUR</span></div><button className="mobile-close" onClick={() => setSide(false)}><X /></button></div><div className="nav-label">WORKSPACE</div><nav>{nav.map(([name, path, Icon]) => <NavLink key={path} to={path} onClick={() => setSide(false)} className={({
          isActive
        }) => isActive ? 'nav-item active' : 'nav-item'}><Icon size={18} /><span>{name}</span>{name === 'Orders' && <span className="nav-dot" />}</NavLink>)}</nav><div className="sidebar-bottom"><div className="store-status"><span className="green-dot" /><div><b>Store is open</b><small>Today, until 9:00 PM</small></div><ChevronDown size={15} /></div><button className="profile" onClick={logout}><div className="avatar">{user.name?.[0]?.toUpperCase() || 'A'}</div><div className="profile-text"><b>{user.name}</b><small>{user.role === 'admin' ? 'Store administrator' : 'Store staff'}</small></div><LogOut size={17} /></button></div></aside><main className="main"><header className="topbar"><button className="menu-btn" onClick={() => setSide(!side)}><Menu /></button><div className="crumb">Asian Chicken Centre <ChevronRight size={14} /> <span>Operations</span></div><div className="top-right"><div className="live"><span className="green-dot" /> Live</div><div className="top-date"><CalendarDays size={15} /> {new Date().toLocaleDateString('en-IN', {
              weekday: 'short',
              day: 'numeric',
              month: 'short'
            })}</div><div className="top-avatar">{user.name?.[0]?.toUpperCase()}</div></div></header><div className="page"><Routes><Route path="/" element={<Dashboard />} /><Route path="/orders" element={<Orders />} /><Route path="/products" element={<Products />} /><Route path="/inventory" element={<InventoryPage />} /><Route path="/customers" element={<Customers />} /><Route path="*" element={<Dashboard />} /></Routes><footer>© {new Date().getFullYear()} Asian Chicken Centre <span>Fresh every day, right here in Hosur.</span></footer></div></main>{side && <div className="scrim" onClick={() => setSide(false)} />}</div>;
}
function Heading({
  eyebrow,
  title,
  desc,
  action
}) {
  return <div className="heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{desc}</p></div>{action}</div>;
}
function Dashboard() {
  const [data, setData] = useState(null),
    [err, setErr] = useState(''),
    [now, setNow] = useState(() => new Date());
  useEffect(() => {
    api.get('/admin/dashboard').then(r => setData(r.data)).catch(e => setErr(e.response?.data?.message || 'Could not load dashboard'));
  }, []);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const stats = data?.stats;
  const hour = now.getHours();
  const greeting = hour >= 5 && hour < 12 ? 'Good morning ☀️' : hour >= 12 && hour < 17 ? 'Good afternoon ☀️' : 'Good night 🌙';
  const weekday = now.toLocaleDateString('en-IN', {
    weekday: 'long'
  }).toUpperCase();
  return <><Heading eyebrow={`${weekday} · STORE OVERVIEW`} title={greeting} desc="Here’s how your store is doing today." action={<button className="btn outline" onClick={() => api.get('/admin/dashboard').then(r => setData(r.data))}><Activity size={16} /> Refresh</button>} />{err && <div className="error">{err}</div>}<div className="stats-grid"><Stat icon={ShoppingBag} color="orange" label="Orders today" value={stats?.todayOrders ?? '—'} note="Since midnight" /><Stat icon={Activity} color="green" label="Today's revenue" value={stats ? `₹${Number(stats.todayRevenue).toLocaleString('en-IN')}` : '—'} note="Paid orders" /><Stat icon={Package} color="blue" label="Active products" value={stats?.products ?? '—'} note="In your catalogue" /><Stat icon={Users} color="purple" label="Customers" value={stats?.customers ?? '—'} note="Registered accounts" /></div><div className="dash-grid"><section className="panel chart-panel"><div className="panel-head"><div><h2>Orders & revenue</h2><p>Your last 7 days at a glance</p></div><button className="tiny-select">This week <ChevronDown size={14} /></button></div><div className="chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data?.chart || []} margin={{
              top: 10,
              right: 8,
              left: -18,
              bottom: 0
            }}><defs><linearGradient id="chartGreen" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#477d55" stopOpacity={.2} /><stop offset="100%" stopColor="#477d55" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#eff0e9" /><XAxis dataKey="date" tickFormatter={x => new Date(x).toLocaleDateString('en-IN', {
                weekday: 'short'
              })} axisLine={false} tickLine={false} tick={{
                fill: '#92988e',
                fontSize: 11
              }} /><YAxis axisLine={false} tickLine={false} tick={{
                fill: '#92988e',
                fontSize: 11
              }} /><Tooltip formatter={(v, n) => [n === 'revenue' ? `₹${v}` : v, n === 'revenue' ? 'Revenue' : 'Orders']} /><Area type="monotone" dataKey="revenue" stroke="#477d55" strokeWidth={2.5} fill="url(#chartGreen)" /></AreaChart></ResponsiveContainer></div><div className="chart-foot"><span><i className="legend-dot" /> Revenue</span><span className="chart-period">Last 7 days</span></div></section><section className="panel stock-panel"><div className="panel-head"><div><h2>Low stock</h2><p>Keep these items topped up</p></div><NavLink to="/inventory" className="text-link">View all <ArrowRight size={14} /></NavLink></div>{data?.lowStock?.length ? data.lowStock.slice(0, 5).map(p => <div className="stock-row" key={p._id}><div className="product-thumb"><Drumstick size={17} /></div><div className="stock-name"><b>{p.name}</b><small>Needs restocking</small></div><span className="stock-pill">{p.stock}{stockUnit(p)}</span></div>) : <div className="empty compact"><div className="empty-icon"><Check /></div><b>All stocked up</b><span>No products need attention right now.</span></div>}</section></div><section className="panel recent-panel"><div className="panel-head"><div><h2>Recent orders</h2><p>The latest activity from your customers</p></div><NavLink to="/orders" className="text-link">All orders <ArrowRight size={14} /></NavLink></div><OrderTable orders={data?.recent || []} /></section></>;
}
function Stat({
  icon: Icon,
  color,
  label,
  value,
  note
}) {
  return <div className="stat-card"><div className={`stat-icon ${color}`}><Icon size={19} /></div><div className="stat-copy"><span>{label}</span><b>{value}</b><small>{note}</small></div><div className="stat-trend"><ArrowUp size={13} /></div></div>;
}
function Badge({
  children
}) {
  return <span className={`badge ${String(children).toLowerCase().replaceAll('_', '-')}`}>{String(children).replaceAll('_', ' ')}</span>;
}
function OrderTable({
  orders
}) {
  return <div className="table-wrap"><table><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>ITEMS</th><th>TOTAL</th><th>STATUS</th><th>PLACED</th><th /></tr></thead><tbody>{orders.length ? orders.map(o => <tr key={o._id}><td className="order-id">#{o.orderNumber || o._id?.slice(-7).toUpperCase()}</td><td><div className="customer-cell"><div className="mini-avatar">{o.customer?.name?.[0] || 'C'}</div><span>{o.customer?.name || 'Customer'}</span></div></td><td>{o.items?.length || 0} items</td><td className="money">₹{Number(o.total || 0).toLocaleString('en-IN')}</td><td><Badge>{o.status}</Badge></td><td className="muted">{o.createdAt ? new Date(o.createdAt).toLocaleString('en-IN', {
              day: 'numeric',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit'
            }) : '—'}</td><td><MoreHorizontal size={18} className="muted" /></td></tr>) : <tr><td colSpan="7" className="table-empty">No orders to show yet.</td></tr>}</tbody></table></div>;
}
function OrderMap({
  order
}) {
  const initial = new URLSearchParams(window.location.search).get('map') === order.orderNumber;
  const [open, setOpen] = useState(initial);
  const loc = order.address?.location;
  const query = loc?.lat != null ? String(loc.lat) + ',' + String(loc.lng) : order.address?.line1;
  if (!query) return null;
  const encoded = encodeURIComponent(query);
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const src = key ? 'https://www.google.com/maps/embed/v1/place?key=' + encodeURIComponent(key) + '&q=' + encoded : 'https://maps.google.com/maps?q=' + encoded + '&z=15&output=embed';
  const route = 'https://www.google.com/maps/dir/?api=1&destination=' + encoded + '&travelmode=driving';
  return <><button type="button" className="map-link" onClick={() => setOpen(true)}>View map</button>{open && <div className="modal-back" onClick={() => setOpen(false)}><div className="modal map-modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setOpen(false)}><X /></button><div className="eyebrow">DELIVERY LOCATION</div><h2>#{order.orderNumber}</h2><p>{order.address?.line1 || 'Pinned delivery location'}</p><iframe title={'Delivery map for ' + order.orderNumber} src={src} loading="lazy" referrerPolicy="no-referrer-when-downgrade" /><div className="modal-actions"><a className="btn outline" href={route} target="_blank" rel="noreferrer">Open directions in Google Maps</a><button className="btn primary" onClick={() => setOpen(false)}>Close</button></div></div></div>}</>;
}
function Orders() {
  const [orders, setOrders] = useState([]),
    [status, setStatus] = useState(''),
    [agents, setAgents] = useState([]),
    [err, setErr] = useState('');
  const load = () => api.get('/admin/orders', {
    params: status ? {
      status
    } : {}
  }).then(r => setOrders(r.data.orders)).catch(e => setErr(e.response?.data?.message || 'Could not load orders'));
  useEffect(() => {
    load();
    api.get('/admin/delivery-agents').then(r => setAgents(r.data.agents)).catch(() => {});
  }, [status]);
  async function change(id, value) {
    if (value.startsWith('agent:')) await api.patch(`/admin/orders/${id}/assign`, {
      deliveryAgent: value.slice(6)
    });else await api.patch(`/admin/orders/${id}/status`, {
      status: value
    });
    load();
  }
  return <><Heading eyebrow="FULFILMENT" title="Orders" desc="Track, prepare and deliver every customer order." action={<button className="btn outline" onClick={load}><Download size={16} /> Refresh</button>} />{err && <div className="error">{err}</div>}<div className="filterbar"><div className="filter-left"><SlidersHorizontal size={16} /><span>Filter by</span><select value={status} onChange={e => setStatus(e.target.value)}><option value="">All orders</option>{['placed', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'].map(x => <option key={x} value={x}>{x.replaceAll('_', ' ')}</option>)}</select></div><span className="result-count">{orders.length} orders</span></div><section className="panel table-panel"><OrderTable orders={orders.map(o => ({
        ...o,
        _id: o._id,
        customer: o.customer
      }))} />{orders.map(o => <div className="order-actions" key={o._id}><span>#{o.orderNumber} · {o.items?.map(i => `${i.name} × ${i.quantity}`).join(', ')}</span><OrderMap order={o} /><div><select defaultValue="" onChange={e => {
            if (e.target.value) change(o._id, e.target.value);
          }}><option value="" disabled>Update status…</option>{['confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'cancelled'].map(s => <option key={s} value={s}>{s.replaceAll('_', ' ')}</option>)}</select>{agents.length > 0 && <select defaultValue="" onChange={e => e.target.value && change(o._id, `agent:${e.target.value}`)}><option value="">Assign delivery</option>{agents.map(a => <option key={a._id} value={a._id}>{a.name}</option>)}</select>}</div></div>)}</section></>;
}
function Products() {
  const [products, setProducts] = useState([]),
    [modal, setModal] = useState(false),
    [edit, setEdit] = useState(null),
    [search, setSearch] = useState(''),
    [err, setErr] = useState('');
  const load = () => api.get('/admin/products').then(r => setProducts(r.data.products)).catch(e => setErr(e.response?.data?.message || 'Could not load products'));
  useEffect(() => {
    load();
  }, []);
  async function save(e) {
    e.preventDefault();
    const f = new FormData(e.target),
      d = Object.fromEntries(f.entries());
    d.price = Number(d.price);
    d.stock = Number(d.stock);
    if (d.category === 'Eggs') d.unit = 'egg';
    try {
      if (edit) await api.patch(`/admin/products/${edit._id}`, d);else await api.post('/admin/products', d);
      setModal(false);
      setEdit(null);
      load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Could not save product');
    }
  }
  async function toggleProductVisibility() {
    if (!edit) return;
    const action = edit.active ? 'remove' : 'restore';
    const message = edit.active
      ? `Remove ${edit.name} from the customer catalogue? It will stay in order and inventory history.`
      : `Restore ${edit.name} to the customer catalogue?`;
    if (!window.confirm(message)) return;
    try {
      if (edit.active) await api.delete(`/admin/products/${edit._id}`);
      else await api.patch(`/admin/products/${edit._id}`, { active: true });
      setModal(false);
      setEdit(null);
      await load();
    } catch (e) {
      setErr(e.response?.data?.message || `Could not ${action} product`);
    }
  }
  async function uploadImage(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const body = new FormData();
    body.append('image', file);
    try {
      const r = await api.post('/admin/uploads', body, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      e.target.form.elements.image.value = r.data.url;
    } catch (e) {
      setErr(e.response?.data?.message || 'Image upload failed');
    }
  }
  return <><Heading eyebrow="CATALOGUE" title="Products" desc="Manage the fresh cuts and favourites your customers love." action={<button className="btn primary" onClick={() => {
      setEdit(null);
      setModal(true);
    }}><Plus size={17} /> Add product</button>} />{err && <div className="error">{err}</div>}<div className="filterbar"><div className="search-box"><Search size={16} /><input placeholder="Search products…" value={search} onChange={e => setSearch(e.target.value)} /></div><span className="result-count">{products.length} products</span></div><div className="product-grid">{products.filter(p => p.name.toLowerCase().includes(search.toLowerCase())).map(p => <div className="product-card" key={p._id}><div className="product-visual">{p.image ? <img src={p.image} alt="" /> : <Drumstick size={36} />}<span className={p.active ? 'active-label' : 'inactive-label'}>{p.active ? 'Active' : 'Hidden'}</span><button className="product-menu" onClick={() => {
            setEdit(p);
            setModal(true);
          }}><Ellipsis /></button></div><div className="product-info"><span className="category">{p.category === 'Marinated' ? 'Masala Packet' : p.category}</span><h3>{p.name}</h3><p>{p.description || 'Freshly prepared in-store every day.'}</p><div className="product-bottom"><b>₹{p.price}<small> / {productUnit(p)}</small></b><span className={p.stock <= p.lowStockAt ? 'low-stock' : 'in-stock'}>{p.stock}{stockUnit(p)} in stock</span></div></div></div>)}</div>{modal && <div className="modal-back" onClick={() => setModal(false)}><div className="modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setModal(false)}><X /></button><div className="eyebrow">CATALOGUE</div><h2>{edit ? 'Edit product' : 'Add a product'}</h2><form onSubmit={save}><label>Product name<input name="name" defaultValue={edit?.name} required /></label><label>Description<input name="description" defaultValue={edit?.description} /></label><div className="form-row"><label>Price (₹)<input type="number" min="0" step="0.01" name="price" defaultValue={edit?.price} required /></label><label>Unit<select name="unit" defaultValue={edit?.category === 'Eggs' ? 'egg' : edit?.unit || 'kg'}>{['kg', 'piece', 'pack', 'dozen', 'egg'].map(x => <option key={x}>{x}</option>)}</select></label></div><div className="form-row"><label>Stock<input type="number" min="0" name="stock" defaultValue={edit?.stock || 0} /></label><label>Category<select name="category" defaultValue={edit?.category === 'Marinated' ? 'Masala Packet' : edit?.category || 'Fresh Chicken'} onChange={e => {
                if (e.target.value === 'Eggs') e.target.form.elements.unit.value = 'egg';else if (['egg', '10 eggs'].includes(e.target.form.elements.unit.value)) e.target.form.elements.unit.value = 'kg';
              }}>{['Fresh Chicken', 'Cuts & Curry', 'Masala Packet', 'Offal', 'Boneless', 'Eggs'].map(x => <option key={x}>{x}</option>)}</select></label></div><label>Image file<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={uploadImage} /></label><label>Image URL<input name="image" defaultValue={edit?.image} placeholder="Upload or paste an image URL" /></label><div className="modal-actions">{edit && <button type="button" className="btn outline" onClick={toggleProductVisibility}>{edit.active ? 'Remove from catalogue' : 'Restore to catalogue'}</button>}<button type="button" className="btn outline" onClick={() => setModal(false)}>Cancel</button><button className="btn primary">{edit ? 'Save changes' : 'Add product'}</button></div></form></div></div>}</>;
}
function InventoryPage() {
  const [products, setProducts] = useState([]),
    [entries, setEntries] = useState([]),
    [msg, setMsg] = useState(''),
    [selectedProduct, setSelectedProduct] = useState(''),
    [movementType, setMovementType] = useState('in');
  const load = () => Promise.all([api.get('/admin/products'), api.get('/admin/inventory')]).then(([p, i]) => {
    setProducts(p.data.products);
    setEntries(i.data.inventory);
  });
  useEffect(() => {
    load();
  }, []);
  const selected = products.find(p => p._id === selectedProduct);
  const quantityUnit = selected?.category === 'Eggs' ? 'eggs' : selected ? productUnit(selected) : '';
  const wholeQuantity = selected?.category === 'Eggs' || (selected && selected.unit !== 'kg');
  const minimumQuantity = movementType === 'adjustment' ? 0 : wholeQuantity ? 1 : 0.01;
  const quantityStep = wholeQuantity ? 1 : 0.01;
  async function add(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await api.post('/admin/inventory', {
        product: f.get('product'),
        type: movementType,
        quantity: Number(f.get('quantity')),
        reason: f.get('reason')
      });
      setMsg(movementType === 'out' ? 'Old stock removed successfully.' : 'Stock updated successfully.');
      e.target.reset();
      setSelectedProduct('');
      setMovementType('in');
      await load();
    } catch (e) {
      setMsg(e.response?.data?.message || 'Could not update stock');
    }
  }
  return <><Heading eyebrow="STOCK CONTROL" title="Inventory" desc="Add deliveries, remove old stock, or correct on-hand counts." /><div className="inventory-layout"><section className="panel"><div className="panel-head"><div><h2>Current stock</h2><p>{products.filter(p => p.active).length} active products</p></div></div><div className="table-wrap"><table><thead><tr><th>PRODUCT</th><th>ON HAND</th><th>LOW STOCK AT</th><th>STATUS</th></tr></thead><tbody>{products.map(p => <tr key={p._id}><td className="order-id">{p.name}</td><td>{p.stock}{stockUnit(p)}</td><td>{p.lowStockAt}{stockUnit(p)}</td><td>{p.stock < 5 ? <span className="stock-status low">Stock low</span> : p.stock > 6 ? <span className="stock-status high">High stock</span> : <span className="stock-status available">In stock</span>}</td></tr>)}</tbody></table></div></section><section className="panel movement"><div className="panel-head"><div><h2>Record stock movement</h2><p>Every change is saved in the movement history.</p></div></div><form onSubmit={add}><label>Product<select name="product" required value={selectedProduct} onChange={e => setSelectedProduct(e.target.value)}><option value="">Select product</option>{products.map(p => <option value={p._id} key={p._id}>{p.name}</option>)}</select></label>{selected && <small className="muted">Current stock: {selected.stock}{stockUnit(selected)}</small>}<label>Movement<select name="type" value={movementType} onChange={e => setMovementType(e.target.value)}><option value="in">Stock received</option><option value="out">Remove old / damaged stock</option><option value="adjustment">Set exact count</option></select></label><label>{movementType === 'out' ? 'Quantity to remove' : movementType === 'adjustment' ? 'New on-hand count' : 'Quantity received'}{quantityUnit ? ` (${quantityUnit})` : ''}<input name="quantity" type="number" min={minimumQuantity} step={quantityStep} required /></label><label>Reason<input name="reason" placeholder={movementType === 'out' ? 'e.g. Expired or damaged stock' : 'e.g. Morning delivery'} /></label>{msg && <div className="notice">{msg}</div>}<button className="btn primary full">{movementType === 'out' ? <ArrowDown size={16} /> : <Plus size={16} />} {movementType === 'out' ? 'Remove stock' : movementType === 'adjustment' ? 'Set stock count' : 'Add stock'}</button></form></section></div><section className="panel recent-panel"><div className="panel-head"><div><h2>Recent movements</h2><p>Stock changes across your catalogue</p></div></div><div className="table-wrap"><table><thead><tr><th>PRODUCT</th><th>MOVEMENT</th><th>QUANTITY</th><th>NOTE</th><th>RECORDED</th></tr></thead><tbody>{entries.map(x => <tr key={x._id}><td>{x.product?.name}</td><td><Badge>{x.type === 'in' ? 'received' : x.type === 'out' ? 'removed' : 'adjustment'}</Badge></td><td>{x.quantity}{stockUnit(x.product)}</td><td>{x.reason || '?'}</td><td className="muted">{new Date(x.createdAt).toLocaleString('en-IN')}</td></tr>)}</tbody></table></div></section></>;
}
function Customers() {
  const [rows, setRows] = useState([]),
    [search, setSearch] = useState('');
  useEffect(() => {
    api.get('/admin/customers').then(r => setRows(r.data.customers)).catch(() => {});
  }, []);
  const filtered = rows.filter(x => `${x.name} ${x.phone}`.toLowerCase().includes(search.toLowerCase()));
  return <><Heading eyebrow="COMMUNITY" title="Customers" desc="The people who make your store part of their kitchen." /><div className="filterbar"><div className="search-box"><Search size={16} /><input placeholder="Search by name or phone…" value={search} onChange={e => setSearch(e.target.value)} /></div><span className="result-count">{filtered.length} customers</span></div><section className="panel"><div className="table-wrap"><table><thead><tr><th>CUSTOMER</th><th>PHONE</th><th>JOINED</th><th>ADDRESSES</th><th>STATUS</th></tr></thead><tbody>{filtered.map(c => <tr key={c._id}><td><div className="customer-cell"><div className="mini-avatar">{c.name?.[0]}</div><span>{c.name}</span></div></td><td>{c.phone}</td><td className="muted">{new Date(c.createdAt).toLocaleDateString('en-IN')}</td><td>{c.addresses?.length || 0}</td><td><Badge>active</Badge></td></tr>)}</tbody></table></div></section></>;
}
function App() {
  return <Provider>
            <BrowserRouter>
                <Shell />
            </BrowserRouter>
        </Provider>;
}
createRoot(document.getElementById('root')).render(<App />);
