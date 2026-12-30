import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { ActivityIndicator, Alert, Animated, Easing, FlatList, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { NavigationContainer, useFocusEffect } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as Location from 'expo-location';
import axios from 'axios';
import RazorpayCheckout from './components/PaymentCheckout';
import MapView, { Marker } from './components/MapView';
import deliveryCoverage from '../shared/deliveryCoverage';

// -----------------------------------------------------------------------------
// Theme and API client
// -----------------------------------------------------------------------------

const C = {
  green: '#3e754b',
  deep: '#24352a',
  gold: '#d39a53',
  cream: '#faf8f2',
  paper: '#fff',
  muted: '#828b80',
  line: '#eceee6',
  red: '#c8664c',
  pale: '#edf4ea'
};
const API = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api'
});
const API_ORIGIN = (process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api').replace(/\/api\/?$/, '');
const Storage = Platform.OS === 'web' ? {
  getItemAsync: async key => window.localStorage.getItem(key),
  setItemAsync: async (key, value) => window.localStorage.setItem(key, value),
  deleteItemAsync: async key => window.localStorage.removeItem(key)
} : SecureStore;
const CartStorage = Platform.OS === 'web' ? {
  getItem: key => Storage.getItemAsync(key),
  setItem: (key, value) => Storage.setItemAsync(key, value),
  removeItem: key => Storage.deleteItemAsync(key)
} : AsyncStorage;
const imageUrl = url => {
  if (!url) return null;
  const resolved = url.replace(/^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?/i, API_ORIGIN);
  return /^https?:\/\//i.test(resolved) ? resolved : `${API_ORIGIN}${resolved.startsWith('/') ? '' : '/'}${resolved}`;
};
const orderItemLabel = item => {
  const unit = item.unit === 'egg' ? Number(item.quantity) === 1 ? 'egg' : 'eggs' : item.unit;
  return `${item.quantity} ${unit} ${item.name}`;
};
const isEggProduct = product => product?.category === 'Eggs' || product?.unit === 'egg' || product?.unit === '10 eggs';
const sanitizePhone = value => value.replace(/\D/g, '').slice(0, 10);
const isValidPhone = value => /^\d{10}$/.test(value);
API.interceptors.request.use(async c => {
  const t = await Storage.getItemAsync('acc-token');
  if (t) c.headers.Authorization = `Bearer ${t}`;
  return c;
});
const Auth = createContext(null),
  Cart = createContext(null),
  useAuth = () => useContext(Auth),
  useCart = () => useContext(Cart),
  Stack = createNativeStackNavigator(),
  Tabs = createBottomTabNavigator();

// -----------------------------------------------------------------------------
// Shared providers, hooks, and UI components
// -----------------------------------------------------------------------------

function Providers({
  children
}) {
  const [user, setUser] = useState(null),
    [ready, setReady] = useState(false),
    [items, setItems] = useState([]);
  useEffect(() => {
    (async () => {
      const token = await Storage.getItemAsync('acc-token');
      if (token) try {
        const r = await API.get('/auth/me');
        setUser(r.data.user);
      } catch {
        await Storage.deleteItemAsync('acc-token');
      }
      let saved = await CartStorage.getItem('acc-cart');
      if (!saved && Platform.OS !== 'web') {
        saved = await SecureStore.getItemAsync('acc-cart');
        if (saved) {
          await CartStorage.setItem('acc-cart', saved);
          await SecureStore.deleteItemAsync('acc-cart');
        }
      }
      if (saved) setItems(JSON.parse(saved).map(item => isEggProduct(item) && item.quantity < 10 ? {
        ...item,
        quantity: 10
      } : item));
      setReady(true);
    })();
  }, []);
  const signIn = async d => {
    const r = await API.post('/auth/login', d);
    await Storage.setItemAsync('acc-token', r.data.token);
    setUser(r.data.user);
  };
  const signUp = async d => {
    const r = await API.post('/auth/register/verify', d);
    await Storage.setItemAsync('acc-token', r.data.token);
    setUser(r.data.user);
  };
  const signUpStart = d => API.post('/auth/register/start', d);
  const signOut = async () => {
    await Storage.deleteItemAsync('acc-token');
    setUser(null);
  };
  const persist = next => {
    setItems(next);
    CartStorage.setItem('acc-cart', JSON.stringify(next)).catch(error => {
      console.warn('Could not save basket locally', error.message);
    });
  };
  const add = (p, qty = 1) => {
    const found = items.find(x => x._id === p._id);
    persist(found ? items.map(x => x._id === p._id ? {
      ...x,
      quantity: x.quantity + qty
    } : x) : [...items, {
      ...p,
      quantity: isEggProduct(p) ? Math.max(10, qty) : qty
    }]);
  };
  const change = (id, n) => {
    const product = items.find(x => x._id === id);
    const remove = n <= 0 || isEggProduct(product) && n < 10;
    persist(remove ? items.filter(x => x._id !== id) : items.map(x => x._id === id ? {
      ...x,
      quantity: n
    } : x));
  };
  return <Auth.Provider value={{
    user,
    signIn,
    signUp,
    signUpStart,
    signOut,
    ready,
    setUser
  }}><Cart.Provider value={{
      items,
      add,
      change,
      clear: () => persist([]),
      count: items.reduce((a, x) => a + x.quantity, 0),
      total: items.reduce((a, x) => a + x.price * x.quantity, 0)
    }}>{children}</Cart.Provider></Auth.Provider>;
}
function Button({
  title,
  onPress,
  secondary,
  disabled
}) {
  return <Pressable disabled={disabled} onPress={onPress} style={[s.button, secondary && s.secondary, disabled && {
    opacity: .5
  }]}><Text style={[s.buttonText, secondary && {
      color: C.green
    }]}>{title}</Text></Pressable>;
}
function Field({
  label,
  ...props
}) {
  return <View style={{
    marginBottom: 14
  }}><Text style={s.label}>{label}</Text><TextInput placeholderTextColor="#a0a79c" style={s.input} {...props} /></View>;
}
function useLoad(path, pollInterval = 0) {
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(true),
    [refresh, setRefresh] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    const load = async () => {
      try {
        const r = await API.get(path);
        if (active) {
          setData(r.data);
          setError('');
        }
      } catch (e) {
        if (active) setError(e.response?.data?.message || 'Could not connect. Please try again.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    const interval = pollInterval ? setInterval(load, pollInterval) : null;
    return () => {
      active = false;
      if (interval) clearInterval(interval);
    };
  }, [path, pollInterval, refresh]));
  return {
    data,
    error,
    loading,
    reload: () => setRefresh(value => value + 1)
  };
}

// -----------------------------------------------------------------------------
// Customer screens
// -----------------------------------------------------------------------------

function Home({
  navigation
}) {
  const insets = useSafeAreaInsets();
  const {
      data,
      error,
      loading
  } = useLoad('/products', 15000),
    {
      add
    } = useCart(),
    [category, setCategory] = useState('All');
  const products = data?.products || [],
    cats = ['All', ...new Set(products.map(p => p.category))],
    shown = category === 'All' ? products : products.filter(p => p.category === category);
  return <ScrollView style={s.screen} contentContainerStyle={{
    paddingTop: insets.top,
    paddingBottom: 24
  }}><View style={s.hero}><View style={s.heroTop}><View><Text style={s.heroOver}>FRESH FROM OUR STORE</Text><Text style={s.heroTitle}>Good food,{'\n'}starts here.</Text><Text style={s.heroSub}>Fresh cuts. Fair prices. Right to your door.</Text></View><View style={s.heroMark}><Text style={{
            fontSize: 25
          }}>🐓</Text></View></View><View style={s.heroFoot}><Text style={s.heroChip}>📍  Hosur, Tamil Nadu</Text><Text style={s.heroChip}>✦  Cut fresh daily</Text></View></View><View style={s.sectionHead}><View><Text style={s.sectionTitle}>Shop fresh</Text><Text style={s.muted}>Prepared fresh, just the way you like.</Text></View><Text style={s.link} onPress={() => navigation.navigate('Orders')}>My orders →</Text></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{
      paddingHorizontal: 18,
      gap: 8,
      marginBottom: 15
    }}>{cats.map(x => <Text key={x} onPress={() => setCategory(x)} style={[s.chip, category === x && s.chipActive]}>{x}</Text>)}</ScrollView>{loading ? <ActivityIndicator color={C.green} style={{
      margin: 30
    }} /> : error ? <Text style={s.error}>{error}</Text> : <View style={s.grid}>{shown.map(p => <ProductCard key={p._id} product={p} add={add} />)}</View>}{!loading && !products.length && <Empty title="Our counter is getting ready" text="Fresh products will appear here shortly." />}</ScrollView>;
}
function ProductCard({ product: p, add }) {
  const stock = Number(p.stock) || 0;
  const stockUnit = p.category === 'Eggs' ? ' eggs' : ` ${p.unit || 'kg'}`;
  const inStock = stock > 0;
  const lowStock = inStock && stock <= Number(p.lowStockAt ?? 5);
  return <View style={s.productCard}><View style={s.productImage}>{p.image ? <Image source={{
        uri: imageUrl(p.image)
      }} style={{
        width: '100%',
        height: '100%'
      }} /> : <Text style={{
        fontSize: 40
      }}>🍗</Text>}<Text style={s.freshTag}>FRESH TODAY</Text></View><View style={s.productBody}><Text style={s.productCat}>{p.category?.toUpperCase()}</Text><Text numberOfLines={1} style={s.productName}>{p.name}</Text><Text numberOfLines={2} style={s.productDesc}>{p.description || 'Freshly prepared in-store every day.'}</Text><Text style={[s.stockInfo, lowStock && s.stockInfoLow]}>{inStock ? `${stock}${stockUnit} available` : 'Currently unavailable'}</Text><View style={s.productFoot}>{p.category === 'Eggs' ? <Text style={s.price}>₹{p.price}</Text> : <Text style={s.price}>₹{p.price}<Text style={s.unit}> / {p.unit}</Text></Text>}<Pressable disabled={!inStock} onPress={() => add(p)} style={[s.addBtn, !inStock && s.addBtnDisabled]}><Text style={[s.addText, !inStock && s.addTextDisabled]}>{inStock ? '+ Add' : 'Sold out'}</Text></Pressable></View></View></View>;
}
function CartScreen({
  navigation
}) {
  const {
    items,
    change,
    total
  } = useCart();
  const freeDeliveryThreshold = 499;
  const fee = total >= freeDeliveryThreshold || !total ? 0 : 40;
  const amountToFreeDelivery = Math.max(0, freeDeliveryThreshold - total);
  const deliveryProgress = Math.min(total / freeDeliveryThreshold * 100, 100);
  return <ScrollView style={s.screen} contentContainerStyle={{
    padding: 18,
    paddingBottom: 30
  }}>
    <Text style={s.screenTitle}>Your basket</Text>
    <Text style={s.muted}>{items.length ? `${items.length} fresh pick${items.length === 1 ? '' : 's'} for you` : 'A little space for something delicious.'}</Text>
    {items.length ? items.map(p => <View style={s.cartItem} key={p._id}>
      <View style={s.cartPic}><Text style={{ fontSize: 24 }}>🍗</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={s.productName}>{p.name}</Text>
        <Text style={s.muted}>{p.category === 'Eggs' ? `₹${p.price}` : `₹${p.price} / ${p.unit}`}</Text>
        <View style={s.qty}>
          <Text onPress={() => change(p._id, p.quantity - 1)} style={s.qtyButton}>−</Text>
          <Text style={s.qtyText}>{p.quantity}</Text>
          <Text onPress={() => change(p._id, p.quantity + 1)} style={s.qtyButton}>+</Text>
        </View>
      </View>
      <Text style={s.price}>₹{(p.price * p.quantity).toFixed(0)}</Text>
    </View>) : <Empty title="Your basket is empty" text="Browse today's fresh picks and add your favourites." />}
    {items.length > 0 && <>
      <View style={s.summary}>
        <Text style={s.summaryTitle}>Order summary</Text>
        <View style={s.deliveryOffer}>
          <Text style={s.deliveryOfferText}>
            {amountToFreeDelivery > 0 ? `Add ₹${Math.ceil(amountToFreeDelivery)} more for free delivery` : 'Free delivery unlocked!'}
          </Text>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel="Free delivery progress"
            accessibilityValue={{
              min: 0,
              max: freeDeliveryThreshold,
              now: Math.min(total, freeDeliveryThreshold)
            }}
            style={s.deliveryProgressTrack}
          >
            <View style={[s.deliveryProgressFill, { width: `${deliveryProgress}%` }]} />
          </View>
        </View>
        <Row label="Subtotal" value={`₹${total.toFixed(0)}`} />
        <Row label="Delivery" value={fee ? `₹${fee}` : 'FREE'} />
        <View style={s.totalRow}>
          <Text style={s.totalLabel}>Total</Text>
          <Text style={s.totalValue}>₹{(total + fee).toFixed(0)}</Text>
        </View>
      </View>
      <Button title="Continue to checkout  →" onPress={() => navigation.navigate('Checkout')} />
    </>}
  </ScrollView>;
}
function Row({
  label,
  value
}) {
  return <View style={s.row}><Text style={s.muted}>{label}</Text><Text style={s.rowValue}>{value}</Text></View>;
}
function Checkout({
  navigation
}) {
  const {
      items,
      total,
      clear
    } = useCart(),
    {
      user
    } = useAuth(),
    [address, setAddress] = useState(user?.addresses?.find(x => x.isDefault)?.line1 || ''),
    [phone, setPhone] = useState(user?.phone || ''),
    [method, setMethod] = useState('cod'),
    [busy, setBusy] = useState(false),
    [coords, setCoords] = useState(null),
    fee = total >= 499 ? 0 : 40;
  const pinnedAddress = useRef(null);
  const deliveryDistanceKm = coords ? deliveryCoverage.getDistanceFromStoreKm(coords) : null;
  const deliveryAllowed = !deliveryCoverage.DELIVERY_COVERAGE_ENABLED ||
    deliveryDistanceKm !== null && deliveryDistanceKm <= deliveryCoverage.DELIVERY_RADIUS_KM;

  useEffect(() => {
    if (coords && pinnedAddress.current !== address) setCoords(null);
  }, [address, coords]);

  const locate = async () => {
    try {
      const {
        status
      } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return Alert.alert('Location unavailable', 'Please enter your delivery address manually.');
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced
      });
      pinnedAddress.current = address;
      setCoords({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude
      });
      const r = await Location.reverseGeocodeAsync(pos.coords);
      const a = r[0];
      if (a) {
        const resolvedAddress = [a.name, a.street, a.district, a.city, a.postalCode].filter(Boolean).join(', ');
        pinnedAddress.current = resolvedAddress;
        setAddress(resolvedAddress);
      }
    } catch {
      Alert.alert('Location unavailable', 'Please enter your address manually.');
    }
  };
  const submit = async () => {
    if (!address.trim() || !phone.trim()) return Alert.alert('Delivery details needed', 'Please enter your phone number and complete address.');
    if (!isValidPhone(phone)) return Alert.alert('Invalid phone number', 'Enter a valid 10-digit phone number.');
    if (!deliveryAllowed) return;
    // Razorpay is a native module and is not available in Expo Go or web builds.
    // Check before creating/reserving an order so checkout can show a useful message.
    if (method === 'online' && typeof RazorpayCheckout?.open !== 'function') {
      return Alert.alert(
        'Online payments unavailable',
        'Razorpay is not available in this app build. Install the Android/iOS development build with Razorpay included, or choose cash on delivery.'
      );
    }
    setBusy(true);
    let pendingOrderId;
    try {
      const r = await API.post('/orders', {
        items: items.map(p => ({
          product: p._id,
          quantity: p.quantity
        })),
        paymentMethod: method,
        address: {
          line1: address,
          phone,
          city: 'Hosur',
          location: coords
        }
      });
      let order = r.data.order;
      pendingOrderId = order._id;
      if (method === 'online') {
        const p = await API.post(`/payments/${order._id}/order`);
        if (p.data.provider === 'razorpay') {
          const payment = await RazorpayCheckout.open({
            key: p.data.keyId,
            order_id: p.data.paymentOrder.id,
            amount: String(p.data.paymentOrder.amount),
            currency: 'INR',
            name: 'Asian Chicken Centre',
            description: `Order ${order.orderNumber}`,
            prefill: {
              contact: phone,
              name: user?.name
            },
            theme: {
              color: C.green
            }
          });
          order = (await API.post(`/payments/${order._id}/verify`, {
            razorpay_order_id: payment.razorpay_order_id,
            razorpay_payment_id: payment.razorpay_payment_id,
            razorpay_signature: payment.razorpay_signature
          })).data.order;
        } else {
          Alert.alert('Payment setup needed', 'Online payments need Razorpay credentials. You can place this order with cash on delivery.', [{
            text: 'OK'
          }]);
          throw Error('Payment setup is incomplete');
        }
      }
      pendingOrderId = null;
      clear();
      Alert.alert('Order placed!', 'We’ve received your order. Our team will confirm it shortly.', [{
        text: 'View order',
        onPress: () => navigation.replace('OrderDetail', {
          id: order._id
        })
      }]);
    } catch (e) {
      if (pendingOrderId && method === 'online') try {
        await API.delete('/orders/' + pendingOrderId);
      } catch {}
      if (e.message !== 'Payment setup is incomplete' && e.code !== 'PAYMENT_CANCELLED') Alert.alert('Could not place order', e.response?.data?.message || e.description || e.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={{
      padding: 18,
      paddingBottom: 32
    }}><Text style={s.screenTitle}>Almost there</Text><Text style={s.muted}>Where should we bring your fresh order?</Text><View style={s.formCard}><Field label="PHONE NUMBER" keyboardType="phone-pad" maxLength={10} value={phone} onChangeText={value => setPhone(sanitizePhone(value))} placeholder="10-digit contact number" /><Field label="DELIVERY ADDRESS" value={address} onChangeText={setAddress} placeholder="House no., street, area" multiline /><Text style={[s.deliveryNotice, !deliveryCoverage.DELIVERY_COVERAGE_ENABLED ? s.deliveryNoticeOk : deliveryDistanceKm !== null && (deliveryAllowed ? s.deliveryNoticeOk : s.deliveryNoticeError)]}>{!deliveryCoverage.DELIVERY_COVERAGE_ENABLED ? 'Delivery distance check is disabled for local testing.' : deliveryDistanceKm === null ? 'Use your current location to check delivery availability.' : deliveryAllowed ? `Delivery available · ${deliveryDistanceKm.toFixed(1)} km from store` : `Outside delivery area · We deliver within ${deliveryCoverage.DELIVERY_RADIUS_KM} km`}</Text><Text style={s.locate} onPress={locate}>◎  Use my current location</Text>{coords && <><View style={{
            height: 130,
            borderRadius: 10,
            overflow: 'hidden',
            marginTop: 10
          }}><MapView style={{
              flex: 1
            }} initialRegion={{
              latitude: coords.lat,
              longitude: coords.lng,
              latitudeDelta: .008,
              longitudeDelta: .008
            }}><Marker coordinate={{
                latitude: coords.lat,
                longitude: coords.lng
              }} /></MapView></View><Text style={s.locText}>Location pinned on map for your driver.</Text></>}</View><Text style={s.sectionTitle}>Payment method</Text><Pressable onPress={() => setMethod('cod')} style={[s.method, method === 'cod' && s.methodSelected]}><Text style={s.radio}>{method === 'cod' ? '●' : '○'}</Text><View style={{
          flex: 1
        }}><Text style={s.methodTitle}>Cash on delivery</Text><Text style={s.muted}>Pay when your order arrives</Text></View><Text style={{
          fontSize: 18
        }}>💵</Text></Pressable><Pressable onPress={() => setMethod('online')} style={[s.method, method === 'online' && s.methodSelected]}><Text style={s.radio}>{method === 'online' ? '●' : '○'}</Text><View style={{
          flex: 1
        }}><Text style={s.methodTitle}>Pay online</Text><Text style={s.muted}>UPI, cards and more with Razorpay</Text></View><Text style={{
          fontSize: 18
        }}>🔒</Text></Pressable><View style={s.summary}><Row label="Items" value={`₹${total.toFixed(0)}`} /><Row label="Delivery" value={fee ? `₹${fee}` : 'FREE'} /><View style={s.totalRow}><Text style={s.totalLabel}>To pay</Text><Text style={s.totalValue}>₹{(total + fee).toFixed(0)}</Text></View></View><Button title={busy ? 'Placing your order…' : `Place order · ₹${(total + fee).toFixed(0)}`} disabled={busy || !items.length || !deliveryAllowed} onPress={submit} /></ScrollView></KeyboardAvoidingView>;
}
function Orders({
  navigation
}) {
  const {
    data,
    error,
    loading
  } = useLoad('/orders/mine', 10000);
  return <ScrollView style={s.screen} contentContainerStyle={{
    padding: 18
  }}><Text style={s.screenTitle}>Your orders</Text><Text style={s.muted}>From our counter to your kitchen.</Text>{loading ? <ActivityIndicator color={C.green} style={{
      margin: 30
    }} /> : error ? <Text style={s.error}>{error}</Text> : data?.orders?.length ? data.orders.map(o => <Pressable key={o._id} onPress={() => navigation.navigate('OrderDetail', {
      id: o._id
    })} style={s.orderCard}><View style={s.orderTop}><Text style={s.orderNo}>#{o.orderNumber}</Text><Text style={s.status}>{o.status.replaceAll('_', ' ').toUpperCase()}</Text></View><Text style={s.orderItems}>{o.items.map(orderItemLabel).join(' · ')}</Text><View style={s.orderBottom}><Text style={s.muted}>{new Date(o.createdAt).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short'
          })}</Text><Text style={s.price}>₹{o.total}  →</Text></View></Pressable>) : <Empty title="No orders yet" text="Your next fresh favourite is just around the corner." />}</ScrollView>;
}
function OrderDetail({
  route
}) {
  const {
      data,
      error,
      loading
    } = useLoad(`/orders/${route.params.id}`, 10000),
    o = data?.order;
  return <ScrollView style={s.screen} contentContainerStyle={{
    padding: 18
  }}>{loading ? <ActivityIndicator color={C.green} style={{
      margin: 30
    }} /> : error ? <Text style={s.error}>{error}</Text> : o && <><Text style={s.screenTitle}>Order #{o.orderNumber}</Text><Text style={s.status}>{o.status.replaceAll('_', ' ').toUpperCase()}</Text><View style={s.summary}>{o.statusHistory?.map((x, i) => <View key={i} style={s.timeline}><View style={s.timelineDot} /><View style={{
            flex: 1
          }}><Text style={s.methodTitle}>{x.status.replaceAll('_', ' ')}</Text><Text style={s.muted}>{new Date(x.at).toLocaleString('en-IN')}</Text></View><Text style={s.timelineCheck}>✓</Text></View>)}</View><View style={s.summary}><Text style={s.summaryTitle}>Your items</Text>{o.items.map((i, n) => <Row key={n} label={`${i.name} × ${i.quantity}`} value={`₹${i.lineTotal}`} />)}</View><View style={s.summary}><Row label="Payment" value={o.paymentStatus.toUpperCase()} /><Row label="Delivery to" value={o.address?.line1 || 'Hosur'} /><View style={s.totalRow}><Text style={s.totalLabel}>Total</Text><Text style={s.totalValue}>₹{o.total}</Text></View></View></>}</ScrollView>;
}
function AccountIcon({ type, color }) {
  if (type === 'orders') {
    return <View style={[s.accountIconReceipt, { borderColor: color }]}><View style={[s.accountIconLine, { backgroundColor: color }]} /><View style={[s.accountIconLine, { backgroundColor: color }]} /><View style={[s.accountIconLineShort, { backgroundColor: color }]} /></View>;
  }
  if (type === 'support') {
    return <View style={[s.accountIconHelp, { borderColor: color }]}><Text style={[s.accountIconQuestion, { color }]}>?</Text></View>;
  }
  return <View style={s.accountIconLogout}><View style={[s.accountIconDoor, { borderColor: color }]} /><Text style={[s.accountIconArrow, { color }]}>→</Text></View>;
}
function Account({
  navigation
}) {
  const {
    user,
    signOut
  } = useAuth();
  return <ScrollView style={s.screen} contentContainerStyle={{
    padding: 18
  }}><Text style={s.screenTitle}>Your account</Text><View style={s.accountCard}>{!user && <Button title="Sign in or create an account" onPress={() => navigation.navigate('Login')} />}<View style={s.accountAvatar}><Text style={{
          fontSize: 22,
          color: C.green
        }}>{user?.name?.[0]?.toUpperCase()}</Text></View><Text style={s.accountName}>{user?.name}</Text><Text style={s.muted}>{user?.phone}</Text></View><Pressable onPress={() => navigation.navigate('Orders')} style={s.menuRow}><AccountIcon type="orders" color={C.green} /><Text style={s.menuLabel}>Order history</Text><Text style={s.menuArrow}>›</Text></Pressable><Pressable onPress={() => Alert.alert('Asian Chicken Centre', 'Fresh chicken, local to Hosur.\n\nNeed help? Call our store during business hours.')} style={s.menuRow}><AccountIcon type="support" color={C.green} /><Text style={s.menuLabel}>Help & support</Text><Text style={s.menuArrow}>›</Text></Pressable><Pressable onPress={() => Alert.alert('Sign out', 'Are you sure you want to sign out?', [{
      text: 'Cancel',
      style: 'cancel'
    }, {
      text: 'Sign out',
      style: 'destructive',
      onPress: signOut
    }])} style={s.menuRow}><AccountIcon type="logout" color={C.red} /><Text style={[s.menuLabel, {
        color: C.red
      }]}>Sign out</Text></Pressable><Text style={s.about}>ASIAN CHICKEN CENTRE  ·  HOSUR, TAMIL NADU</Text></ScrollView>;
}
function Empty({
  title,
  text
}) {
  return <View style={s.empty}><Text style={s.emptyEmoji}>🧺</Text><Text style={s.emptyTitle}>{title}</Text><Text style={s.emptyText}>{text}</Text></View>;
}

