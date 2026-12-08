import React, { useState, useEffect, useMemo } from 'react';
import {
  LayoutDashboard,
  Scale,
  Shirt,
  Users,
  Package,
  BarChart3,
  Receipt,
  TrendingUp,
  Settings,
  LogOut,
  Plus,
  Minus,
  Trash2,
  Printer,
  Search,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Wind,
  Flower2,
  Droplets,
  Sun,
  UserCheck,
  Wallet,
  CreditCard,
  QrCode,
  ShieldCheck,
  Store,
  Calendar,
  ArrowUpRight,
  ArrowDownRight,
  Menu,
  X,
  Edit3,
  Save,
  Cloud,
  Clock,
  Share2,
  ChevronLeft,
  ChevronRight,
  UserPlus,
} from 'lucide-react';
import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  disableNetwork,
} from 'firebase/firestore';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged,
  User,
} from 'firebase/auth';

// ============================================================================
// KONFIGURASI FIREBASE & SINKRONISASI CLOUD
// ============================================================================
const hasRuntimeFirebaseConfig =
  typeof window !== 'undefined' && Boolean((window as any).__firebase_config);

const firebaseConfig = hasRuntimeFirebaseConfig
  ? JSON.parse((window as any).__firebase_config)
  : {
      apiKey: 'AIzaSyDemoCipasungLaundryKey',
      authDomain: 'cipasung-laundry.firebaseapp.com',
      projectId: 'cipasung-laundry',
      storageBucket: 'cipasung-laundry.appspot.com',
      messagingSenderId: '1029384756',
      appId: '1:1029384756:web:abcdef123456',
    };

const appId =
  typeof window !== 'undefined' && (window as any).__app_id
    ? (window as any).__app_id
    : 'cipasung-laundry-v1';

const initialAuthToken =
  typeof window !== 'undefined' && (window as any).__initial_auth_token
    ? (window as any).__initial_auth_token
    : undefined;

let db: ReturnType<typeof getFirestore> | null = null;
let auth: ReturnType<typeof getAuth> | null = null;

try {
  // Hubungkan ke Firebase Auth & Firestore ketika konfigurasi runtime tersedia
  if (hasRuntimeFirebaseConfig) {
    const firebaseApp =
      getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    db = getFirestore(firebaseApp);
    auth = getAuth(firebaseApp);

    const isOfflineBrowser = typeof navigator !== 'undefined' && !navigator.onLine;
    if (isOfflineBrowser) {
      disableNetwork(db).catch(() => {});
    }
  }
} catch (err) {
  console.warn('Mode lokal aktif (Firebase belum dikonfigurasi):', err);
}

// ============================================================================
// TIPE DATA & INTERFACE
// ============================================================================
type UserRole = 'admin' | 'kasir';

interface StaffUser {
  id: string;
  name: string;
  role: UserRole;
  pin: string;
  shift: string;
}

interface ServiceItem {
  id: string;
  name: string;
  category: 'kiloan' | 'satuan';
  price: number;
  unit: 'kg' | 'pcs';
  duration: string;
}

interface PerfumeOption {
  id: string;
  name: string;
  description: string;
  iconName: 'flower' | 'wind' | 'droplets' | 'sparkles' | 'sun';
}

interface CartItem {
  serviceId: string;
  name: string;
  category: 'kiloan' | 'satuan';
  price: number;
  unit: 'kg' | 'pcs';
  quantity: number;
}

interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  isMember: boolean;
  memberPackage?: '20kg' | '30kg';
  remainingQuotaKg?: number;
  points: number;
  totalOrders: number;
  createdAt: string;
}

interface Transaction {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  isMember: boolean;
  memberPackage?: '20kg' | '30kg';
  quotaUsedKg?: number;
  remainingQuotaAfter?: number;
  items: CartItem[];
  perfume: string;
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: 'Tunai' | 'QRIS' | 'Transfer' | 'Bayar Akhir';
  amountPaid: number;
  changeAmount: number;
  paymentStatus: 'Lunas' | 'Bayar Akhir';
  status: 'Diproses' | 'Siap Ambil' | 'Selesai';
  cashierName: string;
  createdAt: string;
}

interface InventoryItem {
  id: string;
  name: string;
  category: 'Deterjen' | 'Parfum' | 'Kemasan' | 'Lainnya';
  stock: number;
  minStock: number;
  unit: string;
  costPerUnit: number;
  updatedAt: string;
}

interface ExpenseItem {
  id: string;
  title: string;
  category: 'Bahan Baku' | 'Listrik & Air' | 'Gaji Karyawan' | 'Perawatan Mesin' | 'Lain-lain';
  amount: number;
  notes: string;
  recordedBy: string;
  createdAt: string;
}

type ActiveMenu =
  | 'dashboard'
  | 'kasir'
  | 'pelanggan'
  | 'stok'
  | 'omzet'
  | 'pengeluaran'
  | 'keuntungan'
  | 'pengaturan'
  | 'owner_kasir';

// ============================================================================
// DATA AWAL (SEED DATA)
// ============================================================================
const INITIAL_STAFF_ACCOUNTS: StaffUser[] = [
  { id: 'staff-1', name: 'H. Ahmad Fauzi (Admin)', role: 'admin', pin: '1234', shift: 'Full Time' },
  { id: 'staff-2', name: 'Siti Nurhaliza (Kasir 1)', role: 'kasir', pin: '1111', shift: 'Pagi (07:00 - 15:00)' },
  { id: 'staff-3', name: 'Rian Hidayat (Kasir 2)', role: 'kasir', pin: '2222', shift: 'Sore (15:00 - 22:00)' },
];

interface OwnerProfile {
  name: string;
  phone: string;
  outletName: string;
  address: string;
}

const INITIAL_OWNER_PROFILE: OwnerProfile = {
  name: 'H. Ahmad Fauzi',
  phone: '0812-3456-7890',
  outletName: 'CIPASUNG LAUNDRY',
  address: 'Jl. Raya Cipasung, Singaparna - Tasikmalaya',
};

const INITIAL_SERVICES: ServiceItem[] = [
  { id: 'srv-1', name: 'Cuci Komplit Reguler', category: 'kiloan', price: 7000, unit: 'kg', duration: '2 Hari' },
  { id: 'srv-2', name: 'Cuci Komplit Express', category: 'kiloan', price: 12000, unit: 'kg', duration: '6 Jam' },
  { id: 'srv-3', name: 'Setrika Saja', category: 'kiloan', price: 5000, unit: 'kg', duration: '1 Hari' },
  { id: 'srv-4', name: 'Bedcover Besar', category: 'satuan', price: 25000, unit: 'pcs', duration: '2 Hari' },
  { id: 'srv-5', name: 'Jas / Blazer', category: 'satuan', price: 20000, unit: 'pcs', duration: '2 Hari' },
  { id: 'srv-6', name: 'Cuci Sepatu', category: 'satuan', price: 25000, unit: 'pcs', duration: '3 Hari' },
];

const PERFUME_OPTIONS: PerfumeOption[] = [
  { id: 'perf-1', name: 'Sakura Blossom', description: 'Aroma bunga sakura segar & lembut', iconName: 'flower' },
  { id: 'perf-2', name: 'Ocean Breeze', description: 'Kesegaran angin laut yang bersih', iconName: 'wind' },
  { id: 'perf-3', name: 'Lavender Mist', description: 'Wangi lavender menenangkan', iconName: 'droplets' },
  { id: 'perf-4', name: 'Fresh Cotton', description: 'Aroma kapas bersih tahan lama', iconName: 'sparkles' },
  { id: 'perf-5', name: 'Morning Sun', description: 'Kehangatan aroma pagi cerah', iconName: 'sun' },
];

const INITIAL_CUSTOMERS: Customer[] = [
  {
    id: 'cust-1',
    name: 'Ibu Siti Aminah',
    phone: '0812-2345-6789',
    address: 'Kp. Cipasung No. 12, Singaparna',
    isMember: true,
    memberPackage: '20kg',
    remainingQuotaKg: 14.5,
    points: 45,
    totalOrders: 6,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'cust-2',
    name: 'Bapak Dedi Mulyadi',
    phone: '0852-9876-5432',
    address: 'Jl. Raya Cipasung, Singaparna',
    isMember: true,
    memberPackage: '30kg',
    remainingQuotaKg: 24,
    points: 80,
    totalOrders: 9,
    createdAt: new Date().toISOString(),
  },
];

const INITIAL_TRANSACTIONS: Transaction[] = [
  {
    id: 'trx-seed-1',
    invoiceNumber: 'CPL-20261208-001',
    customerId: 'cust-1',
    customerName: 'Ibu Siti Aminah',
    customerPhone: '0812-2345-6789',
    customerAddress: 'Kp. Cipasung No. 12, Singaparna',
    isMember: true,
    memberPackage: '20kg',
    quotaUsedKg: 3,
    remainingQuotaAfter: 14.5,
    items: [
      {
        serviceId: 'srv-1',
        name: 'Cuci Komplit Reguler',
        category: 'kiloan',
        price: 7000,
        unit: 'kg',
        quantity: 3,
      },
    ],
    perfume: 'Sakura Blossom',
    subtotal: 21000,
    discount: 21000,
    total: 0,
    paymentMethod: 'Tunai',
    amountPaid: 0,
    changeAmount: 0,
    paymentStatus: 'Lunas',
    status: 'Diproses',
    cashierName: 'Siti Nurhaliza (Kasir 1)',
    createdAt: new Date().toISOString(),
  },
];

const INITIAL_INVENTORY: InventoryItem[] = [
  {
    id: 'inv-1',
    name: 'Deterjen Cair Matic',
    category: 'Deterjen',
    stock: 18,
    minStock: 5,
    unit: 'Liter',
    costPerUnit: 16000,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'inv-2',
    name: 'Parfum Laundry Sakura',
    category: 'Parfum',
    stock: 4,
    minStock: 5,
    unit: 'Liter',
    costPerUnit: 28000,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'inv-3',
    name: 'Plastik Packing Laundry',
    category: 'Kemasan',
    stock: 12,
    minStock: 4,
    unit: 'Pack',
    costPerUnit: 14000,
    updatedAt: new Date().toISOString(),
  },
];

const INITIAL_EXPENSES: ExpenseItem[] = [
  {
    id: 'exp-1',
    title: 'Pembelian Plastik & Hanger',
    category: 'Bahan Baku',
    amount: 65000,
    notes: 'Stok kemasan mingguan',
    recordedBy: 'H. Ahmad Fauzi (Admin)',
    createdAt: new Date().toISOString(),
  },
];

const formatRupiah = (amount: number): string => {
  const safeNum = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safeNum);
};

const formatDateTime = (isoString: string): string => {
  try {
    return new Date(isoString).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
};

const formatDateOnly = (isoString: string): string => {
  try {
    return new Date(isoString).toLocaleDateString('id-ID', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return isoString;
  }
};

const formatTimeOnly = (isoString: string): string => {
  try {
    return new Date(isoString).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
};

const isSameDay = (d1: Date, d2: Date): boolean =>
  d1.getFullYear() === d2.getFullYear() &&
  d1.getMonth() === d2.getMonth() &&
  d1.getDate() === d2.getDate();

const isSameMonth = (d1: Date, d2: Date): boolean =>
  d1.getFullYear() === d2.getFullYear() && d1.getMonth() === d2.getMonth();

// Efek suara notifikasi sukses (chime lembut berbasis Web Audio API)
const playCheckoutSuccessSound = () => {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [587.33, 783.99, 1046.5]; // D5 -> G5 -> C6

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.16, now + idx * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 0.36);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.38);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Abaikan jika browser membatasi audio
  }
};