// -----------------------------------------------------------------------------
// Navigation and delivery screen
// -----------------------------------------------------------------------------

function TabShell({
  navigation
}) {
  const {
    count
  } = useCart();
  const insets = useSafeAreaInsets();
  return <Tabs.Navigator screenOptions={({
    route
  }) => ({
    headerShown: false,
    tabBarActiveTintColor: C.green,
    tabBarInactiveTintColor: '#9ba295',
    tabBarStyle: {
      height: 62 + insets.bottom,
      paddingTop: 7,
      paddingBottom: 8 + insets.bottom,
      borderTopColor: C.line,
      backgroundColor: '#fff'
    },
    tabBarLabelStyle: {
      fontSize: 10,
      fontWeight: '600'
    },
    tabBarIcon: ({
      color,
      size
    }) => route.name === 'Account' ? <View style={{
      width: size - 2,
      height: size - 2,
      alignItems: 'center',
      justifyContent: 'center'
    }}><View style={{
      width: size * 0.3,
      height: size * 0.3,
      borderWidth: 1.5,
      borderColor: color,
      borderRadius: size,
      marginBottom: 2
    }} /><View style={{
      width: size * 0.64,
      height: size * 0.34,
      borderTopWidth: 1.5,
      borderLeftWidth: 1.5,
      borderRightWidth: 1.5,
      borderColor: color,
      borderTopLeftRadius: size,
      borderTopRightRadius: size
    }} /></View> : <Text style={{
      fontSize: size - 2,
      color
    }}>{route.name === 'Home' ? '\u2302' : route.name === 'Basket' ? '\u2667' : '\u25A4'}</Text>
  })}><Tabs.Screen name="Home" component={Home} /><Tabs.Screen name="Basket" component={CartScreen} options={{
      tabBarBadge: count || undefined
    }} /><Tabs.Screen name="Orders" component={Orders} /><Tabs.Screen name="Account" component={Account} /></Tabs.Navigator>;
}
function Login({
  navigation
}) {
  const {
      signIn,
      signUp,
      signUpStart
    } = useAuth(),
    [mode, setMode] = useState('login'),
    [name, setName] = useState(''),
    [phone, setPhone] = useState(''),
    [password, setPassword] = useState(''),
    [otpCode, setOtpCode] = useState(''),
    [otpSent, setOtpSent] = useState(false),
    [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!isValidPhone(phone)) {
      Alert.alert('Invalid phone number', 'Enter a valid 10-digit phone number.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        await signIn({
          phone,
          password
        });
        navigation.goBack();
      } else if (!otpSent) {
        await signUpStart({ name: name.trim(), phone, password });
        setOtpSent(true);
      } else {
        await signUp({ name: name.trim(), phone, password, code: otpCode });
        navigation.goBack();
      }
    } catch (e) {
      const message = e.response?.data?.message || (e.response ? `Request failed (${e.response.status}). Please try again.` : 'Cannot reach the server. Check that the API is running and the app uses the correct API URL.');
      Alert.alert('Could not continue', message);
    } finally {
      setBusy(false);
    }
  };
  const resendCode = async () => {
    setBusy(true);
    try {
      await signUpStart({ name: name.trim(), phone, password });
      Alert.alert('Code sent', `A new verification code was sent to +91 ${phone}.`);
    } catch (e) {
      Alert.alert('Could not send code', e.response?.data?.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };
  return <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={{
      padding: 22,
      paddingTop: 50
    }}>
      <Text style={{
        fontSize: 36
      }}>🐓</Text>
      <Text style={s.heroOver}>ASIAN CHICKEN CENTRE</Text>
      <Text style={[s.screenTitle, {
        marginTop: 9
      }]}>{mode === 'login' ? 'Welcome back.' : 'Let’s get to know you.'}</Text>
      <Text style={s.muted}>{mode === 'login' ? 'Sign in to see your orders and favourites.' : 'Create an account for fresh Hosur deliveries.'}</Text>
      <View style={{
        marginTop: 28
      }}>
        {mode === 'register' && <Field label="YOUR NAME" value={name} editable={!otpSent} onChangeText={setName} placeholder="Name" />}
        <Field label="PHONE NUMBER" value={phone} onChangeText={value => {
          setPhone(sanitizePhone(value));
        }} editable={!otpSent} keyboardType="phone-pad" maxLength={10} placeholder="10-digit phone number" />
        {mode === 'login' && <Field label="PASSWORD" value={password} onChangeText={setPassword} secureTextEntry placeholder="Your password" />}
        {mode === 'register' && <Field label="PASSWORD" value={password} editable={!otpSent} onChangeText={setPassword} secureTextEntry placeholder="At least 8 characters" />}
        {mode === 'register' && otpSent && <><Text style={s.muted}>Enter the verification code sent to +91 {phone}.</Text><Field label="VERIFICATION CODE" value={otpCode} onChangeText={value => setOtpCode(value.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={10} placeholder="Enter OTP" /></>}
      </View>
      <Button title={busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : otpSent ? 'Verify & create account' : 'Send verification code'} disabled={busy || mode === 'register' && otpSent && !otpCode} onPress={submit} />
      {mode === 'register' && otpSent && <Text style={s.switchAuth} onPress={resendCode}>Resend verification code</Text>}
      {mode === 'register' && otpSent && <Text style={s.switchAuth} onPress={() => {
        setOtpSent(false);
        setOtpCode('');
      }}>Change sign-up details</Text>}
      <Text style={s.switchAuth} onPress={() => {
        setMode(mode === 'login' ? 'register' : 'login');
        setPassword('');
        setName('');
        setOtpSent(false);
        setOtpCode('');
      }}>{mode === 'login' ? "New around here? Create an account" : "Back to sign in"}</Text>
      <Text style={s.finePrint}>By continuing, you agree to our Terms of Service and Privacy Policy.</Text>
    </ScrollView>
  </KeyboardAvoidingView>;
}
function DeliveryHome() {
  const {
    data,
    error,
    loading,
    reload
  } = useLoad('/delivery/orders');
  const [busy, setBusy] = useState('');
  const update = async order => {
    const status = order.status === 'ready' ? 'out_for_delivery' : 'delivered';
    setBusy(order._id);
    try {
      await API.patch(`/delivery/orders/${order._id}/status`, {
        status
      });
      reload();
    } catch (e) {
      Alert.alert('Could not update order', e.response?.data?.message || 'Please try again.');
    } finally {
      setBusy('');
    }
  };
  return <ScrollView style={s.screen} contentContainerStyle={{
    padding: 18,
    paddingTop: 24
  }}><Text style={s.heroOver}>ASIAN CHICKEN CENTRE · DELIVERY</Text><Text style={[s.screenTitle, {
      marginTop: 8
    }]}>Your deliveries</Text><Text style={s.muted}>Orders assigned to you and ready to go.</Text>{loading ? <ActivityIndicator color={C.green} style={{
      margin: 30
    }} /> : error ? <Text style={s.error}>{error}</Text> : data?.orders?.length ? data.orders.map(o => <View key={o._id} style={s.orderCard}><View style={s.orderTop}><Text style={s.orderNo}>#{o.orderNumber}</Text><Text style={s.status}>{o.status.replaceAll('_', ' ').toUpperCase()}</Text></View><Text style={[s.methodTitle, {
        marginTop: 12
      }]}>{o.customer?.name || 'Customer'} · {o.customer?.phone || 'No phone'}</Text><Text style={s.orderItems}>{o.address?.line1 || 'Address not provided'}{o.address?.city ? `, ${o.address.city}` : ''}</Text>{(o.address?.location?.lat != null || o.address?.line1) && <Pressable onPress={() => {
        const destination = o.address?.location?.lat != null ? String(o.address.location.lat) + ',' + String(o.address.location.lng) : o.address.line1;
        Linking.openURL('https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(destination) + '&travelmode=driving');
      }} style={{
        marginTop: 9,
        alignSelf: 'flex-start',
        backgroundColor: C.pale,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 6
      }}><Text style={s.link}>Open delivery route in Maps</Text></Pressable>}<Text style={s.orderItems}>{o.items.map(orderItemLabel).join(' · ')}</Text><View style={s.orderBottom}><Text style={s.price}>₹{o.total}</Text><Button title={busy === o._id ? 'Updating…' : o.status === 'ready' ? 'Start delivery' : 'Mark delivered'} disabled={!!busy} onPress={() => update(o)} /></View></View>) : <Empty title="All caught up" text="New delivery assignments will show up here." />}<Pressable onPress={reload} style={{
      padding: 14,
      alignItems: 'center'
    }}><Text style={s.link}>Refresh deliveries</Text></Pressable></ScrollView>;
}
function BrandIntro() {
  const reveal = useRef(new Animated.Value(0)).current;
  const subtitleReveal = useRef(new Animated.Value(0)).current;
  const textureSweep = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.parallel([
      Animated.sequence([
        Animated.delay(150),
        Animated.timing(reveal, {
          toValue: 1,
          duration: 700,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true
        })
      ]),
      Animated.sequence([
        Animated.delay(700),
        Animated.timing(subtitleReveal, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true
        })
      ]),
      Animated.sequence([
        Animated.delay(100),
        Animated.timing(textureSweep, {
          toValue: 1,
          duration: 2100,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true
        })
      ])
    ]);
    animation.start();
    return () => animation.stop();
  }, [reveal, subtitleReveal, textureSweep]);

  const titleOffset = reveal.interpolate({
    inputRange: [0, 1],
    outputRange: [20, 0]
  });
  const subtitleOffset = subtitleReveal.interpolate({
    inputRange: [0, 1],
    outputRange: [8, 0]
  });
  const sweepOffset = textureSweep.interpolate({
    inputRange: [0, 1],
    outputRange: [-320, 320]
  });
  const textureRows = Array.from({ length: 9 }, (_, index) => index);

  return <View style={s.brandIntro}>
    <View style={s.brandTextureCard}>
      {textureRows.map(index => <View key={index} style={[s.brandTextureLine, {
        top: 24 + index * 30,
        left: index % 2 ? 18 : 34,
        right: index % 2 ? 34 : 18
      }]} />)}
      <Animated.View style={[s.brandTextureSweep, {
        transform: [{ translateX: sweepOffset }, { rotate: '18deg' }]
      }]} />
      <Animated.View style={[s.brandLockup, {
        opacity: reveal,
        transform: [{ translateY: titleOffset }, {
          scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] })
        }]
      }]}>
        <View style={s.brandEmblem}><Text style={s.brandEmblemText}>ACC</Text></View>
        <Text style={s.brandTitle}>ASIAN CHICKEN{'\n'}CENTRE</Text>
        <View style={s.brandDivider}>
          <View style={s.brandDividerLine} />
          <View style={s.brandDividerMark} />
          <View style={s.brandDividerLine} />
        </View>
        <Animated.Text style={[s.brandSubtitle, {
          opacity: subtitleReveal,
          transform: [{ translateY: subtitleOffset }]
        }]}>FRESH CHICKEN</Animated.Text>
      </Animated.View>
    </View>
    <Animated.Text style={[s.brandFootnote, { opacity: subtitleReveal }]}>FRESH · LOCAL · HOSUR</Animated.Text>
  </View>;
}