// ============================================================================
// KOMPONEN UTAMA APLIKASI
// ============================================================================
export default function App() {
  // State Autentikasi & Role
  const [staffAccounts, setStaffAccounts] = useState<StaffUser[]>(INITIAL_STAFF_ACCOUNTS);
  const [ownerProfile, setOwnerProfile] = useState<OwnerProfile>(INITIAL_OWNER_PROFILE);
  const [currentUser, setCurrentUser] = useState<StaffUser | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string>(INITIAL_STAFF_ACCOUNTS[0].id);
  const [pinInput, setPinInput] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [firebaseReady, setFirebaseReady] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<'online' | 'local'>('local');

  // Navigasi & UI
  const [activeMenu, setActiveMenu] = useState<ActiveMenu>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // State Data Utama Aplikasi
  const [services, setServices] = useState<ServiceItem[]>(INITIAL_SERVICES);
  const [perfumes, setPerfumes] = useState<PerfumeOption[]>(PERFUME_OPTIONS);
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_TRANSACTIONS);
  const [inventory, setInventory] = useState<InventoryItem[]>(INITIAL_INVENTORY);
  const [expenses, setExpenses] = useState<ExpenseItem[]>(INITIAL_EXPENSES);
  const [activeCategory, setActiveCategory] = useState<'semua' | 'kiloan' | 'satuan'>('semua');

  // State Form Data Owner & Tambah Kasir (Navigasi Garis 3)
  const [ownerNameInput, setOwnerNameInput] = useState<string>(INITIAL_OWNER_PROFILE.name);
  const [ownerPhoneInput, setOwnerPhoneInput] = useState<string>(INITIAL_OWNER_PROFILE.phone);
  const [ownerOutletInput, setOwnerOutletInput] = useState<string>(INITIAL_OWNER_PROFILE.outletName);
  const [ownerAddressInput, setOwnerAddressInput] = useState<string>(INITIAL_OWNER_PROFILE.address);
  const [newCashierName, setNewCashierName] = useState<string>('');
  const [newCashierPin, setNewCashierPin] = useState<string>('');
  const [newCashierShift, setNewCashierShift] = useState<string>('Pagi (07:00 - 15:00)');
  const [serviceSearch, setServiceSearch] = useState<string>('');
  const [serviceSlideIndex, setServiceSlideIndex] = useState<number>(0);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedPerfume, setSelectedPerfume] = useState<string>(PERFUME_OPTIONS[0].name);
  const [newPerfumeName, setNewPerfumeName] = useState<string>('');
  const [newPerfumeIcon, setNewPerfumeIcon] = useState<PerfumeOption['iconName']>('sparkles');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('walk-in');
  const [walkInName, setWalkInName] = useState<string>('');
  const [walkInPhone, setWalkInPhone] = useState<string>('');
  const [walkInAddress, setWalkInAddress] = useState<string>('');
  const [customerAddressInput, setCustomerAddressInput] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'Tunai' | 'QRIS' | 'Transfer' | 'Bayar Akhir'>('Tunai');
  const [amountPaidInput, setAmountPaidInput] = useState<string>('');
  const [receiptTransaction, setReceiptTransaction] = useState<Transaction | null>(null);
  const [lastSavedTransaction, setLastSavedTransaction] = useState<Transaction | null>(null);
  // State Form Pelanggan Baru
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [custIsMember, setCustIsMember] = useState(true);
  const [custMemberPackage, setCustMemberPackage] = useState<'20kg' | '30kg'>('20kg');
  const [custPaymentMethod, setCustPaymentMethod] = useState<'Tunai' | 'Transfer' | 'QRIS'>('Tunai');
  const [custSearch, setCustSearch] = useState('');
  const [custFilterType, setCustFilterType] = useState<'semua' | 'member' | 'non-member'>('semua');

  // State Form Stok
  const [invName, setInvName] = useState('');
  const [invCategory, setInvCategory] = useState<InventoryItem['category']>('Deterjen');
  const [invStock, setInvStock] = useState('');
  const [invMinStock, setInvMinStock] = useState('5');
  const [invUnit, setInvUnit] = useState('Liter');
  const [invCost, setInvCost] = useState('');

  // State Form Pengeluaran
  const [expTitle, setExpTitle] = useState('');
  const [expCategory, setExpCategory] = useState<ExpenseItem['category']>('Bahan Baku');
  const [expAmount, setExpAmount] = useState('');
  const [expNotes, setExpNotes] = useState('');

  // State Pengaturan Layanan (Admin)
  const [newSrvName, setNewSrvName] = useState('');
  const [newSrvCategory, setNewSrvCategory] = useState<'kiloan' | 'satuan'>('kiloan');
  const [newSrvPrice, setNewSrvPrice] = useState('');
  const [newSrvDuration, setNewSrvDuration] = useState('2 Hari');
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [editPriceValue, setEditPriceValue] = useState<string>('');
  const [editingPerfumeId, setEditingPerfumeId] = useState<string | null>(null);
  const [editPerfumeName, setEditPerfumeName] = useState<string>('');
  const [editPerfumeIcon, setEditPerfumeIcon] = useState<PerfumeOption['iconName']>('sparkles');

  // Helper Notifikasi Toast
  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  // ============================================================================
  // INISIALISASI FIREBASE AUTH & FIRESTORE REAL-TIME LISTENER
  // ============================================================================
  useEffect(() => {
    if (!hasRuntimeFirebaseConfig || !auth || !db) {
      setCloudUser(null);
      setFirebaseReady(false);
      setSyncStatus('local');
      return;
    }

    const handleOffline = () => {
      setSyncStatus('local');
      setFirebaseReady(false);
      if (db) {
        disableNetwork(db).catch(() => {});
      }
    };

    const handleOnline = () => {
      if (auth?.currentUser) {
        setFirebaseReady(true);
        setSyncStatus('online');
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('offline', handleOffline);
      window.addEventListener('online', handleOnline);
    }

    const initAuth = async () => {
      try {
        if (initialAuthToken) {
          await signInWithCustomToken(auth!, initialAuthToken);
        } else {
          await signInAnonymously(auth!);
        }
      } catch {
        setSyncStatus('local');
      }
    };

    initAuth();

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCloudUser(user);
      if (user && navigator.onLine) {
        setFirebaseReady(true);
        setSyncStatus('online');
      } else {
        setFirebaseReady(false);
        setSyncStatus('local');
      }
    });

    return () => {
      unsubscribe();
      if (typeof window !== 'undefined') {
        window.removeEventListener('offline', handleOffline);
        window.removeEventListener('online', handleOnline);
      }
    };
  }, []);

  // Sinkronisasi Koleksi Firestore secara Real-Time Antar Perangkat
  useEffect(() => {
    if (!hasRuntimeFirebaseConfig || !db || !firebaseReady || !cloudUser) return;

    const publicDataCol = (colName: string) =>
      collection(db!, 'artifacts', appId, 'public', 'data', colName);
    const publicDataDoc = (colName: string, docId: string) =>
      doc(db!, 'artifacts', appId, 'public', 'data', colName, docId);

    const unsubServices = onSnapshot(
      publicDataCol('services'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ServiceItem));
          setServices(list);
        } else {
          INITIAL_SERVICES.forEach((item) => {
            setDoc(publicDataDoc('services', item.id), item).catch(() => {});
          });
        }
      },
      () => setSyncStatus('local')
    );

    const unsubPerfumes = onSnapshot(
      publicDataCol('perfumes'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as PerfumeOption));
          setPerfumes(list);
        } else {
          PERFUME_OPTIONS.forEach((item) => {
            setDoc(publicDataDoc('perfumes', item.id), item).catch(() => {});
          });
        }
      },
      () => {}
    );

    const unsubCustomers = onSnapshot(
      publicDataCol('customers'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Customer));
          list.sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          setCustomers(list);
        } else {
          INITIAL_CUSTOMERS.forEach((item) => {
            setDoc(publicDataDoc('customers', item.id), item).catch(() => {});
          });
        }
      },
      () => {}
    );

    const unsubTransactions = onSnapshot(
      publicDataCol('transactions'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Transaction));
          list.sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          setTransactions(list);
        } else {
          INITIAL_TRANSACTIONS.forEach((item) => {
            setDoc(publicDataDoc('transactions', item.id), item).catch(() => {});
          });
        }
      },
      () => {}
    );

    const unsubInventory = onSnapshot(
      publicDataCol('inventory'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as InventoryItem));
          list.sort(
            (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          );
          setInventory(list);
        } else {
          INITIAL_INVENTORY.forEach((item) => {
            setDoc(publicDataDoc('inventory', item.id), item).catch(() => {});
          });
        }
      },
      () => {}
    );

    const unsubExpenses = onSnapshot(
      publicDataCol('expenses'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ExpenseItem));
          list.sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          setExpenses(list);
        } else {
          INITIAL_EXPENSES.forEach((item) => {
            setDoc(publicDataDoc('expenses', item.id), item).catch(() => {});
          });
        }
      },
      () => {}
    );

    const unsubOwner = onSnapshot(
      publicDataDoc('settings', 'owner_profile'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as OwnerProfile;
          setOwnerProfile(data);
          setOwnerNameInput(data.name || INITIAL_OWNER_PROFILE.name);
          setOwnerPhoneInput(data.phone || INITIAL_OWNER_PROFILE.phone);
          setOwnerOutletInput(data.outletName || INITIAL_OWNER_PROFILE.outletName);
          setOwnerAddressInput(data.address || INITIAL_OWNER_PROFILE.address);
        } else {
          setDoc(publicDataDoc('settings', 'owner_profile'), INITIAL_OWNER_PROFILE).catch(
            () => {}
          );
        }
      },
      () => {}
    );

    const unsubStaff = onSnapshot(
      publicDataCol('staff_accounts'),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => ({ id: d.id, ...d.data() } as StaffUser));
          setStaffAccounts(list);
        } else {
          INITIAL_STAFF_ACCOUNTS.forEach((acc) => {
            setDoc(publicDataDoc('staff_accounts', acc.id), acc).catch(() => {});
          });
        }
      },
      () => {}
    );

    return () => {
      unsubServices();
      unsubPerfumes();
      unsubCustomers();
      unsubTransactions();
      unsubInventory();
      unsubExpenses();
      unsubOwner();
      unsubStaff();
    };
  }, [firebaseReady, cloudUser]);

  // Pastikan pilihan staf login & parfum terpilih tetap sinkron jika data cloud berubah
  useEffect(() => {
    if (
      staffAccounts.length > 0 &&
      !staffAccounts.some((s) => s.id === selectedStaffId)
    ) {
      setSelectedStaffId(staffAccounts[0].id);
    }
  }, [staffAccounts, selectedStaffId]);

  useEffect(() => {
    if (perfumes.length > 0 && !perfumes.some((p) => p.name === selectedPerfume)) {
      setSelectedPerfume(perfumes[0].name);
    }
  }, [perfumes, selectedPerfume]);

  // ============================================================================
  // LOGIKA LOGIN & KEAMANAN BERBASIS ROLE
  // ============================================================================
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const staff = staffAccounts.find((s) => s.id === selectedStaffId);
    if (!staff) {
      setLoginError('Pilih akun staf terlebih dahulu.');
      return;
    }
    if (pinInput.trim() !== staff.pin) {
      setLoginError('PIN akses salah! Silakan periksa kembali.');
      return;
    }

    setCurrentUser(staff);
    setPinInput('');
    setLoginError('');
    setActiveMenu('dashboard');
    showToast(`Selamat datang, ${staff.name}!`);
  };

  const handleSaveOwnerProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ownerNameInput.trim() || !ownerOutletInput.trim()) {
      showToast('Nama owner dan nama outlet wajib diisi!', 'error');
      return;
    }

    const updatedProfile: OwnerProfile = {
      name: ownerNameInput.trim(),
      phone: ownerPhoneInput.trim() || '-',
      outletName: ownerOutletInput.trim(),
      address: ownerAddressInput.trim() || '-',
    };

    const updatedStaffList = staffAccounts.map((acc) =>
      acc.role === 'admin'
        ? {
            ...acc,
            name: `${updatedProfile.name} (Admin)`,
          }
        : acc
    );

    setOwnerProfile(updatedProfile);
    setStaffAccounts(updatedStaffList);
    if (currentUser?.role === 'admin') {
      setCurrentUser((prev) =>
        prev ? { ...prev, name: `${updatedProfile.name} (Admin)` } : prev
      );
    }

    if (db && firebaseReady && cloudUser) {
      setDoc(
        doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'owner_profile'),
        updatedProfile
      ).catch(() => {});
      updatedStaffList
        .filter((acc) => acc.role === 'admin')
        .forEach((adminAcc) => {
          setDoc(
            doc(db!, 'artifacts', appId, 'public', 'data', 'staff_accounts', adminAcc.id),
            adminAcc
          ).catch(() => {});
        });
    }

    showToast('Data owner & profil outlet berhasil disimpan!');
  };

  const handleAddCashier = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newCashierName.trim();
    const cleanPin = newCashierPin.trim();

    if (!cleanName) {
      showToast('Nama kasir wajib diisi!', 'error');
      return;
    }
    if (cleanPin.length < 4 || !/^\d+$/.test(cleanPin)) {
      showToast('PIN kasir minimal 4 digit angka!', 'error');
      return;
    }
    if (staffAccounts.some((acc) => acc.pin === cleanPin)) {
      showToast('PIN tersebut sudah digunakan akun lain!', 'error');
      return;
    }

    const createdCashier: StaffUser = {
      id: `staff-${Date.now()}`,
      name: cleanName.toLowerCase().includes('kasir') ? cleanName : `${cleanName} (Kasir)`,
      role: 'kasir',
      pin: cleanPin,
      shift: newCashierShift.trim() || 'Reguler',
    };

    setStaffAccounts((prev) => [...prev, createdCashier]);
    if (db && firebaseReady && cloudUser) {
      setDoc(
        doc(db, 'artifacts', appId, 'public', 'data', 'staff_accounts', createdCashier.id),
        createdCashier
      ).catch(() => {});
    }
    setNewCashierName('');
    setNewCashierPin('');
    showToast(`Akun kasir "${createdCashier.name}" berhasil ditambahkan!`);
  };

  const handleDeleteCashier = (staffId: string) => {
    const target = staffAccounts.find((s) => s.id === staffId);
    if (!target || target.role === 'admin') {
      showToast('Akun utama owner/admin tidak dapat dihapus.', 'error');
      return;
    }

    setStaffAccounts((prev) => prev.filter((s) => s.id !== staffId));
    if (db && firebaseReady && cloudUser) {
      deleteDoc(
        doc(db, 'artifacts', appId, 'public', 'data', 'staff_accounts', staffId)
      ).catch(() => {});
    }
    if (selectedStaffId === staffId) {
      setSelectedStaffId(staffAccounts[0]?.id || 'staff-1');
    }
    showToast(`Akun kasir "${target.name}" telah dihapus.`);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setPinInput('');
    setCart([]);
    setLastSavedTransaction(null);
    setReceiptTransaction(null);
    setMobileMenuOpen(false);
  };

  // ============================================================================
  // LOGIKA KASIR (KELIPATAN 0,5 KG UNTUK KILOAN & 1 PCS UNTUK SATUAN)
  // ============================================================================
  const updateQuantity = (service: ServiceItem, direction: 1 | -1) => {
    const step = service.category === 'kiloan' ? 0.5 : 1;

    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex((item) => item.serviceId === service.id);

      if (existingIndex === -1) {
        if (direction === -1) return prevCart;
        return [
          ...prevCart,
          {
            serviceId: service.id,
            name: service.name,
            category: service.category,
            price: service.price,
            unit: service.unit,
            quantity: step,
          },
        ];
      }

      const currentItem = prevCart[existingIndex];
      const nextQty = Math.round((currentItem.quantity + direction * step) * 10) / 10;

      if (nextQty <= 0) {
        return prevCart.filter((_, idx) => idx !== existingIndex);
      }

      return prevCart.map((item, idx) =>
        idx === existingIndex ? { ...item, quantity: nextQty } : item
      );
    });
  };

  // Perhitungan Total, Kuota Member Kiloan Bulanan, dan Kembalian Otomatis
  const activeCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );

  useEffect(() => {
    if (activeCustomer) {
      setCustomerAddressInput(activeCustomer.address || '');
    } else {
      setCustomerAddressInput('');
    }
  }, [activeCustomer]);

  const kiloanCartKg = useMemo(
    () =>
      Math.round(
        cart
          .filter((item) => item.category === 'kiloan')
          .reduce((sum, item) => sum + item.quantity, 0) * 10
      ) / 10,
    [cart]
  );

  const memberQuotaInfo = useMemo(() => {
    if (!activeCustomer?.isMember) {
      return {
        hasMemberQuota: false,
        pkgLabel: '',
        availableKg: 0,
        coveredKg: 0,
        overflowKg: kiloanCartKg,
        remainingAfterKg: 0,
        coveredAmount: 0,
      };
    }

    const pkg = activeCustomer.memberPackage || '20kg';
    const maxKg = pkg === '30kg' ? 30 : 20;
    const pkgPrice = pkg === '30kg' ? 200000 : 150000;
    const availableKg =
      typeof activeCustomer.remainingQuotaKg === 'number'
        ? Math.max(0, activeCustomer.remainingQuotaKg)
        : maxKg;

    const coveredKg = Math.min(kiloanCartKg, availableKg);
    const overflowKg = Math.max(0, Math.round((kiloanCartKg - coveredKg) * 10) / 10);
    const remainingAfterKg = Math.max(0, Math.round((availableKg - coveredKg) * 10) / 10);

    // Hitung nilai kiloan yang tercover kuota (proporsional terhadap total kiloan di keranjang)
    const kiloanSubtotal = cart
      .filter((item) => item.category === 'kiloan')
      .reduce((sum, item) => sum + Math.round(item.price * item.quantity), 0);

    const coveredAmount =
      kiloanCartKg > 0
        ? Math.min(kiloanSubtotal, Math.round((coveredKg / kiloanCartKg) * kiloanSubtotal))
        : 0;

    return {
      hasMemberQuota: true,
      pkgLabel: pkg === '30kg' ? '30kg/bulan Rp.200.000' : '20kg/bulan Rp150.000',
      availableKg,
      coveredKg,
      overflowKg,
      remainingAfterKg,
      coveredAmount,
    };
  }, [activeCustomer, cart, kiloanCartKg]);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + Math.round(item.price * item.quantity), 0),
    [cart]
  );

  const memberDiscount = memberQuotaInfo.coveredAmount;

  const grandTotal = Math.max(0, subtotal - memberDiscount);

  const numericAmountPaid = useMemo(() => {
    if (paymentMethod === 'Bayar Akhir') return 0;
    if (paymentMethod !== 'Tunai') return grandTotal;
    const parsed = parseInt(amountPaidInput.replace(/\D/g, ''), 10);
    return isNaN(parsed) ? 0 : parsed;
  }, [paymentMethod, amountPaidInput, grandTotal]);

  const changeAmount =
    paymentMethod === 'Bayar Akhir' ? 0 : Math.max(0, numericAmountPaid - grandTotal);

  const buildWhatsAppReceiptUrl = (trx: Transaction): string => {
    const cleanPhone = trx.customerPhone.replace(/\D/g, '');
    const waPhone = cleanPhone.startsWith('0')
      ? `62${cleanPhone.slice(1)}`
      : cleanPhone.startsWith('62')
      ? cleanPhone
      : cleanPhone;

    const itemLines = trx.items
      .map(
        (item) =>
          `- ${item.name} (${item.quantity} ${item.unit} x ${formatRupiah(item.price)}) = ${formatRupiah(
            Math.round(item.price * item.quantity)
          )}`
      )
      .join('\n');

    const lines = [
      '*CIPASUNG LAUNDRY*',
      'Jl. Raya Cipasung, Singaparna - Tasikmalaya',
      '--------------------------------',
      `No. Nota : *${trx.invoiceNumber}*`,
      `Tanggal  : ${formatDateTime(trx.createdAt)}`,
      `Pelanggan: ${trx.customerName}`,
      ...(trx.customerAddress && trx.customerAddress !== '-'
        ? [`Alamat   : ${trx.customerAddress}`]
        : []),
      `Parfum   : ${trx.perfume}`,
      ...(trx.isMember && trx.memberPackage
        ? [
            `Member   : ${
              trx.memberPackage === '30kg' ? '30kg/bulan Rp.200.000' : '20kg/bulan Rp150.000'
            }`,
            `Kuota    : Terpakai ${trx.quotaUsedKg || 0} kg (Sisa ${
              trx.remainingQuotaAfter ?? 0
            } kg)`,
          ]
        : []),
      '--------------------------------',
      itemLines,
      '--------------------------------',
      `Subtotal : ${formatRupiah(trx.subtotal)}`,
      ...(trx.discount > 0 ? [`Pot. Kuota: -${formatRupiah(trx.discount)}`] : []),
      `*TOTAL    : ${formatRupiah(trx.total)}*`,
      `Bayar    : ${trx.paymentMethod} (${formatRupiah(trx.amountPaid)})`,
      ...(trx.paymentMethod === 'Bayar Akhir'
        ? ['Status   : *BELUM LUNAS (BAYAR AKHIR)*']
        : [`Kembali  : ${formatRupiah(trx.changeAmount)}`, 'Status   : *LUNAS*']),
      '--------------------------------',
      'Terima kasih telah menggunakan jasa Cipasung Laundry!',
    ];

    const encodedText = encodeURIComponent(lines.join('\n'));
    return waPhone
      ? `https://wa.me/${waPhone}?text=${encodedText}`
      : `https://wa.me/?text=${encodedText}`;
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();

    if (cart.length === 0) {
      showToast('Pilih minimal satu layanan laundry terlebih dahulu!', 'error');
      return;
    }

    const finalCustomerName = activeCustomer ? activeCustomer.name : walkInName.trim();
    const finalCustomerPhone = activeCustomer ? activeCustomer.phone : walkInPhone.trim();
    const finalCustomerAddress =
      (activeCustomer ? customerAddressInput : walkInAddress).trim() || '-';

    if (!finalCustomerName) {
      showToast('Nama pelanggan wajib diisi!', 'error');
      return;
    }

    if (paymentMethod === 'Tunai' && numericAmountPaid < grandTotal) {
      showToast('Nominal pembayaran tunai kurang dari total tagihan!', 'error');
      return;
    }

    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const seq = String(transactions.length + 1).padStart(3, '0');
    const isPayLater = paymentMethod === 'Bayar Akhir';
    const newTrx: Transaction = {
      id: `trx-${Date.now()}`,
      invoiceNumber: `CPL-${dateStr}-${seq}`,
      customerId: activeCustomer ? activeCustomer.id : 'walk-in',
      customerName: finalCustomerName,
      customerPhone: finalCustomerPhone || '-',
      customerAddress: finalCustomerAddress,
      isMember: Boolean(activeCustomer?.isMember),
      memberPackage: activeCustomer?.isMember ? activeCustomer.memberPackage || '20kg' : null,
      quotaUsedKg: activeCustomer?.isMember ? memberQuotaInfo.coveredKg : 0,
      remainingQuotaAfter: activeCustomer?.isMember ? memberQuotaInfo.remainingAfterKg : 0,
      items: [...cart],
      perfume: selectedPerfume,
      subtotal,
      discount: memberDiscount,
      total: grandTotal,
      paymentMethod,
      amountPaid: numericAmountPaid,
      changeAmount,
      paymentStatus: isPayLater ? 'Bayar Akhir' : 'Lunas',
      status: 'Diproses',
      cashierName: currentUser?.name || 'Kasir',
      createdAt: now.toISOString(),
    };

    // Simpan ke state lokal & Firestore
    setTransactions((prev) => [newTrx, ...prev]);

    if (activeCustomer) {
      const earnedPoints = Math.floor(grandTotal / 5000);
      const updatedAddress =
        finalCustomerAddress !== '-' ? finalCustomerAddress : activeCustomer.address;
      const updatedCust: Customer = {
        ...activeCustomer,
        address: updatedAddress,
        remainingQuotaKg: activeCustomer.isMember
          ? memberQuotaInfo.remainingAfterKg
          : activeCustomer.remainingQuotaKg,
        points: activeCustomer.points + earnedPoints,
        totalOrders: activeCustomer.totalOrders + 1,
      };
      setCustomers((prev) =>
        prev.map((c) => (c.id === activeCustomer.id ? updatedCust : c))
      );

      if (db && firebaseReady) {
        const basePath = `artifacts/${appId}/public/data`;
        const sanitizedTrx = Object.fromEntries(
          Object.entries(newTrx).filter(([, value]) => value !== undefined)
        );
        setDoc(doc(db, `${basePath}/transactions`, newTrx.id), sanitizedTrx).catch(() => {});
        updateDoc(doc(db, `${basePath}/customers`, activeCustomer.id), {
          address: updatedCust.address,
          remainingQuotaKg: updatedCust.remainingQuotaKg,
          points: updatedCust.points,
          totalOrders: updatedCust.totalOrders,
        }).catch(() => {});
      }
    } else if (db && firebaseReady) {
      const basePath = `artifacts/${appId}/public/data`;
      const sanitizedTrx = Object.fromEntries(
        Object.entries(newTrx).filter(([, value]) => value !== undefined)
      );
      setDoc(doc(db, `${basePath}/transactions`, newTrx.id), sanitizedTrx).catch(() => {});
    }

    // Reset keranjang, kembali ke Beranda paling atas & tampilkan pop-up kotak konfirmasi
    playCheckoutSuccessSound();
    setLastSavedTransaction(newTrx);
    setActiveMenu('dashboard');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setCart([]);
    setAmountPaidInput('');
    if (!activeCustomer) {
      setWalkInName('');
      setWalkInPhone('');
      setWalkInAddress('');
    }
    showToast(`Transaksi ${newTrx.invoiceNumber} berhasil disimpan!`);
  };

  const handleClosePostCheckoutModal = () => {
    setLastSavedTransaction(null);
    setActiveMenu('dashboard');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleUpdateOrderStatus = async (trxId: string, nextStatus: Transaction['status']) => {
    setTransactions((prev) =>
      prev.map((t) => (t.id === trxId ? { ...t, status: nextStatus } : t))
    );
    if (db && firebaseReady) {
      const basePath = `artifacts/${appId}/public/data`;
      updateDoc(doc(db, `${basePath}/transactions`, trxId), { status: nextStatus }).catch(() => {});
    }
    showToast(`Status pesanan diubah menjadi "${nextStatus}"`);
  };

  // ============================================================================
  // LOGIKA PELANGGAN, STOK, PENGELUARAN & PENGATURAN LAYANAN
  // ============================================================================
  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim() || !custPhone.trim()) {
      showToast('Nama dan nomor WhatsApp pelanggan wajib diisi!', 'error');
      return;
    }

    const quotaKg = custIsMember ? (custMemberPackage === '30kg' ? 30 : 20) : 0;
    const packageFee = custIsMember ? (custMemberPackage === '30kg' ? 200000 : 150000) : 0;

    const newCust: Customer = {
      id: `cust-${Date.now()}`,
      name: custName.trim(),
      phone: custPhone.trim(),
      address: custAddress.trim() || 'Cipasung, Tasikmalaya',
      isMember: custIsMember,
      memberPackage: custIsMember ? custMemberPackage : undefined,
      remainingQuotaKg: custIsMember ? quotaKg : undefined,
      points: custIsMember ? 10 : 0,
      totalOrders: 0,
      createdAt: new Date().toISOString(),
    };

    // Jika mendaftar member berbayar, catat pembayaran ke saldo Kas (Tunai) atau Rekening (Transfer/QRIS)
    let memberFeeTrx: Transaction | null = null;
    if (custIsMember && packageFee > 0) {
      const now = new Date();
      const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
      const seq = String(transactions.length + 1).padStart(3, '0');
      const pkgLabel =
        custMemberPackage === '30kg' ? '30kg/bulan Rp.200.000' : '20kg/bulan Rp150.000';

      memberFeeTrx = {
        id: `trx-mbr-${Date.now()}`,
        invoiceNumber: `MBR-${dateStr}-${seq}`,
        customerId: newCust.id,
        customerName: newCust.name,
        customerPhone: newCust.phone,
        customerAddress: newCust.address,
        isMember: true,
        memberPackage: custMemberPackage,
        quotaUsedKg: 0,
        remainingQuotaAfter: quotaKg,
        items: [
          {
            serviceId: `mbr-${custMemberPackage}`,
            name: `Paket Member (${pkgLabel})`,
            category: 'kiloan',
            price: packageFee,
            unit: 'kg',
            quantity: quotaKg,
          },
        ],
        perfume: selectedPerfume,
        subtotal: packageFee,
        discount: 0,
        total: packageFee,
        paymentMethod: custPaymentMethod,
        amountPaid: packageFee,
        changeAmount: 0,
        paymentStatus: 'Lunas',
        status: 'Selesai',
        cashierName: currentUser?.name || 'Kasir',
        createdAt: now.toISOString(),
      };
    }

    setCustomers((prev) => [newCust, ...prev]);
    if (memberFeeTrx) {
      setTransactions((prev) => [memberFeeTrx!, ...prev]);
    }

    if (db && firebaseReady) {
      const basePath = `artifacts/${appId}/public/data`;
      setDoc(doc(db, `${basePath}/customers`, newCust.id), newCust).catch(() => {});
      if (memberFeeTrx) {
        const sanitizedTrx = Object.fromEntries(
          Object.entries(memberFeeTrx).filter(([, value]) => value !== undefined)
        );
        setDoc(doc(db, `${basePath}/transactions`, memberFeeTrx.id), sanitizedTrx).catch(
          () => {}
        );
      }
    }

    setCustName('');
    setCustPhone('');
    setCustAddress('');
    if (memberFeeTrx) {
      const targetSaldo = custPaymentMethod === 'Tunai' ? 'Saldo Kas' : 'Saldo Rekening';
      showToast(
        `Member ${newCust.name} ditambahkan! Biaya ${formatRupiah(
          packageFee
        )} masuk ke ${targetSaldo} (${custPaymentMethod}).`
      );
    } else {
      showToast(`Pelanggan ${newCust.name} berhasil ditambahkan!`);
    }
  };

  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    const stockNum = parseFloat(invStock);
    const minNum = parseFloat(invMinStock);
    const costNum = parseInt(invCost, 10) || 0;

    if (!invName.trim() || isNaN(stockNum) || stockNum < 0) {
      showToast('Lengkapi nama barang dan jumlah stok dengan benar!', 'error');
      return;
    }

    const newItem: InventoryItem = {
      id: `inv-${Date.now()}`,
      name: invName.trim(),
      category: invCategory,
      stock: stockNum,
      minStock: isNaN(minNum) ? 5 : minNum,
      unit: invUnit,
      costPerUnit: costNum,
      updatedAt: new Date().toISOString(),
    };

    setInventory((prev) => [newItem, ...prev]);
    if (db && firebaseReady && cloudUser) {
      const basePath = `artifacts/${appId}/public/data`;
      setDoc(doc(db, `${basePath}/inventory`, newItem.id), newItem).catch(() => {});
    }

    setInvName('');
    setInvStock('');
    setInvCost('');
    showToast(`Stok "${newItem.name}" berhasil ditambahkan!`);
  };

  const handleAdjustStock = async (item: InventoryItem, delta: number) => {
    const nextStock = Math.max(0, item.stock + delta);
    const updatedAt = new Date().toISOString();
    setInventory((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, stock: nextStock, updatedAt } : i))
    );
    if (db && firebaseReady && cloudUser) {
      const basePath = `artifacts/${appId}/public/data`;
      updateDoc(doc(db, `${basePath}/inventory`, item.id), {
        stock: nextStock,
        updatedAt,
      }).catch(() => {});
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseInt(expAmount.replace(/\D/g, ''), 10);
    if (!expTitle.trim() || isNaN(amountNum) || amountNum <= 0) {
      showToast('Isi keterangan dan nominal pengeluaran dengan benar!', 'error');
      return;
    }

    const expId = `exp-${Date.now()}`;
    const newExp: ExpenseItem = {
      id: expId,
      title: expTitle.trim(),
      category: expCategory,
      amount: amountNum,
      notes: expNotes.trim() || '-',
      recordedBy: currentUser?.name || 'Staf',
      createdAt: new Date().toISOString(),
    };

    setExpenses((prev) => [newExp, ...prev]);
    if (db && firebaseReady && cloudUser) {
      const basePath = `artifacts/${appId}/public/data`;
      setDoc(doc(db, `${basePath}/expenses`, expId), newExp).catch(() => {});
    }

    setExpTitle('');
    setExpAmount('');
    setExpNotes('');
    showToast('Catatan pengeluaran berhasil disimpan!');
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser?.role !== 'admin') return;

    const priceNum = parseInt(newSrvPrice.replace(/\D/g, ''), 10);
    if (!newSrvName.trim() || isNaN(priceNum) || priceNum <= 0) {
      showToast('Isi nama layanan dan tarif yang valid!', 'error');
      return;
    }

    const newSrv: ServiceItem = {
      id: `srv-${Date.now()}`,
      name: newSrvName.trim(),
      category: newSrvCategory,
      price: priceNum,
      unit: newSrvCategory === 'kiloan' ? 'kg' : 'pcs',
      duration: newSrvDuration.trim() || '2 Hari',
    };

    setServices((prev) => [...prev, newSrv]);
    if (db && firebaseReady && cloudUser) {
      const basePath = `artifacts/${appId}/public/data`;
      setDoc(doc(db, `${basePath}/services`, newSrv.id), newSrv).catch(() => {});
    }

    setNewSrvName('');
    setNewSrvPrice('');
    showToast(`Layanan "${newSrv.name}" berhasil ditambahkan!`);
  };

  const handleSaveServicePrice = async (srvId: string) => {
    const priceNum = parseInt(editPriceValue.replace(/\D/g, ''), 10);
    if (isNaN(priceNum) || priceNum <= 0) {
      showToast('Harga tidak valid!', 'error');
      return;
    }

    setServices((prev) =>
      prev.map((s) => (s.id === srvId ? { ...s, price: priceNum } : s))
    );
    if (db && firebaseReady && cloudUser) {
      const basePath = `artifacts/${appId}/public/data`;
      updateDoc(doc(db, `${basePath}/services`, srvId), { price: priceNum }).catch(() => {});
    }

    setEditingServiceId(null);
    showToast('Tarif layanan berhasil diperbarui!');
  };

  const handleDeleteService = async (srvId: string) => {
    setServices((prev) => prev.filter((s) => s.id !== srvId));
    if (db && firebaseReady && cloudUser) {
      const basePath = `artifacts/${appId}/public/data`;
      deleteDoc(doc(db, `${basePath}/services`, srvId)).catch(() => {});
    }
    showToast('Layanan berhasil dihapus.');
  };

  const handleStartEditPerfume = (perf: PerfumeOption) => {
    setEditingPerfumeId(perf.id);
    setEditPerfumeName(perf.name);
    setEditPerfumeIcon(perf.iconName);
  };

  const handleSavePerfume = (perfId: string) => {
    const trimmed = editPerfumeName.trim();
    if (!trimmed) {
      showToast('Nama aroma parfum tidak boleh kosong!', 'error');
      return;
    }

    const duplicate = perfumes.some(
      (p) => p.id !== perfId && p.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      showToast('Aroma parfum dengan nama tersebut sudah ada!', 'error');
      return;
    }

    const target = perfumes.find((p) => p.id === perfId);
    const updatedPerf: PerfumeOption = {
      id: perfId,
      name: trimmed,
      description: target?.description || `Aroma parfum ${trimmed}`,
      iconName: editPerfumeIcon,
    };

    setPerfumes((prev) => prev.map((p) => (p.id === perfId ? updatedPerf : p)));
    if (db && firebaseReady && cloudUser) {
      setDoc(
        doc(db, 'artifacts', appId, 'public', 'data', 'perfumes', perfId),
        updatedPerf
      ).catch(() => {});
    }

    if (target && selectedPerfume === target.name) {
      setSelectedPerfume(trimmed);
    }

    setEditingPerfumeId(null);
    showToast(`Parfum "${trimmed}" berhasil diperbarui!`);
  };

  const handleDeletePerfume = (perfId: string) => {
    if (perfumes.length <= 1) {
      showToast('Minimal harus ada 1 aroma parfum aktif!', 'error');
      return;
    }

    const target = perfumes.find((p) => p.id === perfId);
    const remaining = perfumes.filter((p) => p.id !== perfId);
    setPerfumes(remaining);
    if (db && firebaseReady && cloudUser) {
      deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'perfumes', perfId)).catch(
        () => {}
      );
    }

    if (editingPerfumeId === perfId) {
      setEditingPerfumeId(null);
    }

    if (target && selectedPerfume === target.name) {
      setSelectedPerfume(remaining[0].name);
    }

    showToast(`Parfum "${target?.name || 'pilihan'}" berhasil dihapus.`);
  };

  // ============================================================================
  // KALKULASI STATISTIK DASHBOARD & LAPORAN KEUANGAN
  // ============================================================================
  const stats = useMemo(() => {
    const today = new Date();
    const todayTrx = transactions.filter((t) => isSameDay(new Date(t.createdAt), today));
    const monthTrx = transactions.filter((t) => isSameMonth(new Date(t.createdAt), today));

    const dailyRevenue = todayTrx.reduce((sum, t) => sum + t.total, 0);
    const monthlyRevenue = monthTrx.reduce((sum, t) => sum + t.total, 0);

    const isCashPayment = (t: Transaction) =>
      t.paymentMethod === 'Tunai' && t.paymentStatus !== 'Bayar Akhir';
    const isBankOrAccountPayment = (t: Transaction) =>
      (t.paymentMethod === 'Transfer' || t.paymentMethod === 'QRIS') &&
      t.paymentStatus !== 'Bayar Akhir';

    const dailyCashIn = todayTrx
      .filter(isCashPayment)
      .reduce((sum, t) => sum + t.total, 0);
    const dailyBankIn = todayTrx
      .filter(isBankOrAccountPayment)
      .reduce((sum, t) => sum + t.total, 0);

    const monthlyCashIn = monthTrx
      .filter(isCashPayment)
      .reduce((sum, t) => sum + t.total, 0);
    const monthlyBankIn = monthTrx
      .filter(isBankOrAccountPayment)
      .reduce((sum, t) => sum + t.total, 0);

    const todayExp = expenses.filter((e) => isSameDay(new Date(e.createdAt), today));
    const dailyExpense = todayExp.reduce((sum, e) => sum + e.amount, 0);
    const dailyGrossProfit = dailyRevenue - dailyExpense;

    const monthExp = expenses.filter((e) => isSameMonth(new Date(e.createdAt), today));
    const monthlyExpense = monthExp.reduce((sum, e) => sum + e.amount, 0);
    const monthlyGrossProfit = monthlyRevenue - monthlyExpense;
    const netProfit = monthlyRevenue - monthlyExpense;

    const activeOrders = transactions.filter((t) => t.status !== 'Selesai').length;
    const lowStockItems = inventory.filter((i) => i.stock <= i.minStock);

    return {
      dailyRevenue,
      dailyCashIn,
      dailyBankIn,
      dailyExpense,
      dailyGrossProfit,
      monthlyRevenue,
      monthlyCashIn,
      monthlyBankIn,
      monthlyExpense,
      monthlyGrossProfit,
      netProfit,
      todayOrderCount: todayTrx.length,
      activeOrders,
      lowStockItems,
      memberCount: customers.filter((c) => c.isMember).length,
    };
  }, [transactions, expenses, inventory, customers]);

  const dailyBreakdownSeries = useMemo(() => {
    const daysCount = 7;
    const today = new Date();
    const series = [];

    for (let offset = daysCount - 1; offset >= 0; offset--) {
      const dateObj = new Date(today);
      dateObj.setHours(0, 0, 0, 0);
      dateObj.setDate(today.getDate() - offset);

      const dayRevenue = transactions
        .filter((t) => isSameDay(new Date(t.createdAt), dateObj))
        .reduce((sum, t) => sum + t.total, 0);

      const dayExpense = expenses
        .filter((e) => isSameDay(new Date(e.createdAt), dateObj))
        .reduce((sum, e) => sum + e.amount, 0);

      const dayGrossProfit = dayRevenue - dayExpense;

      series.push({
        key: dateObj.toISOString().slice(0, 10),
        dateLabel: dateObj.toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
        }),
        weekdayLabel: dateObj.toLocaleDateString('id-ID', {
          weekday: 'short',
        }),
        revenue: dayRevenue,
        expense: dayExpense,
        grossProfit: dayGrossProfit,
      });
    }

    return series;
  }, [transactions, expenses]);

  const maxDailyChartValue = useMemo(() => {
    const peak = dailyBreakdownSeries.reduce((maxVal, item) => {
      return Math.max(maxVal, item.revenue, item.expense, Math.abs(item.grossProfit));
    }, 0);
    return peak > 0 ? peak : 100000;
  }, [dailyBreakdownSeries]);

  const renderPerfumeIcon = (iconName: PerfumeOption['iconName']) => {
    switch (iconName) {
      case 'flower':
        return <Flower2 className="w-4 h-4" />;
      case 'wind':
        return <Wind className="w-4 h-4" />;
      case 'sparkles':
        return <Sparkles className="w-4 h-4" />;
      case 'droplets':
        return <Droplets className="w-4 h-4" />;
      case 'sun':
        return <Sun className="w-4 h-4" />;
    }
  };

  const renderServiceIcon = (srv: ServiceItem, isSelected: boolean) => {
    const colorClass = isSelected ? 'text-white' : 'text-teal-600';
    return srv.category === 'kiloan' ? (
      <Scale className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />
    ) : (
      <Shirt className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />
    );
  };

  // ============================================================================
  // HALAMAN LOGIN (ADMIN & KASIR)
  // ============================================================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-100 via-teal-50/40 to-slate-200 flex items-center justify-center p-4 font-sans text-slate-800 antialiased selection:bg-teal-600 selection:text-white">
        <div className="w-full max-w-md bg-white/95 backdrop-blur-md rounded-3xl shadow-2xl shadow-slate-900/10 ring-1 ring-slate-200/90 overflow-hidden">
          <div className="bg-gradient-to-br from-slate-900 via-teal-900 to-teal-700 p-7 text-white text-center relative overflow-hidden">
            <div className="w-14 h-14 bg-white/10 backdrop-blur-sm rounded-2xl flex items-center justify-center mx-auto mb-3 ring-1 ring-white/25 shadow-lg">
              <Store className="w-7 h-7 text-teal-200" />
            </div>
            <h1 className="text-lg font-extrabold tracking-tight">Cipasung Laundry</h1>
            <p className="text-teal-200/90 text-[11px] mt-1 font-medium">
              Sistem Kasir & Manajemen Operasional Terpadu
            </p>
          </div>

          <form onSubmit={handleLogin} className="p-6 sm:p-7 space-y-5">
            <div>
              <label className="block text-[10px] font-extrabold uppercase tracking-widest text-slate-400 mb-2">
                Pilih Akun Staf
              </label>
              <div className="space-y-2">
                {staffAccounts.map((staff) => {
                  const isSelected = selectedStaffId === staff.id;
                  return (
                    <button
                      type="button"
                      key={staff.id}
                      onClick={() => {
                        setSelectedStaffId(staff.id);
                        setLoginError('');
                      }}
                      className={`w-full flex items-center justify-between p-3 rounded-2xl border text-left transition-all duration-150 ${
                        isSelected
                          ? 'border-teal-600 bg-gradient-to-r from-teal-50/90 to-emerald-50/60 ring-2 ring-teal-500/20 shadow-xs'
                          : 'border-slate-200/80 hover:border-teal-300 bg-white/80 hover:bg-slate-50/70'
                      }`}
                    >
                      <div>
                        <p className="font-bold text-[13px] text-slate-800">{staff.name}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">{staff.shift}</p>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${
                          staff.role === 'admin'
                            ? 'bg-gradient-to-r from-teal-700 to-emerald-600 text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200/70'
                        }`}
                      >
                        {staff.role}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
                  PIN Akses
                </label>
                <span className="text-[10px] text-slate-400">
                  Masukkan PIN akun terpilih
                </span>
              </div>
              <input
                type="password"
                maxLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="••••"
                className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 text-center text-base tracking-[0.45em] font-extrabold bg-slate-50/80 text-slate-800"
              />
            </div>

            {loginError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-teal-700 via-teal-600 to-emerald-600 hover:from-teal-800 hover:to-emerald-700 text-white font-bold text-[12px] uppercase tracking-wider shadow-lg shadow-teal-700/25 transition-all flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              Masuk ke Sistem Kasir
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ============================================================================
  // DAFTAR MENU NAVIGASI SIDEBAR (TANPA DROPDOWN)
  // ============================================================================
  const menuItems: {
    id: ActiveMenu;
    label: string;
    icon: React.ReactNode;
    adminOnly?: boolean;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'kasir', label: 'Kasir Laundry', icon: <Scale className="w-4 h-4" /> },
    { id: 'pelanggan', label: 'Pelanggan & Member', icon: <Users className="w-4 h-4" /> },
    { id: 'stok', label: 'Manajemen Stok', icon: <Package className="w-4 h-4" /> },
    { id: 'omzet', label: 'Laporan Omzet', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'pengeluaran', label: 'Pengeluaran', icon: <Receipt className="w-4 h-4" /> },
    { id: 'keuntungan', label: 'Laporan Keuntungan', icon: <TrendingUp className="w-4 h-4" />, adminOnly: true },
    { id: 'pengaturan', label: 'Harga & Layanan', icon: <Settings className="w-4 h-4" />, adminOnly: true },
    { id: 'owner_kasir', label: 'Data Owner & Kasir', icon: <UserPlus className="w-4 h-4" />, adminOnly: true },
  ];

  const visibleMenuItems = menuItems.filter(
    (item) => !item.adminOnly || currentUser.role === 'admin'
  );

  // Menu khusus yang dipindahkan ke grid Beranda (selain Dashboard itu sendiri)
  const homeGridMenuItems = visibleMenuItems.filter((item) => item.id !== 'dashboard');

  const activeMenuTitle =
    visibleMenuItems.find((m) => m.id === activeMenu)?.label || 'Beranda';

  const displayedServices = services.filter((s) => {
    const matchCategory = activeCategory === 'semua' || s.category === activeCategory;
    const matchQuery = s.name.toLowerCase().includes(serviceSearch.toLowerCase());
    return matchCategory && matchQuery;
  });

  const SERVICES_PER_SLIDE = 2;
  const totalServiceSlides = Math.max(1, Math.ceil(displayedServices.length / SERVICES_PER_SLIDE));
  const safeServiceSlideIndex = Math.min(serviceSlideIndex, totalServiceSlides - 1);
  const currentSlideServices = displayedServices.slice(
    safeServiceSlideIndex * SERVICES_PER_SLIDE,
    safeServiceSlideIndex * SERVICES_PER_SLIDE + SERVICES_PER_SLIDE
  );

  // ============================================================================
  // RENDER MODUL KASIR TERPADU (SUPER RINGKAS & RAPI)
  // ============================================================================
  const renderCashierModule = () => (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* KOLOM KIRI: PILIH LAYANAN ULTRA-COMPACT & PARFUM (7 KOLOM) */}
      <div className="lg:col-span-7 space-y-4">
        {/* Menu Pilihan Layanan Ringkas */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                Menu Layanan Laundry
              </h3>
              <p className="text-[11px] text-slate-400">
                Geser slide layanan • klik untuk menambah (+0,5 kg / +1 pcs)
              </p>
            </div>

            {/* Filter Kategori Layanan */}
            <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/70 self-start sm:self-auto">
              {(
                [
                  { id: 'semua', label: 'Semua' },
                  { id: 'kiloan', label: 'Kiloan (0,5 kg)' },
                  { id: 'satuan', label: 'Satuan' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(tab.id);
                    setServiceSlideIndex(0);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    activeCategory === tab.id
                      ? 'bg-teal-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Pencarian Layanan Cepat */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={serviceSearch}
              onChange={(e) => {
                setServiceSearch(e.target.value);
                setServiceSlideIndex(0);
              }}
              placeholder="Cari layanan cuci, setrika, bedcover, sepatu..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {/* Slide Pilihan Layanan Simetris & Rapih (2 Layanan per Slide) */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {displayedServices.length === 0 ? (
                <p className="col-span-full text-xs text-slate-400 py-8 text-center bg-slate-50/70 rounded-2xl border border-dashed border-slate-200">
                  Layanan tidak ditemukan.
                </p>
              ) : (
                currentSlideServices.map((srv) => {
                  const inCart = cart.find((c) => c.serviceId === srv.id);
                  const isSelected = Boolean(inCart);
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => updateQuantity(srv, 1)}
                      className={`p-4 rounded-2xl border text-left transition-all flex items-center justify-between gap-3.5 min-h-[84px] ${
                        isSelected
                          ? 'border-teal-600 bg-teal-600 text-white shadow-sm'
                          : 'border-slate-200/90 bg-slate-50/70 hover:bg-teal-50/60 hover:border-teal-400 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-white/15 text-white'
                              : 'bg-white border border-slate-200/80 text-teal-600 shadow-2xs'
                          }`}
                        >
                          {renderServiceIcon(srv, isSelected)}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <span className="block text-xs font-bold leading-snug line-clamp-1">
                            {srv.name}
                          </span>
                          <div className="flex items-center gap-1.5 text-[10px]">
                            <span
                              className={`font-bold tabular-nums ${
                                isSelected ? 'text-teal-50' : 'text-teal-700'
                              }`}
                            >
                              {formatRupiah(srv.price)}/{srv.unit}
                            </span>
                            <span className={isSelected ? 'text-teal-200' : 'text-slate-300'}>•</span>
                            <span className={isSelected ? 'text-teal-100' : 'text-slate-500'}>
                              {srv.duration}
                            </span>
                          </div>
                        </div>
                      </div>

                      {inCart ? (
                        <span className="shrink-0 px-2.5 py-1 rounded-xl bg-white text-teal-700 text-[11px] font-extrabold tabular-nums shadow-2xs">
                          {inCart.quantity} {inCart.unit}
                        </span>
                      ) : (
                        <span className="shrink-0 w-7 h-7 rounded-xl bg-white border border-slate-200/80 text-slate-400 flex items-center justify-center">
                          <Plus className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Kontrol Navigasi Slide Layanan */}
            {displayedServices.length > 0 && (
              <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                <span className="text-[11px] font-medium text-slate-400 tabular-nums">
                  Halaman {safeServiceSlideIndex + 1} dari {totalServiceSlides} ({displayedServices.length} layanan)
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setServiceSlideIndex((prev) =>
                        prev > 0 ? prev - 1 : totalServiceSlides - 1
                      )
                    }
                    disabled={totalServiceSlides <= 1}
                    aria-label="Slide sebelumnya"
                    className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-teal-50 hover:border-teal-400 hover:text-teal-700 disabled:opacity-40 disabled:hover:bg-white disabled:hover:border-slate-200 text-slate-600 flex items-center justify-center transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div className="flex items-center gap-1.5 px-1">
                    {Array.from({ length: totalServiceSlides }).map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setServiceSlideIndex(idx)}
                        aria-label={`Slide ${idx + 1}`}
                        className={`h-2 rounded-full transition-all ${
                          safeServiceSlideIndex === idx
                            ? 'w-5 bg-teal-600'
                            : 'w-2 bg-slate-200 hover:bg-slate-300'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setServiceSlideIndex((prev) =>
                        prev < totalServiceSlides - 1 ? prev + 1 : 0
                      )
                    }
                    disabled={totalServiceSlides <= 1}
                    aria-label="Slide berikutnya"
                    className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-teal-50 hover:border-teal-400 hover:text-teal-700 disabled:opacity-40 disabled:hover:bg-white disabled:hover:border-slate-200 text-slate-600 flex items-center justify-center transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Pilihan Parfum Minimalis dengan Ikon */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500">
                Pilih Aroma Parfum
              </h3>
              <span className="text-[11px] text-teal-700 font-semibold">
                Aktif: {selectedPerfume}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {perfumes.map((perf) => {
              const isSelected = selectedPerfume === perf.name;
              return (
                <button
                  type="button"
                  key={perf.id}
                  onClick={() => setSelectedPerfume(perf.name)}
                  title={perf.description}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all flex items-center gap-1.5 ${
                    isSelected
                      ? 'border-teal-600 bg-teal-600 text-white shadow-xs'
                      : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  <span className={isSelected ? 'text-white' : 'text-teal-600'}>
                    {renderPerfumeIcon(perf.iconName)}
                  </span>
                  <span>{perf.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* KOLOM KANAN: PELANGGAN, KERANJANG & PEMBAYARAN (5 KOLOM) */}
      <div className="lg:col-span-5">
        <form
          onSubmit={handleCheckout}
          className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3.5 sticky top-20"
        >
          <div className="bg-slate-50/70 p-3.5 rounded-2xl border border-slate-200/80 space-y-2.5">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Pelanggan / Member
            </label>
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full px-3.5 py-2 text-[13px] font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-2xs"
            >
              <option value="walk-in">Pelanggan Umum (Non-Member)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}{' '}
                  {c.isMember
                    ? `★ (${c.memberPackage === '30kg' ? '30kg/bln Rp.200rb' : '20kg/bln Rp150rb'} • Sisa ${
                        c.remainingQuotaKg ?? (c.memberPackage === '30kg' ? 30 : 20)
                      } kg)`
                    : ''}{' '}
                  • {c.phone}
                </option>
              ))}
            </select>

            {activeCustomer?.isMember && (
              <div className="px-3.5 py-2.5 rounded-xl bg-teal-50 border border-teal-200/80 text-[11px] text-teal-900 flex items-center justify-between gap-2">
                <span className="font-semibold">
                  Paket: {memberQuotaInfo.pkgLabel}
                </span>
                <span className="font-extrabold">
                  Sisa Kuota: {memberQuotaInfo.availableKg} kg
                </span>
              </div>
            )}

            {selectedCustomerId === 'walk-in' ? (
              <div className="space-y-2.5 pt-0.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      Nama Pelanggan *
                    </label>
                    <input
                      type="text"
                      value={walkInName}
                      onChange={(e) => setWalkInName(e.target.value)}
                      placeholder="Masukkan nama..."
                      className="w-full px-3.5 py-2 text-[13px] font-semibold text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      No. WhatsApp
                    </label>
                    <input
                      type="text"
                      value={walkInPhone}
                      onChange={(e) => setWalkInPhone(e.target.value)}
                      placeholder="0812-xxxx-xxxx"
                      className="w-full px-3.5 py-2 text-[13px] font-medium text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                    Alamat Lengkap
                  </label>
                  <input
                    type="text"
                    value={walkInAddress}
                    onChange={(e) => setWalkInAddress(e.target.value)}
                    placeholder="Contoh: Jl. Raya Cipasung No. 14, Singaparna"
                    className="w-full px-3.5 py-2 text-[13px] text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 leading-relaxed"
                  />
                </div>
              </div>
            ) : (
              <div className="pt-0.5">
                <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                  Alamat Pelanggan
                </label>
                <input
                  type="text"
                  value={customerAddressInput}
                  onChange={(e) => setCustomerAddressInput(e.target.value)}
                  placeholder="Alamat pelanggan"
                  className="w-full px-3.5 py-2 text-[13px] font-medium text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 leading-relaxed"
                />
              </div>
            )}
          </div>

          {/* Daftar Item Terpilih dengan Kontrol - dan + Presisi (0,5 kg / 1 pcs) */}
          <div className="border-t border-b border-slate-100 py-2.5 space-y-2 max-h-48 overflow-y-auto">
            {cart.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">
                Klik chip layanan di sebelah kiri untuk menambahkan ke nota.
              </p>
            ) : (
              cart.map((item) => {
                const fullService = services.find((s) => s.id === item.serviceId);
                return (
                  <div
                    key={item.serviceId}
                    className="flex items-center justify-between text-xs gap-2 bg-slate-50/80 px-2.5 py-2 rounded-xl border border-slate-100"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-800 truncate">{item.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {formatRupiah(item.price)}/{item.unit} •{' '}
                        <span className="font-bold text-teal-700">
                          {formatRupiah(Math.round(item.price * item.quantity))}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {fullService && (
                        <div className="flex items-center gap-1 bg-white border border-slate-200 p-0.5 rounded-lg">
                          <button
                            type="button"
                            onClick={() => updateQuantity(fullService, -1)}
                            className="w-6 h-6 rounded-md hover:bg-slate-100 text-slate-600 flex items-center justify-center"
                            aria-label="Kurangi"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-1 text-[11px] font-bold text-slate-800 min-w-[42px] text-center">
                            {item.quantity} {item.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(fullService, 1)}
                            className="w-6 h-6 rounded-md bg-teal-50 text-teal-700 hover:bg-teal-100 flex items-center justify-center"
                            aria-label="Tambah"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) => prev.filter((c) => c.serviceId !== item.serviceId))
                        }
                        className="p-1 text-slate-400 hover:text-rose-500"
                        title="Hapus"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Ringkasan Biaya */}
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-500">
              <span>Subtotal</span>
              <span className="font-semibold text-slate-700">{formatRupiah(subtotal)}</span>
            </div>
            {memberDiscount > 0 && (
              <div className="flex justify-between text-emerald-600 font-medium">
                <span>
                  Potongan Kuota Member ({memberQuotaInfo.coveredKg} kg • Sisa{' '}
                  {memberQuotaInfo.remainingAfterKg} kg)
                </span>
                <span>- {formatRupiah(memberDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between items-center pt-1.5 border-t border-slate-100">
              <span className="font-bold text-slate-800 text-[13px]">Total Tagihan</span>
              <span className="font-extrabold text-teal-700 text-base">
                {formatRupiah(grandTotal)}
              </span>
            </div>
          </div>

          {/* Metode Pembayaran & Kembalian Otomatis */}
          <div className="space-y-2.5 pt-1">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'Tunai', icon: <Wallet className="w-3.5 h-3.5" /> },
                  { id: 'QRIS', icon: <QrCode className="w-3.5 h-3.5" /> },
                  { id: 'Transfer', icon: <CreditCard className="w-3.5 h-3.5" /> },
                  { id: 'Bayar Akhir', icon: <Clock className="w-3.5 h-3.5" /> },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  className={`py-2 px-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    paymentMethod === m.id
                      ? 'border-teal-600 bg-teal-50 text-teal-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {m.icon}
                  <span className="truncate">{m.id}</span>
                </button>
              ))}
            </div>

            {paymentMethod === 'Bayar Akhir' && (
              <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-800 text-xs flex items-center justify-between">
                <span className="font-semibold">Tagihan dicatat sebagai Bayar Akhir</span>
                <span className="font-extrabold">{formatRupiah(grandTotal)}</span>
              </div>
            )}

            {paymentMethod === 'Tunai' && (
              <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200/80">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-slate-600">Uang Tunai</label>
                  <input
                    type="text"
                    value={amountPaidInput}
                    onChange={(e) => setAmountPaidInput(e.target.value)}
                    placeholder="Contoh: 50000"
                    className="w-36 px-2.5 py-1.5 text-right text-xs font-bold bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[grandTotal, 20000, 50000, 100000].map((nominal, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setAmountPaidInput(String(nominal))}
                      className="px-2 py-1 text-[11px] font-semibold bg-white border border-slate-200 hover:border-teal-500 rounded-lg text-slate-700"
                    >
                      {idx === 0 ? 'Uang Pas' : formatRupiah(nominal)}
                    </button>
                  ))}
                </div>
                <div className="flex justify-between items-center pt-1.5 border-t border-slate-200/80 text-xs">
                  <span className="text-slate-500 font-medium">Kembalian</span>
                  <span className="font-extrabold text-emerald-700 text-sm">
                    {formatRupiah(changeAmount)}
                  </span>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs uppercase tracking-wider shadow-md shadow-teal-600/20 transition-all flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            Simpan Transaksi ({formatRupiah(grandTotal)})
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-slate-50 to-teal-50/30 flex text-slate-800 font-sans antialiased selection:bg-teal-600 selection:text-white">
      {/* OVERLAY DRAWER NAVIGASI GARIS 3 */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs z-30"
        />
      )}

      {/* DRAWER NAVIGASI GARIS 3 (HIJAU TOSKA & PUTIH) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-white/95 backdrop-blur-md border-r border-slate-200/90 shadow-2xl flex flex-col transition-transform duration-200 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Logo */}
        <div className="h-16 px-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-xs">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-sm text-slate-800 leading-tight">
                {ownerProfile.outletName}
              </h1>
              <p className="text-[11px] text-teal-600 font-semibold">POS & Management</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            title="Tutup Menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigasi di Dalam Garis 3 */}
        <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
          <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Menu Navigasi
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveMenu('dashboard');
              setMobileMenuOpen(false);
            }}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold transition-all ${
              activeMenu === 'dashboard'
                ? 'bg-teal-600 text-white shadow-sm shadow-teal-600/20'
                : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
            }`}
          >
            <LayoutDashboard
              className={`w-4 h-4 ${activeMenu === 'dashboard' ? 'text-white' : 'text-teal-600'}`}
            />
            <span>Beranda</span>
          </button>

          {currentUser.role === 'admin' && (
            <>
              <p className="px-3 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Pengaturan Staf & Owner
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveMenu('owner_kasir');
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold transition-all ${
                  activeMenu === 'owner_kasir'
                    ? 'bg-teal-600 text-white shadow-sm shadow-teal-600/20'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                }`}
              >
                <UserPlus
                  className={`w-4 h-4 ${activeMenu === 'owner_kasir' ? 'text-white' : 'text-teal-600'}`}
                />
                <span>Data Owner & Tambah Kasir</span>
              </button>
            </>
          )}
        </nav>

        {/* Profil Staf & Tombol Logout */}
        <div className="p-3.5 border-t border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-2.5 mb-3 px-1">
            <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-700 font-bold text-xs flex items-center justify-center shrink-0">
              {currentUser.name.charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-800 truncate">{currentUser.name}</p>
              <span className="inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-teal-100 text-teal-700">
                {currentUser.role}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-600 text-xs font-semibold flex items-center justify-center gap-2 transition-all"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar Akun
          </button>
        </div>
      </aside>

      {/* AREA KONTEN UTAMA */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Sticky dengan Tombol Garis 3 */}
        <header className="min-h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 sticky top-0 z-20 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka Navigasi Garis 3"
              className="w-10 h-10 rounded-xl border border-slate-200/90 bg-slate-50/90 text-slate-700 hover:bg-teal-50 hover:border-teal-300 hover:text-teal-700 flex items-center justify-center shrink-0 transition-all shadow-2xs"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-5 rounded-full bg-gradient-to-b from-teal-600 to-emerald-500 shrink-0" />
                <h2 className="font-extrabold text-sm sm:text-base text-slate-800 tracking-tight truncate">
                  {activeMenuTitle}
                </h2>
              </div>
              <p className="text-[10px] text-slate-500 font-medium pl-3.5 truncate">
                {ownerProfile.outletName} • {currentUser.name}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-slate-600 bg-slate-100/80 border border-slate-200/80 px-3 py-1.5 rounded-xl font-semibold">
              <Calendar className="w-3.5 h-3.5 text-teal-600" />
              {new Date().toLocaleDateString('id-ID', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border shadow-2xs ${
                syncStatus === 'online'
                  ? 'bg-emerald-50/90 text-emerald-700 border-emerald-200/80'
                  : 'bg-teal-50/90 text-teal-700 border-teal-200/80'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  syncStatus === 'online' ? 'bg-emerald-500' : 'bg-teal-600'
                }`}
              />
              {syncStatus === 'online' ? 'Cloud Aktif' : 'Siap Pakai'}
            </span>
          </div>
        </header>

        {/* Konten Dinamis Berdasarkan Menu */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-6 max-w-7xl w-full mx-auto space-y-6">
          {/* 1. BERANDA (DASHBOARD + GRID MENU NAVIGASI) */}
          {activeMenu === 'dashboard' && (
            <div className="space-y-6">
              {/* Banner Ringkasan Pendapatan & Masa Aktif ala Referensi */}
              <div className="bg-gradient-to-br from-slate-900 via-teal-800 to-emerald-600 rounded-3xl p-5 sm:p-6 text-white shadow-lg shadow-teal-950/10 ring-1 ring-white/15">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-teal-100/90 mb-4">
                  <span className="font-medium">
                    Outlet: <b className="text-white font-bold">{ownerProfile.outletName}</b> • Owner:{' '}
                    <b className="text-white font-bold">{ownerProfile.name}</b>
                  </span>
                  <span className="px-3 py-1 rounded-full bg-white/12 backdrop-blur-xs ring-1 ring-white/25 text-[11px] font-semibold text-teal-50">
                    Masa Aktif • 14 Desember 2026
                  </span>
                </div>

                <div className="bg-white/10 backdrop-blur-md ring-1 ring-white/20 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-inner">
                  <div>
                    <p className="text-[11px] text-teal-100/90 font-semibold uppercase tracking-wider">
                      Pendapatan Hari Ini
                    </p>
                    <p className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1 tabular-nums">
                      {formatRupiah(stats.dailyRevenue)}
                    </p>
                    <p className="text-[10px] text-teal-100/85 mt-1 font-medium">
                      {stats.todayOrderCount} transaksi hari ini • {stats.activeOrders} cucian aktif
                    </p>
                  </div>
                </div>
              </div>

              {/* Grid Menu Navigasi Utama di Beranda (2 Baris Saja) */}
              <div className="bg-white/95 backdrop-blur-xs px-3.5 py-5 sm:px-6 sm:py-6 rounded-3xl border border-slate-200/85 shadow-sm shadow-slate-900/5">
                <div className="grid grid-cols-4 gap-2 sm:gap-4">
                  {homeGridMenuItems.slice(0, 8).map((menu) => (
                    <button
                      key={menu.id}
                      type="button"
                      onClick={() => setActiveMenu(menu.id)}
                      className="group w-full px-1 py-2 rounded-2xl hover:bg-gradient-to-b hover:from-teal-50/80 hover:to-emerald-50/40 transition-all duration-200 flex flex-col items-center justify-start gap-2 text-center"
                    >
                      <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-teal-50 to-emerald-50/80 group-hover:from-teal-700 group-hover:to-emerald-600 text-teal-700 group-hover:text-white ring-1 ring-teal-200/80 group-hover:ring-teal-600 flex items-center justify-center shadow-xs group-hover:shadow-md group-hover:shadow-teal-700/20 shrink-0 transition-all duration-200 group-hover:-translate-y-0.5">
                        {menu.icon}
                      </div>
                      <span className="block text-[10px] sm:text-[11px] font-semibold text-slate-700 group-hover:text-teal-900 leading-tight line-clamp-2 w-full">
                        {menu.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Kartu Statistik Ringkas */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white/95 p-4 sm:p-5 rounded-2xl border border-slate-200/85 shadow-sm shadow-slate-900/5 hover:border-teal-200 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold text-slate-500">Cash Masuk (Hari Ini)</span>
                    <div className="w-8 h-8 rounded-xl bg-teal-50 ring-1 ring-teal-200/70 text-teal-700 flex items-center justify-center">
                      <Wallet className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-lg font-extrabold text-slate-800 tabular-nums">
                    {formatRupiah(stats.dailyCashIn)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    Bulan ini: {formatRupiah(stats.monthlyCashIn)}
                  </p>
                </div>

                <div className="bg-white/95 p-4 sm:p-5 rounded-2xl border border-slate-200/85 shadow-sm shadow-slate-900/5 hover:border-sky-200 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold text-slate-500">Rekening Masuk (Hari Ini)</span>
                    <div className="w-8 h-8 rounded-xl bg-sky-50 ring-1 ring-sky-200/70 text-sky-700 flex items-center justify-center">
                      <CreditCard className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-lg font-extrabold text-slate-800 tabular-nums">
                    {formatRupiah(stats.dailyBankIn)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    Bulan ini: {formatRupiah(stats.monthlyBankIn)}
                  </p>
                </div>

                <div className="bg-white/95 p-4 sm:p-5 rounded-2xl border border-slate-200/85 shadow-sm shadow-slate-900/5 hover:border-emerald-200 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold text-slate-500">Omzet Bulan Ini</span>
                    <div className="w-8 h-8 rounded-xl bg-emerald-50 ring-1 ring-emerald-200/70 text-emerald-700 flex items-center justify-center">
                      <BarChart3 className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-lg font-extrabold text-slate-800 tabular-nums">
                    {formatRupiah(stats.monthlyRevenue)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">{stats.memberCount} pelanggan member</p>
                </div>

                <div className="bg-white/95 p-4 sm:p-5 rounded-2xl border border-slate-200/85 shadow-sm shadow-slate-900/5 hover:border-amber-200 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold text-slate-500">Peringatan Stok</span>
                    <div className="w-8 h-8 rounded-xl bg-amber-50 ring-1 ring-amber-200/70 text-amber-700 flex items-center justify-center">
                      <AlertTriangle className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-lg font-extrabold text-slate-800">
                    {stats.lowStockItems.length} Item Menipis
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {stats.lowStockItems.length === 0
                      ? 'Semua bahan baku aman'
                      : stats.lowStockItems.map((i) => i.name).join(', ')}
                  </p>
                </div>
              </div>

              {/* Tabel Transaksi Terbaru */}
              <div className="bg-white/95 rounded-2xl border border-slate-200/85 shadow-sm shadow-slate-900/5 overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-sm text-slate-800">Antrean & Transaksi Terbaru</h3>
                    <p className="text-[11px] text-slate-400">
                      Pantau status cucian dan akses struk nota dengan cepat
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveMenu('omzet')}
                    className="text-xs font-semibold text-teal-600 hover:text-teal-700 shrink-0"
                  >
                    Lihat Semua Laporan →
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[740px]">
                    <thead>
                      <tr className="bg-slate-50/90 border-b border-slate-200/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 px-4">Tanggal & Nota</th>
                        <th className="py-3.5 px-4">Pelanggan</th>
                        <th className="py-3.5 px-4">Layanan & Parfum</th>
                        <th className="py-3.5 px-4 text-right">Uang Masuk</th>
                        <th className="py-3.5 px-4">Status Cucian</th>
                        <th className="py-3.5 px-4 text-center">Struk</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {transactions.slice(0, 6).map((trx) => (
                        <tr
                          key={trx.id}
                          className="even:bg-slate-50/35 hover:bg-teal-50/35 transition-colors align-middle"
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <p className="text-xs font-extrabold text-slate-800">
                              {formatDateOnly(trx.createdAt)}
                            </p>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="inline-block px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 font-bold text-[10px] border border-teal-100">
                                {trx.invoiceNumber}
                              </span>
                              <span className="text-[10px] font-semibold text-slate-400">
                                Pukul {formatTimeOnly(trx.createdAt)}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-[13px] font-bold text-slate-800 leading-snug">
                                {trx.customerName}
                              </p>
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  trx.isMember
                                    ? 'bg-teal-50 text-teal-700 border border-teal-200'
                                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                                }`}
                              >
                                {trx.isMember ? 'Member' : 'Non-Member'}
                              </span>
                            </div>
                            {trx.customerAddress && trx.customerAddress !== '-' && (
                              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                                {trx.customerAddress}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="text-slate-700 font-medium line-clamp-1">
                              {trx.items.map((i) => `${i.name} (${i.quantity}${i.unit})`).join(', ')}
                            </p>
                            <p className="text-[11px] text-teal-700 font-medium mt-0.5">
                              Parfum: {trx.perfume}
                            </p>
                          </td>
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <span className="font-extrabold text-slate-800 tabular-nums">
                              {formatRupiah(trx.total)}
                            </span>
                            <span
                              className={`block text-[10px] font-semibold mt-0.5 ${
                                trx.paymentStatus === 'Bayar Akhir'
                                  ? 'text-amber-600'
                                  : 'text-emerald-600'
                              }`}
                            >
                              {trx.paymentStatus}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <select
                              value={trx.status}
                              onChange={(e) =>
                                handleUpdateOrderStatus(
                                  trx.id,
                                  e.target.value as Transaction['status']
                                )
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border focus:outline-none cursor-pointer ${
                                trx.status === 'Selesai'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : trx.status === 'Siap Ambil'
                                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              <option value="Diproses">Diproses</option>
                              <option value="Siap Ambil">Siap Ambil</option>
                              <option value="Selesai">Selesai</option>
                            </select>
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setReceiptTransaction(trx)}
                              className="inline-flex items-center justify-center p-2 rounded-xl bg-slate-100 hover:bg-teal-600 text-slate-600 hover:text-white transition-colors"
                              title="Cetak Struk"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 2. KASIR LAUNDRY TERPADU */}
          {activeMenu === 'kasir' && renderCashierModule()}

          {/* 3. DATA PELANGGAN & MEMBER */}
          {activeMenu === 'pelanggan' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4">
                <form
                  onSubmit={handleAddCustomer}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4"
                >
                  <h3 className="font-bold text-sm text-slate-800">Tambah Pelanggan / Member</h3>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nama Lengkap *
                    </label>
                    <input
                      type="text"
                      value={custName}
                      onChange={(e) => setCustName(e.target.value)}
                      placeholder="Contoh: Ibu Siti Aminah"
                      className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nomor WhatsApp *
                    </label>
                    <input
                      type="text"
                      value={custPhone}
                      onChange={(e) => setCustPhone(e.target.value)}
                      placeholder="0812-xxxx-xxxx"
                      className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Alamat</label>
                    <input
                      type="text"
                      value={custAddress}
                      onChange={(e) => setCustAddress(e.target.value)}
                      placeholder="Kp. Cipasung, Singaparna"
                      className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-teal-50/70 border border-teal-200/70 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={custIsMember}
                      onChange={(e) => setCustIsMember(e.target.checked)}
                      className="rounded text-teal-600 focus:ring-teal-500"
                    />
                    <span className="text-xs font-semibold text-teal-800">
                      Daftarkan sebagai Member Kuota Kiloan Bulanan
                    </span>
                  </label>
                  {custIsMember && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Pilih Paket Member
                        </label>
                        <select
                          value={custMemberPackage}
                          onChange={(e) =>
                            setCustMemberPackage(e.target.value as '20kg' | '30kg')
                          }
                          className="w-full px-3.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                        >
                          <option value="20kg">20kg/bulan Rp150.000</option>
                          <option value="30kg">30kg/bulan Rp.200.000</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Pembayaran Masuk Ke Saldo
                        </label>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(
                            [
                              { id: 'Tunai', label: 'Kas (Tunai)' },
                              { id: 'Transfer', label: 'Rekening (TF)' },
                              { id: 'QRIS', label: 'Rekening (QRIS)' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setCustPaymentMethod(opt.id)}
                              className={`py-2 px-2 rounded-xl border text-[11px] font-bold transition-all ${
                                custPaymentMethod === opt.id
                                  ? 'border-teal-600 bg-teal-50 text-teal-700'
                                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        <p className="text-[10px] text-slate-500 mt-1.5">
                          Biaya{' '}
                          <b className="text-slate-700">
                            {custMemberPackage === '30kg' ? 'Rp200.000' : 'Rp150.000'}
                          </b>{' '}
                          akan masuk ke{' '}
                          <b className="text-teal-700">
                            {custPaymentMethod === 'Tunai' ? 'Saldo Kas' : 'Saldo Rekening'}
                          </b>
                          .
                        </p>
                      </div>
                    </div>
                  )}
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs uppercase tracking-wider"
                  >
                    Simpan Pelanggan
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-sm text-slate-800">
                      Daftar Pelanggan ({customers.length})
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Informasi paket kuota member, kontak, dan riwayat order
                    </p>
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200/70 self-start sm:self-auto">
                      {(
                        [
                          { id: 'semua', label: 'Semua' },
                          { id: 'member', label: 'Member' },
                          { id: 'non-member', label: 'Non-Member' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setCustFilterType(tab.id)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                            custFilterType === tab.id
                              ? 'bg-teal-600 text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                    <div className="relative sm:w-56">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={custSearch}
                        onChange={(e) => setCustSearch(e.target.value)}
                        placeholder="Cari nama atau nomor HP..."
                        className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[640px]">
                    <thead>
                      <tr className="bg-slate-50/90 border-b border-slate-200/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 px-4">Pelanggan</th>
                        <th className="py-3.5 px-4">Kontak & Alamat</th>
                        <th className="py-3.5 px-4">Paket & Kuota</th>
                        <th className="py-3.5 px-4 text-right">Poin & Order</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {customers
                        .filter((c) => {
                          const matchType =
                            custFilterType === 'semua'
                              ? true
                              : custFilterType === 'member'
                              ? c.isMember
                              : !c.isMember;
                          const matchQuery =
                            c.name.toLowerCase().includes(custSearch.toLowerCase()) ||
                            c.phone.includes(custSearch);
                          return matchType && matchQuery;
                        })
                        .map((c) => (
                          <tr
                            key={c.id}
                            className="even:bg-slate-50/35 hover:bg-teal-50/35 transition-colors align-middle"
                          >
                            <td className="py-4 px-4 whitespace-nowrap">
                              <p className="text-[13px] font-bold text-slate-800">{c.name}</p>
                              <span
                                className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  c.isMember
                                    ? 'bg-teal-50 text-teal-700 border border-teal-200'
                                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                                }`}
                              >
                                {c.isMember ? 'Member' : 'Non-Member'}
                              </span>
                            </td>
                            <td className="py-4 px-4">
                              <p className="text-[11px] text-slate-700 font-semibold">{c.phone}</p>
                              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                                {c.address}
                              </p>
                            </td>
                            <td className="py-4 px-4 whitespace-nowrap">
                              {c.isMember ? (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 border border-teal-200 text-[11px] font-bold">
                                    <UserCheck className="w-3 h-3" />
                                    {c.memberPackage === '30kg'
                                      ? '30kg/bulan Rp.200.000'
                                      : '20kg/bulan Rp150.000'}
                                  </span>
                                  <p className="text-[11px] font-semibold text-slate-600 tabular-nums">
                                    Sisa Kuota:{' '}
                                    <span className="text-teal-700 font-extrabold">
                                      {c.remainingQuotaKg ?? (c.memberPackage === '30kg' ? 30 : 20)} kg
                                    </span>
                                  </p>
                                </div>
                              ) : (
                                <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                                  Reguler (Non-Member)
                                </span>
                              )}
                            </td>
                            <td className="py-4 px-4 text-right whitespace-nowrap tabular-nums">
                              <span className="block font-extrabold text-amber-600">
                                {c.points} Poin
                              </span>
                              <span className="block text-[11px] text-slate-400">
                                {c.totalOrders}x Order
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 4. MANAJEMEN STOK BAHAN BAKU */}
          {activeMenu === 'stok' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4">
                <form
                  onSubmit={handleAddInventory}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3.5"
                >
                  <h3 className="font-bold text-sm text-slate-800">Tambah Item Stok</h3>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nama Barang *
                    </label>
                    <input
                      type="text"
                      value={invName}
                      onChange={(e) => setInvName(e.target.value)}
                      placeholder="Contoh: Deterjen Matic 5L"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Kategori
                      </label>
                      <select
                        value={invCategory}
                        onChange={(e) =>
                          setInvCategory(e.target.value as InventoryItem['category'])
                        }
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                      >
                        <option value="Deterjen">Deterjen</option>
                        <option value="Parfum">Parfum</option>
                        <option value="Kemasan">Kemasan</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Satuan
                      </label>
                      <input
                        type="text"
                        value={invUnit}
                        onChange={(e) => setInvUnit(e.target.value)}
                        placeholder="Liter / Pack / Roll"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Stok Awal *
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={invStock}
                        onChange={(e) => setInvStock(e.target.value)}
                        placeholder="10"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Batas Minimum
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={invMinStock}
                        onChange={(e) => setInvMinStock(e.target.value)}
                        placeholder="5"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Harga Beli per Satuan (Rp)
                    </label>
                    <input
                      type="number"
                      value={invCost}
                      onChange={(e) => setInvCost(e.target.value)}
                      placeholder="18000"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs uppercase tracking-wider"
                  >
                    Simpan Stok
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                  <div>
                    <h3 className="font-bold text-sm text-slate-800">
                      Inventaris & Stok Bahan Baku (1 Bar / Produk)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Setiap produk tampil dalam satu bar ringkas dengan indikator level stok & kontrol cepat
                    </p>
                  </div>
                  <span className="text-xs font-bold text-teal-700 bg-teal-50 border border-teal-200 px-3 py-1 rounded-full self-start sm:self-auto">
                    {inventory.length} Produk
                  </span>
                </div>

                {/* Daftar 1 Bar Per Produk */}
                <div className="space-y-3">
                  {inventory.map((item) => {
                    const isLow = item.stock <= item.minStock;
                    const referenceMax = Math.max(item.minStock * 3, item.stock, 1);
                    const barWidthPercent = Math.min(
                      100,
                      Math.max(8, Math.round((item.stock / referenceMax) * 100))
                    );

                    return (
                      <div
                        key={item.id}
                        className={`p-3.5 sm:px-4 sm:py-3.5 rounded-2xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-3.5 ${
                          isLow
                            ? 'bg-rose-50/45 border-rose-200/90 hover:border-rose-300'
                            : 'bg-slate-50/75 border-slate-200/80 hover:bg-teal-50/35 hover:border-teal-300'
                        }`}
                      >
                        {/* Identitas Produk & Kategori */}
                        <div className="flex items-center gap-3 min-w-0 md:w-[33%]">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-xs ${
                              isLow
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-teal-100 text-teal-700'
                            }`}
                          >
                            <Package className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13px] font-bold text-slate-800 truncate">
                              {item.name}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              <span className="text-[11px] font-semibold text-slate-600 bg-white px-2 py-0.5 rounded-md border border-slate-200/80">
                                {item.category}
                              </span>
                              <span className="text-[11px] text-slate-500 font-medium">
                                Batas min: {item.minStock} {item.unit}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Bar Indikator Level Stok yang Jelas */}
                        <div className="flex-1 min-w-0 bg-white/90 px-3 py-2 rounded-xl border border-slate-200/70 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 font-extrabold ${
                                isLow ? 'text-rose-700' : 'text-emerald-700'
                              }`}
                            >
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  isLow ? 'bg-rose-500' : 'bg-emerald-500'
                                }`}
                              />
                              {isLow ? 'Perlu Restok (Menipis)' : 'Stok Aman'}
                            </span>
                            <span className="text-slate-600 font-semibold tabular-nums">
                              {barWidthPercent}% • Modal {formatRupiah(item.costPerUnit)}/{item.unit}
                            </span>
                          </div>
                          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200/70 p-0.5">
                            <div
                              style={{ width: `${barWidthPercent}%` }}
                              className={`h-full rounded-full transition-all duration-300 ${
                                isLow ? 'bg-rose-500' : 'bg-teal-600'
                              }`}
                            />
                          </div>
                        </div>

                        {/* Kontrol Jumlah Stok Cepat (- / Jumlah / +) */}
                        <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
                          <div className="inline-flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(item, -1)}
                              className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-600 flex items-center justify-center transition-colors"
                              aria-label={`Kurangi stok ${item.name}`}
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-extrabold text-xs text-slate-800 min-w-[74px] text-center tabular-nums">
                              {item.stock} {item.unit}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(item, 1)}
                              className="w-7 h-7 rounded-lg bg-teal-600 text-white hover:bg-teal-700 flex items-center justify-center transition-colors"
                              aria-label={`Tambah stok ${item.name}`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 5. LAPORAN OMZET HARIAN & BULANAN */}
          {activeMenu === 'omzet' && (
            <div className="space-y-5">
              {/* Kartu Ringkasan Omzet, Pengeluaran & Laba Kotor Hari Ini */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <p className="text-[11px] font-semibold text-slate-500">Omzet Hari Ini</p>
                  <p className="text-lg sm:text-xl font-extrabold text-teal-700 mt-1 tabular-nums">
                    {formatRupiah(stats.dailyRevenue)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {stats.todayOrderCount} nota transaksi hari ini
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <p className="text-[11px] font-semibold text-slate-500">Pengeluaran Hari Ini</p>
                  <p className="text-lg sm:text-xl font-extrabold text-rose-600 mt-1 tabular-nums">
                    - {formatRupiah(stats.dailyExpense)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Biaya operasional tercatat hari ini
                  </p>
                </div>

                <div className="bg-gradient-to-br from-teal-700 to-emerald-600 p-5 rounded-2xl text-white shadow-sm">
                  <p className="text-[11px] font-semibold text-teal-100">Laba Kotor / Hari</p>
                  <p className="text-lg sm:text-xl font-extrabold mt-1 tabular-nums">
                    {formatRupiah(stats.dailyGrossProfit)}
                  </p>
                  <p className="text-[10px] text-teal-100 mt-1">
                    Omzet harian dikurangi pengeluaran harian
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <p className="text-[11px] font-semibold text-slate-500">Laba Kotor Bulan Ini</p>
                  <p
                    className={`text-lg sm:text-xl font-extrabold mt-1 tabular-nums ${
                      stats.monthlyGrossProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {formatRupiah(stats.monthlyGrossProfit)}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Omzet {formatRupiah(stats.monthlyRevenue)} - Exp {formatRupiah(stats.monthlyExpense)}
                  </p>
                </div>
              </div>

              {/* Ringkasan Cash Masuk & Rekening Masuk */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500">
                      Jumlah Cash Masuk (Tunai)
                    </p>
                    <p className="text-lg sm:text-xl font-extrabold text-teal-700 mt-1 tabular-nums">
                      {formatRupiah(stats.dailyCashIn)}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                      Total Cash Bulan Ini: <b className="text-slate-700">{formatRupiah(stats.monthlyCashIn)}</b>
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                    <Wallet className="w-5 h-5" />
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500">
                      Jumlah Rekening Masuk (Transfer & QRIS)
                    </p>
                    <p className="text-lg sm:text-xl font-extrabold text-sky-700 mt-1 tabular-nums">
                      {formatRupiah(stats.dailyBankIn)}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                      Total Rekening Bulan Ini: <b className="text-slate-700">{formatRupiah(stats.monthlyBankIn)}</b>
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5" />
                  </div>
                </div>
              </div>

              {/* Diagram Visual Perbandingan Omzet, Pengeluaran & Laba Kotor Harian (7 Hari Terakhir) */}
              <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs space-y-5">
                {/* Diagram Batang Vertikal Interaktif dengan Label Bar Jelas */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 pt-1">
                  {dailyBreakdownSeries.map((day) => {
                    const revWidth = Math.max(
                      day.revenue > 0 ? 12 : 4,
                      Math.round((day.revenue / maxDailyChartValue) * 100)
                    );
                    const expWidth = Math.max(
                      day.expense > 0 ? 12 : 4,
                      Math.round((day.expense / maxDailyChartValue) * 100)
                    );
                    const profitWidth = Math.max(
                      day.grossProfit !== 0 ? 12 : 4,
                      Math.round((Math.abs(day.grossProfit) / maxDailyChartValue) * 100)
                    );

                    return (
                      <div
                        key={day.key}
                        className="bg-slate-50/90 hover:bg-teal-50/40 border border-slate-200/80 hover:border-teal-300 rounded-2xl p-3 space-y-2.5 transition-all"
                      >
                        <div className="flex items-center justify-between border-b border-slate-200/70 pb-1.5">
                          <span className="text-xs font-extrabold text-slate-800">
                            {day.dateLabel}
                          </span>
                          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-md bg-white text-slate-500 border border-slate-200/70">
                            {day.weekdayLabel}
                          </span>
                        </div>

                        {/* Bar Omzet */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-semibold">
                            <span className="text-teal-700">Omzet</span>
                            <span className="text-slate-700 font-bold tabular-nums">
                              {formatRupiah(day.revenue)}
                            </span>
                          </div>
                          <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-slate-200/70 p-0.5">
                            <div
                              style={{ width: `${revWidth}%` }}
                              className="h-full rounded-full bg-teal-600 transition-all duration-300"
                            />
                          </div>
                        </div>

                        {/* Bar Pengeluaran */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10px] font-semibold">
                            <span className="text-rose-600">Keluar</span>
                            <span className="text-slate-700 font-bold tabular-nums">
                              {formatRupiah(day.expense)}
                            </span>
                          </div>
                          <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-slate-200/70 p-0.5">
                            <div
                              style={{ width: `${expWidth}%` }}
                              className="h-full rounded-full bg-rose-500 transition-all duration-300"
                            />
                          </div>
                        </div>

                        {/* Bar Laba Kotor */}
                        <div className="space-y-1 pt-0.5 border-t border-slate-200/60">
                          <div className="flex items-center justify-between text-[10px] font-bold">
                            <span
                              className={
                                day.grossProfit >= 0 ? 'text-emerald-700' : 'text-amber-700'
                              }
                            >
                              Laba
                            </span>
                            <span
                              className={`tabular-nums ${
                                day.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                            >
                              {formatRupiah(day.grossProfit)}
                            </span>
                          </div>
                          <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-slate-200/70 p-0.5">
                            <div
                              style={{ width: `${profitWidth}%` }}
                              className={`h-full rounded-full transition-all duration-300 ${
                                day.grossProfit >= 0 ? 'bg-emerald-500' : 'bg-amber-500'
                              }`}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Tabel Rekap Laba Kotor Per Hari */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-sm text-slate-800">
                      Rekap Laba Kotor Harian (Omzet - Pengeluaran)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Rincian harian pemasukan, biaya keluar, dan laba kotor per hari
                    </p>
                  </div>
                  <span className="text-xs font-bold text-teal-700 bg-teal-50 px-3 py-1 rounded-full">
                    7 Hari Terakhir
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[650px]">
                    <thead>
                      <tr className="bg-slate-50/90 border-b border-slate-200/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 px-4">Tanggal</th>
                        <th className="py-3.5 px-4 text-right">Omzet Harian</th>
                        <th className="py-3.5 px-4 text-right">Pengeluaran Harian</th>
                        <th className="py-3.5 px-4 text-right">Laba Kotor / Hari</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {[...dailyBreakdownSeries].reverse().map((row) => (
                        <tr
                          key={row.key}
                          className="even:bg-slate-50/35 hover:bg-teal-50/35 transition-colors align-middle"
                        >
                          <td className="py-3.5 px-4 font-bold text-slate-800 whitespace-nowrap">
                            {row.weekdayLabel}, {row.dateLabel}
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold text-teal-700 whitespace-nowrap tabular-nums">
                            {formatRupiah(row.revenue)}
                          </td>
                          <td className="py-3.5 px-4 text-right font-semibold text-rose-600 whitespace-nowrap tabular-nums">
                            - {formatRupiah(row.expense)}
                          </td>
                          <td
                            className={`py-3.5 px-4 text-right font-extrabold whitespace-nowrap tabular-nums ${
                              row.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'
                            }`}
                          >
                            {formatRupiah(row.grossProfit)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Tabel Riwayat Pemasukan Kasir */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-sm text-slate-800">Riwayat Uang Masuk (Kasir)</h3>
                    <p className="text-[11px] text-slate-400">
                      Setiap uang masuk dilengkapi tanggal transaksi agar mudah dicek kembali
                    </p>
                  </div>
                  <span className="text-xs font-bold text-teal-700 bg-teal-50 px-3 py-1 rounded-full">
                    {transactions.length} Nota
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[680px]">
                    <thead>
                      <tr className="bg-slate-50/90 border-b border-slate-200/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 px-4">Tanggal</th>
                        <th className="py-3.5 px-4">Invoice & Jam</th>
                        <th className="py-3.5 px-4">Pelanggan</th>
                        <th className="py-3.5 px-4 text-center">Metode</th>
                        <th className="py-3.5 px-4 text-right">Uang Masuk</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {transactions.map((t) => (
                        <tr
                          key={t.id}
                          className="even:bg-slate-50/35 hover:bg-teal-50/35 transition-colors align-middle"
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-bold text-[11px] border border-slate-200/80">
                              <Calendar className="w-3 h-3 text-teal-600" />
                              {formatDateOnly(t.createdAt)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-block px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 font-bold border border-teal-100">
                              {t.invoiceNumber}
                            </span>
                            <span className="block text-[10px] text-slate-400 font-medium mt-0.5">
                              Pukul {formatTimeOnly(t.createdAt)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-bold text-slate-800">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span>{t.customerName}</span>
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  t.isMember
                                    ? 'bg-teal-50 text-teal-700 border border-teal-200'
                                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                                }`}
                              >
                                {t.isMember ? 'Member' : 'Non-Member'}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-full font-semibold text-[11px] ${
                                t.paymentMethod === 'Bayar Akhir'
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {t.paymentMethod}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-extrabold text-slate-800 whitespace-nowrap tabular-nums">
                            {formatRupiah(t.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 6. PENCATATAN PENGELUARAN */}
          {activeMenu === 'pengeluaran' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-4">
                <form
                  onSubmit={handleAddExpense}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3.5"
                >
                  <h3 className="font-bold text-sm text-slate-800">Catat Pengeluaran Baru</h3>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Keterangan Pengeluaran *
                    </label>
                    <input
                      type="text"
                      value={expTitle}
                      onChange={(e) => setExpTitle(e.target.value)}
                      placeholder="Contoh: Beli Gas LPG 12kg"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Kategori
                    </label>
                    <select
                      value={expCategory}
                      onChange={(e) => setExpCategory(e.target.value as ExpenseItem['category'])}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                    >
                      <option value="Bahan Baku">Bahan Baku</option>
                      <option value="Listrik & Air">Listrik & Air</option>
                      <option value="Gaji Karyawan">Gaji Karyawan</option>
                      <option value="Perawatan Mesin">Perawatan Mesin</option>
                      <option value="Lain-lain">Lain-lain</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nominal (Rp) *
                    </label>
                    <input
                      type="number"
                      value={expAmount}
                      onChange={(e) => setExpAmount(e.target.value)}
                      placeholder="150000"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Catatan</label>
                    <input
                      type="text"
                      value={expNotes}
                      onChange={(e) => setExpNotes(e.target.value)}
                      placeholder="Opsional"
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs uppercase tracking-wider"
                  >
                    Simpan Pengeluaran
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-sm text-slate-800">
                      Daftar Uang Keluar / Pengeluaran
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Setiap uang keluar menampilkan tanggal pencatatan agar mudah dipantau
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1 rounded-full tabular-nums">
                    Bulan Ini: {formatRupiah(stats.monthlyExpense)}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[680px]">
                    <thead>
                      <tr className="bg-slate-50/90 border-b border-slate-200/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-3.5 px-4">Tanggal</th>
                        <th className="py-3.5 px-4">Keterangan Uang Keluar</th>
                        <th className="py-3.5 px-4">Kategori</th>
                        <th className="py-3.5 px-4 text-right">Uang Keluar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {expenses.map((exp) => (
                        <tr
                          key={exp.id}
                          className="even:bg-slate-50/35 hover:bg-rose-50/25 transition-colors align-middle"
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50/80 text-rose-800 font-bold text-[11px] border border-rose-200/70">
                              <Calendar className="w-3 h-3 text-rose-600" />
                              {formatDateOnly(exp.createdAt)}
                            </span>
                            <span className="block text-[10px] text-slate-400 font-medium mt-0.5 pl-1">
                              Pukul {formatTimeOnly(exp.createdAt)}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-slate-800">{exp.title}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {exp.notes} • <span className="text-slate-400">Oleh {exp.recordedBy}</span>
                            </p>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold text-[11px]">
                              {exp.category}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-extrabold text-rose-600 whitespace-nowrap tabular-nums">
                            - {formatRupiah(exp.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 7. LAPORAN KEUNTUNGAN (KHUSUS ADMIN) */}
          {activeMenu === 'keuntungan' && currentUser.role === 'admin' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 mb-2">
                    <span>Total Pendapatan (Bulan Ini)</span>
                    <ArrowUpRight className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-xl font-extrabold text-emerald-700">
                    {formatRupiah(stats.monthlyRevenue)}
                  </p>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 mb-2">
                    <span>Total Pengeluaran (Bulan Ini)</span>
                    <ArrowDownRight className="w-4 h-4 text-rose-600" />
                  </div>
                  <p className="text-xl font-extrabold text-rose-600">
                    {formatRupiah(stats.monthlyExpense)}
                  </p>
                </div>

                <div className="bg-gradient-to-br from-teal-700 to-teal-600 p-5 rounded-2xl text-white shadow-sm">
                  <p className="text-[11px] font-semibold text-teal-100 mb-2">
                    Laba Bersih (Keuntungan)
                  </p>
                  <p className="text-xl font-extrabold">{formatRupiah(stats.netProfit)}</p>
                  <p className="text-[10px] text-teal-100 mt-1">
                    Selisih pemasukan kotor dikurangi biaya operasional
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 8. PENGATURAN HARGA, LAYANAN & PARFUME (KHUSUS ADMIN) */}
          {activeMenu === 'pengaturan' && currentUser.role === 'admin' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Form Tambah Layanan Baru */}
                <div className="lg:col-span-5">
                  <form
                    onSubmit={handleAddService}
                    className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3.5"
                  >
                    <h3 className="font-bold text-sm text-slate-800">Tambah Layanan Baru</h3>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Nama Layanan *
                      </label>
                      <input
                        type="text"
                        value={newSrvName}
                        onChange={(e) => setNewSrvName(e.target.value)}
                        placeholder="Contoh: Cuci Selimut Tebal"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Jenis Layanan
                        </label>
                        <select
                          value={newSrvCategory}
                          onChange={(e) =>
                            setNewSrvCategory(e.target.value as 'kiloan' | 'satuan')
                          }
                          className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                        >
                          <option value="kiloan">Kiloan (/kg)</option>
                          <option value="satuan">Satuan (/pcs)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">
                          Estimasi Waktu
                        </label>
                        <input
                          type="text"
                          value={newSrvDuration}
                          onChange={(e) => setNewSrvDuration(e.target.value)}
                          placeholder="2 Hari"
                          className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Tarif Harga (Rp) *
                      </label>
                      <input
                        type="number"
                        value={newSrvPrice}
                        onChange={(e) => setNewSrvPrice(e.target.value)}
                        placeholder="10000"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs uppercase tracking-wider"
                    >
                      Tambah Layanan
                    </button>
                  </form>
                </div>

                {/* Tabel Edit Harga & Daftar Layanan */}
                <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-sm text-slate-800">
                        Daftar Harga & Layanan Aktif ({services.length})
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Ubah tarif layanan langsung atau hapus layanan yang tidak digunakan
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[560px]">
                      <thead>
                        <tr className="bg-slate-50/90 border-b border-slate-200/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="py-3.5 px-4">Layanan</th>
                          <th className="py-3.5 px-4 text-center">Tipe</th>
                          <th className="py-3.5 px-4 text-right">Tarif</th>
                          <th className="py-3.5 px-4 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {services.map((srv) => {
                          const isEditing = editingServiceId === srv.id;
                          return (
                            <tr
                              key={srv.id}
                              className="even:bg-slate-50/35 hover:bg-teal-50/35 transition-colors align-middle"
                            >
                              <td className="py-3.5 px-4">
                                <p className="font-bold text-slate-800">{srv.name}</p>
                                <p className="text-[11px] text-slate-400 mt-0.5">{srv.duration}</p>
                              </td>
                              <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                <span className="inline-block px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold text-[11px] uppercase">
                                  {srv.category}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap tabular-nums">
                                {isEditing ? (
                                  <input
                                    type="number"
                                    value={editPriceValue}
                                    onChange={(e) => setEditPriceValue(e.target.value)}
                                    className="w-28 px-2.5 py-1 text-right text-xs font-bold border border-teal-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                                  />
                                ) : (
                                  <span className="font-extrabold text-teal-700">
                                    {formatRupiah(srv.price)}/{srv.unit}
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  {isEditing ? (
                                    <button
                                      type="button"
                                      onClick={() => handleSaveServicePrice(srv.id)}
                                      className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                      title="Simpan Harga"
                                    >
                                      <Save className="w-3.5 h-3.5" />
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingServiceId(srv.id);
                                        setEditPriceValue(String(srv.price));
                                      }}
                                      className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-teal-50 hover:text-teal-700"
                                      title="Edit Harga"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteService(srv.id)}
                                    className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                                    title="Hapus Layanan"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Manajemen Jenis Parfum (Tambah, Edit & Hapus) */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                  <div>
                    <h3 className="font-bold text-sm text-slate-800">
                      Kelola Jenis Parfum ({perfumes.length})
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Tambah aroma parfum baru, edit nama/ikon, atau hapus pilihan parfum
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const cleanName = newPerfumeName.trim();
                    if (!cleanName) {
                      showToast('Masukkan nama aroma parfum baru!', 'error');
                      return;
                    }
                    if (
                      perfumes.some((p) => p.name.toLowerCase() === cleanName.toLowerCase())
                    ) {
                      showToast('Aroma parfum tersebut sudah ada!', 'error');
                      return;
                    }
                    const created: PerfumeOption = {
                      id: `perf-${Date.now()}`,
                      name: cleanName,
                      description: `Aroma parfum ${cleanName}`,
                      iconName: newPerfumeIcon,
                    };
                    setPerfumes((prev) => [...prev, created]);
                    if (db && firebaseReady && cloudUser) {
                      setDoc(
                        doc(db, 'artifacts', appId, 'public', 'data', 'perfumes', created.id),
                        created
                      ).catch(() => {});
                    }
                    setSelectedPerfume(created.name);
                    setNewPerfumeName('');
                    showToast(`Parfum "${created.name}" berhasil ditambahkan!`);
                  }}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2.5"
                >
                  <input
                    type="text"
                    value={newPerfumeName}
                    onChange={(e) => setNewPerfumeName(e.target.value)}
                    placeholder="Nama aroma parfum baru (misal: Lily White)"
                    className="sm:col-span-7 px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <select
                    value={newPerfumeIcon}
                    onChange={(e) =>
                      setNewPerfumeIcon(e.target.value as PerfumeOption['iconName'])
                    }
                    className="sm:col-span-3 px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="flower">Ikon Bunga</option>
                    <option value="wind">Ikon Segar</option>
                    <option value="droplets">Ikon Embun</option>
                    <option value="sparkles">Ikon Kilau</option>
                    <option value="sun">Ikon Mentari</option>
                  </select>
                  <button
                    type="submit"
                    className="sm:col-span-2 py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah
                  </button>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {perfumes.map((perf) => {
                    const isEditingPerf = editingPerfumeId === perf.id;
                    return (
                      <div
                        key={perf.id}
                        className="p-3.5 rounded-2xl border border-slate-200/90 bg-slate-50/60 flex items-center justify-between gap-2.5"
                      >
                        {isEditingPerf ? (
                          <div className="flex-1 space-y-2">
                            <input
                              type="text"
                              value={editPerfumeName}
                              onChange={(e) => setEditPerfumeName(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-semibold bg-white border border-teal-400 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                            />
                            <div className="flex items-center justify-between gap-2">
                              <select
                                value={editPerfumeIcon}
                                onChange={(e) =>
                                  setEditPerfumeIcon(
                                    e.target.value as PerfumeOption['iconName']
                                  )
                                }
                                className="px-2 py-1 text-[11px] font-semibold bg-white border border-slate-200 rounded-lg"
                              >
                                <option value="flower">Bunga</option>
                                <option value="wind">Segar</option>
                                <option value="droplets">Embun</option>
                                <option value="sparkles">Kilau</option>
                                <option value="sun">Mentari</option>
                              </select>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleSavePerfume(perf.id)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1"
                                >
                                  <Save className="w-3 h-3" />
                                  Simpan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPerfumeId(null)}
                                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] font-semibold"
                                >
                                  Batal
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 text-teal-600 flex items-center justify-center shrink-0">
                                {renderPerfumeIcon(perf.iconName)}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-800 truncate">
                                  {perf.name}
                                </p>
                                <p className="text-[11px] text-slate-400 truncate">
                                  {perf.description}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleStartEditPerfume(perf)}
                                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-teal-50 hover:text-teal-700 transition-colors"
                                title="Edit Parfum"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeletePerfume(perf.id)}
                                disabled={perfumes.length <= 1}
                                className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 transition-colors"
                                title="Hapus Parfum"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* 9. PENGATURAN DATA OWNER & TAMBAH KASIR (DARI NAVIGASI GARIS 3) */}
          {activeMenu === 'owner_kasir' && currentUser.role === 'admin' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Form Pengaturan Data Owner & Outlet */}
              <div className="lg:col-span-5">
                <form
                  onSubmit={handleSaveOwnerProfile}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4"
                >
                  <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                    <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-slate-800">Pengaturan Data Owner</h3>
                      <p className="text-[11px] text-slate-400">
                        Perbarui identitas pemilik dan informasi outlet
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nama Lengkap Owner *
                    </label>
                    <input
                      type="text"
                      value={ownerNameInput}
                      onChange={(e) => setOwnerNameInput(e.target.value)}
                      placeholder="Contoh: H. Ahmad Fauzi"
                      className="w-full px-3.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nama Outlet / Laundry *
                    </label>
                    <input
                      type="text"
                      value={ownerOutletInput}
                      onChange={(e) => setOwnerOutletInput(e.target.value)}
                      placeholder="CIPASUNG LAUNDRY"
                      className="w-full px-3.5 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Nomor WhatsApp Owner
                    </label>
                    <input
                      type="text"
                      value={ownerPhoneInput}
                      onChange={(e) => setOwnerPhoneInput(e.target.value)}
                      placeholder="0812-xxxx-xxxx"
                      className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Alamat Outlet
                    </label>
                    <input
                      type="text"
                      value={ownerAddressInput}
                      onChange={(e) => setOwnerAddressInput(e.target.value)}
                      placeholder="Jl. Raya Cipasung, Singaparna"
                      className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                  >
                    <Save className="w-4 h-4" />
                    Simpan Data Owner
                  </button>
                </form>
              </div>

              {/* Form Tambah Kasir & Daftar Akun Staf */}
              <div className="lg:col-span-7 space-y-5">
                <form
                  onSubmit={handleAddCashier}
                  className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4"
                >
                  <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                      <UserPlus className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-slate-800">Tambah Kasir Baru</h3>
                      <p className="text-[11px] text-slate-400">
                        Buat akun kasir beserta PIN login dan jadwal shift
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-1">
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Nama Kasir *
                      </label>
                      <input
                        type="text"
                        value={newCashierName}
                        onChange={(e) => setNewCashierName(e.target.value)}
                        placeholder="Contoh: Dini Rahmawati"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        PIN Login (4-6 Digit) *
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        value={newCashierPin}
                        onChange={(e) => setNewCashierPin(e.target.value.replace(/\D/g, ''))}
                        placeholder="3333"
                        className="w-full px-3 py-2 text-xs font-bold tracking-widest bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Shift Kerja
                      </label>
                      <input
                        type="text"
                        value={newCashierShift}
                        onChange={(e) => setNewCashierShift(e.target.value)}
                        placeholder="Pagi (07:00 - 15:00)"
                        className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Tambah Akun Kasir
                  </button>
                </form>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                  <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-sm text-slate-800">
                        Daftar Akun Owner & Kasir ({staffAccounts.length})
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Kelola akses staf yang muncul pada halaman login
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[540px]">
                      <thead>
                        <tr className="bg-slate-50/90 border-b border-slate-200/70 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                          <th className="py-3 px-4">Nama Staf</th>
                          <th className="py-3 px-4">Shift</th>
                          <th className="py-3 px-4 text-center">Status PIN</th>
                          <th className="py-3 px-4 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {staffAccounts.map((acc) => (
                          <tr
                            key={acc.id}
                            className="even:bg-slate-50/35 hover:bg-teal-50/35 transition-colors align-middle"
                          >
                            <td className="py-3 px-4">
                              <p className="font-bold text-slate-800">{acc.name}</p>
                              <span
                                className={`inline-block mt-0.5 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                  acc.role === 'admin'
                                    ? 'bg-teal-100 text-teal-700'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {acc.role}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                              {acc.shift}
                            </td>
                            <td className="py-3 px-4 text-center whitespace-nowrap font-semibold text-slate-500">
                              ••••
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              {acc.role === 'admin' ? (
                                <span className="text-[11px] text-slate-400 font-medium">
                                  Akun Utama
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCashier(acc.id)}
                                  className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                                  title="Hapus Kasir"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* MODAL KOTAK KONFIRMASI SETELAH SIMPAN TRANSAKSI (MENUMPUK + BACKDROP BLUR + ANIMASI) */}
      {lastSavedTransaction && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 flex items-center justify-center p-4 animate-[fadeBackdrop_0.25s_ease-out_forwards]">
          <style>{`
            @keyframes fadeBackdrop {
              from { opacity: 0; }
              to { opacity: 1; }
            }
            @keyframes popCardIn {
              0% {
                opacity: 0;
                transform: translateY(20px) scale(0.92);
              }
              70% {
                opacity: 1;
                transform: translateY(-3px) scale(1.015);
              }
              100% {
                opacity: 1;
                transform: translateY(0) scale(1);
              }
            }
            @keyframes checkBounceIn {
              0% {
                opacity: 0;
                transform: scale(0.4) rotate(-15deg);
              }
              70% {
                opacity: 1;
                transform: scale(1.12) rotate(4deg);
              }
              100% {
                opacity: 1;
                transform: scale(1) rotate(0deg);
              }
            }
          `}</style>
          <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden animate-[popCardIn_0.38s_cubic-bezier(0.22,1,0.36,1)_forwards]">
            {/* Header Gradient Kotak Pop-Up */}
            <div className="bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-500 p-6 text-white text-center relative">
              <button
                type="button"
                onClick={handleClosePostCheckoutModal}
                className="absolute top-3.5 right-3.5 p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white transition-colors"
                title="Tutup & Kembali ke Beranda"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-xs border border-white/30 flex items-center justify-center mx-auto mb-3 shadow-sm animate-[checkBounceIn_0.45s_cubic-bezier(0.22,1,0.36,1)_0.08s_both]">
                <CheckCircle2 className="w-8 h-8 text-white" />
              </div>

              <span className="inline-block px-3 py-0.5 rounded-full bg-white/15 border border-white/20 text-[10px] font-bold uppercase tracking-wider text-teal-50">
                Transaksi Berhasil Disimpan
              </span>
              <h3 className="text-base font-extrabold tracking-tight mt-1.5">
                {lastSavedTransaction.invoiceNumber}
              </h3>
              <p className="text-[11px] text-teal-100 mt-0.5">
                {formatDateTime(lastSavedTransaction.createdAt)}
              </p>
            </div>

            {/* Ringkasan Kotak Nota */}
            <div className="p-5 space-y-4">
              <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Pelanggan</span>
                  <span className="font-bold text-slate-800 text-right">
                    {lastSavedTransaction.customerName}
                  </span>
                </div>
                {lastSavedTransaction.customerAddress &&
                  lastSavedTransaction.customerAddress !== '-' && (
                    <div className="flex items-start justify-between gap-3">
                      <span className="text-slate-500 shrink-0">Alamat</span>
                      <span className="font-medium text-slate-700 text-right line-clamp-2">
                        {lastSavedTransaction.customerAddress}
                      </span>
                    </div>
                  )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Parfum</span>
                  <span className="font-semibold text-teal-700">
                    {lastSavedTransaction.perfume}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80">
                  <span className="font-bold text-slate-700">Total Tagihan</span>
                  <span className="text-sm font-extrabold text-teal-700 tabular-nums">
                    {formatRupiah(lastSavedTransaction.total)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Pembayaran</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      lastSavedTransaction.paymentMethod === 'Bayar Akhir'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {lastSavedTransaction.paymentMethod}
                  </span>
                </div>
              </div>

              {/* Tombol Aksi Struk & WhatsApp */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const trxToPrint = lastSavedTransaction;
                    setLastSavedTransaction(null);
                    setReceiptTransaction(trxToPrint);
                  }}
                  className="py-2.5 px-3.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  Cetak Struk
                </button>
                <a
                  href={buildWhatsAppReceiptUrl(lastSavedTransaction)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                >
                  <Share2 className="w-4 h-4" />
                  Share WhatsApp
                </a>
              </div>

              {/* Tombol Selesai Kembali ke Menu Beranda Paling Atas */}
              <button
                type="button"
                onClick={handleClosePostCheckoutModal}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs uppercase tracking-wider transition-colors flex items-center justify-center gap-2"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-teal-400" />
                Selesai & Kembali ke Beranda
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CETAK STRUK THERMAL */}
      {receiptTransaction && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-5 font-mono text-xs text-slate-800 space-y-3" id="printable-receipt">
              <div className="text-center border-b border-dashed border-slate-300 pb-3">
                <h3 className="font-bold text-sm uppercase">{ownerProfile.outletName}</h3>
                <p className="text-[11px] text-slate-500">
                  {ownerProfile.address}
                </p>
                <p className="text-[11px] text-slate-500">WA: {ownerProfile.phone}</p>
              </div>

              <div className="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-2.5">
                <div className="flex justify-between">
                  <span>Nota:</span>
                  <span className="font-bold">{receiptTransaction.invoiceNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tanggal:</span>
                  <span>{formatDateTime(receiptTransaction.createdAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Pelanggan:</span>
                  <span className="font-bold">
                    {receiptTransaction.customerName} (
                    {receiptTransaction.isMember ? 'Member' : 'Non-Member'})
                  </span>
                </div>
                {receiptTransaction.customerAddress &&
                  receiptTransaction.customerAddress !== '-' && (
                    <div className="flex justify-between gap-2">
                      <span className="shrink-0">Alamat:</span>
                      <span className="text-right">{receiptTransaction.customerAddress}</span>
                    </div>
                  )}
                <div className="flex justify-between">
                  <span>Parfum:</span>
                  <span>{receiptTransaction.perfume}</span>
                </div>
              </div>

              <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-2.5">
                {receiptTransaction.items.map((item, idx) => (
                  <div key={idx}>
                    <p className="font-semibold">{item.name}</p>
                    <div className="flex justify-between text-[11px] text-slate-600">
                      <span>
                        {item.quantity} {item.unit} x {formatRupiah(item.price)}
                      </span>
                      <span className="font-bold text-slate-800">
                        {formatRupiah(Math.round(item.price * item.quantity))}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-[11px]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatRupiah(receiptTransaction.subtotal)}</span>
                </div>
                {receiptTransaction.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>
                      Potongan Kuota ({receiptTransaction.quotaUsedKg || 0} kg)
                    </span>
                    <span>-{formatRupiah(receiptTransaction.discount)}</span>
                  </div>
                )}
                {receiptTransaction.isMember && (
                  <div className="flex justify-between text-[10px] text-teal-800">
                    <span>
                      Paket ({receiptTransaction.memberPackage === '30kg'
                        ? '30kg/bulan Rp.200.000'
                        : '20kg/bulan Rp150.000'})
                    </span>
                    <span>Sisa: {receiptTransaction.remainingQuotaAfter ?? 0} kg</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-xs pt-1 border-t border-slate-200">
                  <span>TOTAL</span>
                  <span>{formatRupiah(receiptTransaction.total)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Bayar ({receiptTransaction.paymentMethod})</span>
                  <span>{formatRupiah(receiptTransaction.amountPaid)}</span>
                </div>
                {receiptTransaction.paymentMethod === 'Bayar Akhir' ? (
                  <div className="flex justify-between font-bold text-amber-700">
                    <span>Status Bayar</span>
                    <span>BAYAR AKHIR</span>
                  </div>
                ) : (
                  <div className="flex justify-between font-bold">
                    <span>Kembalian</span>
                    <span>{formatRupiah(receiptTransaction.changeAmount)}</span>
                  </div>
                )}
              </div>

              <div className="text-center text-[10px] text-slate-500 pt-2 border-t border-dashed border-slate-300">
                <p>Terima kasih telah mempercayakan cucian Anda!</p>
                <p>Kasir: {receiptTransaction.cashierName}</p>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200 flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                Cetak Nota
              </button>
              <a
                href={buildWhatsAppReceiptUrl(receiptTransaction)}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-4 h-4" />
                WA
              </a>
              <button
                type="button"
                onClick={() => setReceiptTransaction(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST NOTIFICATION */}
      {toastMessage && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-lg border text-xs font-semibold flex items-center gap-2 transition-all ${
            toastMessage.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : 'bg-slate-900 text-white border-slate-800'
          }`}
        >
          {toastMessage.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-200 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}
    </div>
  );
}