function AppNav() {
  const {
    user,
    ready
  } = useAuth();
  const [introComplete, setIntroComplete] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIntroComplete(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  const CheckoutScreen = user ? Checkout : Login;
  if (!introComplete) return <BrandIntro />;
  if (!ready) return <View style={s.loading}><ActivityIndicator color={C.green} size="large" /></View>;
  return <NavigationContainer><Stack.Navigator screenOptions={{
      headerStyle: {
        backgroundColor: C.cream
      },
      headerShadowVisible: false,
      headerTintColor: C.deep,
      headerTitleStyle: {
        fontWeight: '700'
      }
    }}><Stack.Screen name="Store" component={user?.role === 'delivery' ? DeliveryHome : TabShell} options={{
        headerShown: false
      }} /><Stack.Screen name="Login" component={Login} options={{
        title: ''
      }} /><Stack.Screen name="Checkout" component={CheckoutScreen} options={{
        title: 'Checkout'
      }} /><Stack.Screen name="OrderDetail" component={OrderDetail} options={{
        title: 'Order details'
      }} /></Stack.Navigator>{!user && <Pressable onPress={() => {}} style={{
      position: 'absolute',
      top: -100
    }} />}</NavigationContainer>;
}
function PushRegistration() {
  const {
    user
  } = useAuth();
  useEffect(() => {
    if (!user || !process.env.EXPO_PUBLIC_EAS_PROJECT_ID) return;
    let alive = true;
    (async () => {
      try {
        const Notifications = await import('expo-notifications');
        Notifications.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowAlert: true,
            shouldPlaySound: true,
            shouldSetBadge: false
          })
        });
        const permission = await Notifications.getPermissionsAsync();
        let status = permission.status;
        if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
        if (status !== 'granted') return;
        const token = await Notifications.getExpoPushTokenAsync({
          projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID
        });
        if (alive) await API.patch('/auth/me', {
          pushToken: token.data
        });
      } catch (error) {
        console.warn('Push notifications are unavailable', error.message);
      }
    })();
    return () => {
      alive = false;
    };
  }, [user?.id]);
  return null;
}

// -----------------------------------------------------------------------------
// Application root
// -----------------------------------------------------------------------------

export default function App() {
  return <SafeAreaProvider><StatusBar barStyle="dark-content" backgroundColor={C.cream} /><Providers><PushRegistration /><AppNav /></Providers></SafeAreaProvider>;
}

// -----------------------------------------------------------------------------
// Styles
// -----------------------------------------------------------------------------

const s = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: C.cream
  },
  hero: {
    margin: 16,
    marginBottom: 23,
    padding: 20,
    paddingBottom: 15,
    backgroundColor: '#315f42',
    borderRadius: 18,
    overflow: 'hidden'
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },
  heroOver: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.6,
    color: '#d6b873'
  },
  heroTitle: {
    fontSize: 28,
    lineHeight: 33,
    fontWeight: '800',
    color: '#fff',
    marginTop: 10
  },
  heroSub: {
    fontSize: 11,
    color: '#d8e4d7',
    marginTop: 7
  },
  heroMark: {
    width: 56,
    height: 56,
    backgroundColor: '#ffffff20',
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center'
  },
  heroFoot: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 20
  },
  heroChip: {
    fontSize: 9,
    color: '#e1eddf',
    backgroundColor: '#ffffff1a',
    paddingVertical: 7,
    paddingHorizontal: 9,
    borderRadius: 14
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    marginBottom: 14
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: C.deep
  },
  muted: {
    fontSize: 11,
    color: C.muted,
    marginTop: 4
  },
  link: {
    fontSize: 10,
    color: C.green,
    fontWeight: '700'
  },
  chip: {
    fontSize: 10,
    color: '#778071',
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: C.line,
    overflow: 'hidden'
  },
  chipActive: {
    backgroundColor: C.green,
    color: '#fff',
    borderColor: C.green
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 13,
    gap: 10
  },
  productCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: C.line
  },
  productImage: {
    height: 105,
    backgroundColor: '#f1f0e8',
    alignItems: 'center',
    justifyContent: 'center'
  },
  freshTag: {
    position: 'absolute',
    left: 8,
    top: 8,
    color: '#527b50',
    fontWeight: '800',
    fontSize: 7,
    letterSpacing: .8,
    backgroundColor: '#ffffffdd',
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 4
  },
  productBody: {
    padding: 10
  },
  productCat: {
    fontSize: 8,
    fontWeight: '700',
    color: '#bf8c4d',
    letterSpacing: .5
  },
  productName: {
    fontSize: 13,
    fontWeight: '800',
    color: C.deep,
    marginTop: 4
  },
  productDesc: {
    fontSize: 9,
    lineHeight: 13,
    color: C.muted,
    marginTop: 4,
    minHeight: 26
  },
  stockInfo: {
    fontSize: 9,
    fontWeight: '700',
    color: C.green,
    marginTop: 7
  },
  stockInfoLow: {
    color: C.red
  },
  productFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10
  },
  price: {
    fontSize: 14,
    fontWeight: '800',
    color: C.deep
  },
  unit: {
    fontSize: 9,
    fontWeight: '400',
    color: C.muted
  },
  addBtn: {
    backgroundColor: C.pale,
    borderRadius: 6,
    paddingVertical: 6,
    paddingHorizontal: 9
  },
  addBtnDisabled: {
    backgroundColor: '#f0f0ed'
  },
  addText: {
    color: C.green,
    fontWeight: '800',
    fontSize: 10
  },
  addTextDisabled: {
    color: C.muted
  },
  screenTitle: {
    fontSize: 23,
    fontWeight: '800',
    color: C.deep,
    letterSpacing: -.5
  },
  empty: {
    alignItems: 'center',
    padding: 34,
    marginTop: 18,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line
  },
  emptyEmoji: {
    fontSize: 36
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: C.deep,
    marginTop: 11
  },
  emptyText: {
    fontSize: 11,
    color: C.muted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 17
  },
  cartItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    padding: 12,
    borderRadius: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: C.line
  },
  cartPic: {
    width: 48,
    height: 48,
    borderRadius: 9,
    backgroundColor: '#f5f0e6',
    alignItems: 'center',
    justifyContent: 'center'
  },
  qty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    marginTop: 8
  },
  qtyButton: {
    color: C.green,
    fontWeight: '800',
    fontSize: 19,
    paddingHorizontal: 4
  },
  qtyText: {
    fontWeight: '700',
    color: C.deep,
    fontSize: 12
  },
  summary: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.line,
    marginTop: 15,
    marginBottom: 15
  },
  summaryTitle: {
    fontWeight: '800',
    color: C.deep,
    fontSize: 13,
    marginBottom: 9
  },
  deliveryOffer: {
    backgroundColor: C.pale,
    borderRadius: 8,
    padding: 10,
    marginBottom: 7
  },
  deliveryOfferText: {
    color: C.green,
    fontSize: 10,
    fontWeight: '700'
  },
  deliveryProgressTrack: {
    height: 5,
    backgroundColor: '#dce8da',
    borderRadius: 3,
    overflow: 'hidden',
    marginTop: 8
  },
  deliveryProgressFill: {
    height: '100%',
    backgroundColor: C.green,
    borderRadius: 3
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7
  },
  rowValue: {
    fontSize: 11,
    color: C.deep,
    fontWeight: '600'
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderColor: C.line,
    marginTop: 6,
    paddingTop: 12
  },
  totalLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: C.deep
  },
  totalValue: {
    fontSize: 16,
    fontWeight: '800',
    color: C.green
  },
  button: {
    minHeight: 47,
    backgroundColor: C.green,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    paddingHorizontal: 15
  },
  buttonText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#fff'
  },
  secondary: {
    backgroundColor: C.pale
  },
  label: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: .8,
    color: '#788174',
    marginBottom: 6
  },
  input: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 7,
    minHeight: 42,
    paddingHorizontal: 11,
    paddingVertical: 9,
    color: C.deep,
    backgroundColor: '#fff',
    fontSize: 12
  },
  formCard: {
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.line,
    marginTop: 19
  },
  locate: {
    color: C.green,
    fontWeight: '700',
    fontSize: 11,
    marginTop: 2
  },
  locText: {
    color: C.muted,
    fontSize: 9,
    marginTop: 6
  },
  deliveryNotice: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 15,
    marginTop: -6,
    marginBottom: 10
  },
  deliveryNoticeOk: {
    color: C.green
  },
  deliveryNoticeError: {
    color: '#b43a32',
    fontWeight: '700'
  },
  method: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 13,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: '#fff',
    marginTop: 9
  },
  methodSelected: {
    borderColor: C.green,
    backgroundColor: '#f5f9f3'
  },
  radio: {
    fontSize: 17,
    color: C.green
  },
  methodTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: C.deep
  },
  orderCard: {
    backgroundColor: '#fff',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.line,
    marginTop: 12
  },
  orderTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  orderNo: {
    fontSize: 12,
    fontWeight: '800',
    color: C.deep
  },
  status: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: .6,
    color: C.green,
    backgroundColor: C.pale,
    alignSelf: 'flex-start',
    padding: 6,
    borderRadius: 5,
    overflow: 'hidden',
    marginTop: 6
  },
  orderItems: {
    fontSize: 10,
    color: '#687264',
    marginTop: 11
  },
  orderBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    borderTopWidth: 1,
    borderColor: C.line,
    paddingTop: 9
  },
  timeline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderColor: C.line
  },
  timelineDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: C.green
  },
  timelineCheck: {
    color: C.green,
    fontWeight: '800'
  },
  accountCard: {
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 22,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    marginVertical: 16
  },
  accountAvatar: {
    width: 58,
    height: 58,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.pale
  },
  accountName: {
    fontSize: 16,
    fontWeight: '800',
    color: C.deep,
    marginTop: 9
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderColor: C.line
  },
  accountIconReceipt: {
    width: 16,
    height: 19,
    borderWidth: 1.7,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2
  },
  accountIconLine: {
    width: 9,
    height: 1.5,
    borderRadius: 1
  },
  accountIconLineShort: {
    width: 6,
    height: 1.5,
    borderRadius: 1,
    alignSelf: 'flex-start',
    marginLeft: 3
  },
  accountIconHelp: {
    width: 19,
    height: 19,
    borderWidth: 1.7,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  accountIconQuestion: {
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 15
  },
  accountIconLogout: {
    width: 20,
    height: 20,
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative'
  },
  accountIconDoor: {
    width: 8,
    height: 16,
    borderLeftWidth: 1.7,
    borderTopWidth: 1.7,
    borderBottomWidth: 1.7,
    borderRadius: 1
  },
  accountIconArrow: {
    marginLeft: -1,
    fontSize: 19,
    fontWeight: '500',
    lineHeight: 20
  },
  menuLabel: {
    fontWeight: '600',
    fontSize: 12,
    color: C.deep,
    flex: 1
  },
  menuArrow: {
    fontSize: 22,
    color: '#9ba295'
  },
  about: {
    fontSize: 8,
    color: '#a0a79c',
    letterSpacing: 1,
    textAlign: 'center',
    marginTop: 25
  },
  error: {
    color: C.red,
    padding: 18,
    textAlign: 'center',
    fontSize: 12
  },
  brandIntro: {
    flex: 1,
    backgroundColor: C.cream,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24
  },
  brandTextureCard: {
    width: '100%',
    maxWidth: 320,
    height: 320,
    borderRadius: 34,
    backgroundColor: '#315f42',
    borderWidth: 1,
    borderColor: '#527b5a',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1e3c2a',
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 7
  },
  brandTextureLine: {
    position: 'absolute',
    height: 1,
    backgroundColor: '#c6d6b8',
    opacity: 0.1
  },
  brandTextureSweep: {
    position: 'absolute',
    top: -50,
    bottom: -50,
    width: 48,
    backgroundColor: '#ffffff18',
    shadowColor: '#e8d29b',
    shadowOpacity: 0.55,
    shadowRadius: 16,
    elevation: 3
  },
  brandLockup: {
    alignItems: 'center',
    paddingHorizontal: 18
  },
  brandEmblem: {
    width: 62,
    height: 62,
    borderRadius: 22,
    backgroundColor: '#d5a35b',
    borderWidth: 2,
    borderColor: '#f0d7a2',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22
  },
  brandEmblemText: {
    color: '#fffaf0',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 1
  },
  brandTitle: {
    color: '#fffdf5',
    fontSize: 27,
    lineHeight: 34,
    fontWeight: '900',
    letterSpacing: 1.6,
    textAlign: 'center'
  },
  brandDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 18,
    marginBottom: 15
  },
  brandDividerLine: {
    width: 42,
    height: 1,
    backgroundColor: '#d5a35b',
    opacity: 0.8
  },
  brandDividerMark: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#e6c27f'
  },
  brandSubtitle: {
    color: '#f0d7a2',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 3.2
  },
  brandFootnote: {
    color: C.green,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
    marginTop: 26
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.cream
  },
  switchAuth: {
    textAlign: 'center',
    color: C.green,
    fontWeight: '700',
    fontSize: 11,
    marginTop: 18
  },
  finePrint: {
    color: '#a0a79c',
    fontSize: 9,
    textAlign: 'center',
    marginTop: 21,
    lineHeight: 14
  }
});
