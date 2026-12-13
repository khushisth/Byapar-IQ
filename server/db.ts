import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DB_PATH = path.join(here, 'byapariq.db');
export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  business_name TEXT NOT NULL DEFAULT 'My Shop',
  business_type TEXT NOT NULL DEFAULT 'retail',
  owner_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'NPR',
  vat_enabled INTEGER NOT NULL DEFAULT 1,
  vat_rate REAL NOT NULL DEFAULT 13,
  invoice_prefix TEXT NOT NULL DEFAULT 'INV',
  invoice_style TEXT NOT NULL DEFAULT 'classic',
  language TEXT NOT NULL DEFAULT 'en',
  setup_done INTEGER NOT NULL DEFAULT 0,
  bill_counter INTEGER NOT NULL DEFAULT 1001,
  marketing_budget REAL NOT NULL DEFAULT 3000
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT,
  password TEXT,
  role TEXT NOT NULL DEFAULT 'Owner',
  permission TEXT NOT NULL DEFAULT 'full',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_type TEXT NOT NULL,
  name TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_type TEXT NOT NULL,
  name TEXT NOT NULL,
  category_id INTEGER,
  price REAL NOT NULL,
  cost REAL NOT NULL DEFAULT 0,
  stock REAL NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT 'pcs',
  variant TEXT,
  expiry TEXT,
  image TEXT,
  low_stock REAL NOT NULL DEFAULT 5,
  barcode TEXT,
  weight REAL NOT NULL DEFAULT 5,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_type TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS customer_payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL,
  amount REAL NOT NULL,
  mode TEXT NOT NULL DEFAULT 'cash',
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS suppliers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_type TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  address TEXT,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS bills (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_type TEXT NOT NULL,
  bill_no TEXT NOT NULL,
  created_at TEXT NOT NULL,
  customer_id INTEGER,
  customer_name TEXT,
  subtotal REAL NOT NULL DEFAULT 0,
  discount REAL NOT NULL DEFAULT 0,
  discount_type TEXT NOT NULL DEFAULT 'rs',
  vat REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  paid REAL NOT NULL DEFAULT 0,
  payment TEXT NOT NULL DEFAULT 'cash',
  status TEXT NOT NULL DEFAULT 'paid',
  note TEXT,
  held_label TEXT,
  parent_bill_id INTEGER
);
CREATE TABLE IF NOT EXISTS bill_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bill_id INTEGER NOT NULL,
  product_id INTEGER,
  name TEXT NOT NULL,
  qty REAL NOT NULL,
  price REAL NOT NULL,
  cost REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS purchases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_type TEXT NOT NULL,
  ref TEXT NOT NULL,
  created_at TEXT NOT NULL,
  supplier_id INTEGER,
  total REAL NOT NULL DEFAULT 0,
  paid REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'received',
  note TEXT
);
CREATE TABLE IF NOT EXISTS purchase_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_id INTEGER NOT NULL,
  product_id INTEGER,
  name TEXT NOT NULL,
  qty REAL NOT NULL,
  cost REAL NOT NULL,
  total REAL NOT NULL
);
CREATE TABLE IF NOT EXISTS expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_type TEXT NOT NULL,
  created_at TEXT NOT NULL,
  category TEXT NOT NULL,
  amount REAL NOT NULL,
  note TEXT,
  payment TEXT NOT NULL DEFAULT 'cash',
  receipt INTEGER NOT NULL DEFAULT 0,
  photo TEXT
);
CREATE TABLE IF NOT EXISTS stock_moves (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_type TEXT NOT NULL,
  product_id INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  type TEXT NOT NULL,
  qty REAL NOT NULL,
  note TEXT
);
CREATE TABLE IF NOT EXISTS alert_state (
  key TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS suggestion_state (
  key TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_type TEXT NOT NULL,
  platform TEXT NOT NULL,
  tone TEXT NOT NULL,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft',
  scheduled_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS social_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_type TEXT NOT NULL,
  platform TEXT NOT NULL,
  handle TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
);
CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  business_type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'info',
  created_at TEXT NOT NULL,
  read INTEGER NOT NULL DEFAULT 0,
  link TEXT
);
`);

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */
const rng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const pad = (n: number) => String(n).padStart(2, '0');
const today = new Date();
today.setHours(12, 0, 0, 0);

export const dayKey = (offset = 0) => {
  const d = new Date(today);
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const stamp = (offset: number, h: number, m: number) => `${dayKey(offset)}T${pad(h)}:${pad(m)}`;

db.exec(`
CREATE INDEX IF NOT EXISTS idx_products_type ON products(business_type, active);
CREATE INDEX IF NOT EXISTS idx_bills_type_date ON bills(business_type, created_at);
CREATE INDEX IF NOT EXISTS idx_bill_items_bill ON bill_items(bill_id);
CREATE INDEX IF NOT EXISTS idx_bill_items_product ON bill_items(product_id);
`);

// small forward-only migrations for databases created by an earlier build
const addColumn = (table: string, column: string, type: string) => {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!cols.some((c) => c.name === column)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
};
addColumn('products', 'image', 'TEXT');
addColumn('expenses', 'photo', 'TEXT');

type P = [name: string, cat: number, price: number, cost: number, stock: number, unit: string, low: number, hype: number, extra?: { variant?: string; expiry?: string }];

type Shop = {
  type: string;
  name: string;
  owner: string;
  phone: string;
  address: string;
  categories: string[];
  products: P[];
  suppliers: string[];
  customers: string[];
  billsPerDay: number;
  dayFactor: number[]; // Sun..Sat
  growth: number;
  vatRate: number;
  expenses: { category: string; amount: number; every: number; note: string }[];
};

const shops: Shop[] = [
  {
    type: 'retail',
    name: 'Shrestha Kirana Pasal',
    owner: 'Bikash Shrestha',
    phone: '9841234567',
    address: 'Jhamsikhel, Lalitpur',
    categories: ['Grocery & staples', 'Snacks', 'Beverages', 'Household', 'Personal care', 'Dairy & eggs'],
    products: [
      ['Wai Wai Chicken Noodles 75g', 1, 25, 19, 240, 'pcs', 60, 20],
      ['Sunsilk Shampoo 180ml', 4, 245, 212, 34, 'pcs', 12, 5],
      ['Dhara Sunflower Oil 1L', 0, 340, 318, 26, 'pcs', 10, 7],
      ['Sona Mansuli Rice 5kg', 0, 1250, 1160, 4, 'bag', 5, 4],
      ['Amul Butter 100g', 5, 120, 105, 22, 'pcs', 8, 6],
      ['Coca-Cola 500ml', 2, 100, 84, 96, 'pcs', 24, 12],
      ['Real Orange Juice 1L', 2, 285, 255, 12, 'pcs', 6, 3],
      ['Parle-G Biscuit 120g', 1, 25, 20, 180, 'pcs', 40, 14],
      ['Surf Excel Detergent 1kg', 3, 390, 352, 18, 'pcs', 8, 4],
      ['Himalaya Neem Face Wash 100ml', 4, 320, 285, 9, 'pcs', 5, 3],
      ['Tokla Green Tea 100g', 2, 150, 128, 31, 'pcs', 10, 4],
      ['Chiura (Beaten Rice) 1kg', 0, 95, 82, 42, 'kg', 15, 6],
      ['Sujal Mustard Oil 1L', 0, 365, 338, 8, 'pcs', 10, 3],
      ['Dettol Soap 100g', 3, 65, 54, 64, 'pcs', 20, 5],
      ['Everest Iodized Salt 1kg', 0, 35, 28, 120, 'pcs', 30, 7],
      ['Dynamo Milk 500ml', 5, 65, 58, 40, 'pkt', 20, 10, { expiry: '2026-12-09' }],
      ['Maggi Masala Noodles 70g', 1, 30, 24, 150, 'pcs', 40, 8],
    ],
    suppliers: ['Bhatbhateni Wholesale', 'CG Foods Nepal', 'Unilever Nepal Distributor', 'Sujal Foods', 'Himalayan Dairy'],
    customers: ['Sita Sharma', 'Ram Bahadur Thapa', 'Anju Karki', 'Krishna Prasad Adhikari', 'Mina Tamang', 'Bikash Shrestha', 'Gita Gurung', 'Nirmala Rai', 'Sabina Maharjan', 'Deepak Bhattarai'],
    billsPerDay: 9,
    dayFactor: [1.05, 0.9, 0.92, 0.95, 1.0, 1.18, 1.12],
    growth: 0.14,
    vatRate: 13,
    expenses: [
      { category: 'Rent', amount: 22000, every: 30, note: 'Shop rent - Jhamsikhel' },
      { category: 'Staff salary', amount: 17000, every: 30, note: 'Sita didi (counter)' },
      { category: 'Electricity', amount: 2350, every: 30, note: 'NEA bill' },
      { category: 'Internet', amount: 1300, every: 30, note: 'WorldLink 40 Mbps' },
      { category: 'Transport', amount: 700, every: 7, note: 'Tempo and load ferry' },
      { category: 'Packaging', amount: 1250, every: 14, note: 'Plastic bags and tape' },
    ],
  },
  {
    type: 'cafe',
    name: 'Himalayan Bean Cafe',
    owner: 'Prakriti Rai',
    phone: '9801122334',
    address: 'Thamel Marg, Kathmandu',
    categories: ['Coffee', 'Tea & others', 'Cold drinks', 'Snacks & bakery', 'Meals'],
    products: [
      ['Masala Chiya', 1, 60, 18, 120, 'cup', 20, 25],
      ['Cappuccino 240ml', 0, 220, 62, 90, 'cup', 20, 18],
      ['Americano 240ml', 0, 180, 45, 80, 'cup', 20, 10],
      ['Chicken Steamed Momo (10 pcs)', 4, 220, 96, 60, 'plate', 15, 20],
      ['Veg Thukpa', 4, 230, 88, 45, 'bowl', 12, 9],
      ['Chocolate Croissant', 3, 170, 58, 24, 'pcs', 10, 7],
      ['Lemon Iced Tea', 2, 150, 38, 70, 'glass', 15, 11],
      ['Cold Coffee with Ice Cream', 2, 280, 92, 55, 'glass', 12, 9],
      ['Mutton Sekuwa Plate', 4, 420, 210, 30, 'plate', 8, 6],
      ['Masala Tea Pot (2 pax)', 1, 180, 44, 40, 'pot', 10, 4],
      ['Butter Toast & Honey', 3, 140, 42, 35, 'plate', 10, 3],
      ['Fresh Lime Soda', 2, 130, 30, 60, 'glass', 15, 6],
    ],
    suppliers: ['Himalayan Coffee Traders', 'Bhaktapur Dairy', 'Kathmandu Fresh Produce', 'Bakery Supplies Nepal'],
    customers: ['Anish Pradhan', 'Pooja Shrestha', 'Rajan Maharjan', 'Sneha Joshi', 'Kiran Lama', 'Asmita Basnet', 'Sujal Rana', 'Prakash Bhandari'],
    billsPerDay: 14,
    dayFactor: [0.85, 0.8, 0.85, 0.9, 1.0, 1.3, 1.35],
    growth: 0.08,
    vatRate: 13,
    expenses: [
      { category: 'Rent', amount: 38000, every: 30, note: 'Cafe rent - Thamel' },
      { category: 'Staff salary', amount: 34000, every: 30, note: 'Two baristas and kitchen' },
      { category: 'Electricity', amount: 4800, every: 30, note: 'NEA bill' },
      { category: 'Internet', amount: 1600, every: 30, note: 'Vianet business' },
      { category: 'Packaging', amount: 1900, every: 10, note: 'Cups, lids, bags' },
      { category: 'Marketing', amount: 2500, every: 30, note: 'Instagram boosts' },
    ],
  },
  {
    type: 'pharmacy',
    name: 'Nepal Aushadhi Pasal',
    owner: 'Ramesh Neupane',
    phone: '9851778899',
    address: 'Suryabinayak, Bhaktapur',
    categories: ['Tablets', 'Capsules', 'Syrups', 'Ointments', 'First aid', 'Baby care'],
    products: [
      ['Paracetamol 500mg (strip of 10)', 0, 20, 14, 300, 'strip', 60, 30, { expiry: '2028-04-30' }],
      ['Cetirizine 10mg (strip)', 0, 25, 17, 140, 'strip', 40, 12, { expiry: '2027-11-30' }],
      ['Pantoprazole 40mg (strip)', 1, 120, 92, 85, 'strip', 25, 8, { expiry: '2028-01-31' }],
      ['Metformin 500mg (strip)', 0, 45, 32, 96, 'strip', 30, 9, { expiry: '2027-09-30' }],
      ['Amoxicillin 500mg (strip)', 1, 180, 140, 40, 'strip', 20, 5, { expiry: '2027-07-31' }],
      ['ORS Sachet', 4, 25, 16, 200, 'sachet', 50, 14, { expiry: '2028-06-30' }],
      ['Cetamol Syrup 60ml (child)', 2, 95, 70, 46, 'bottle', 15, 6, { expiry: '2027-05-31' }],
      ['Cough Syrup 100ml', 2, 165, 128, 22, 'bottle', 10, 4, { expiry: '2027-03-31' }],
      ['Betadine Ointment 20g', 3, 145, 112, 18, 'tube', 8, 3, { expiry: '2027-12-31' }],
      ['Soframycin Cream 15g', 3, 110, 84, 12, 'tube', 8, 2, { expiry: '2027-02-28' }],
      ['Vitamin C 500mg (strip)', 0, 75, 54, 65, 'strip', 20, 5, { expiry: '2028-03-31' }],
      ['Digital Thermometer', 4, 850, 690, 6, 'pcs', 4, 1.5],
      ['Pampers Diapers M (5 pcs)', 5, 320, 265, 20, 'pack', 8, 2, { expiry: '2029-01-31' }],
      ['Normal Saline 500ml IV', 4, 120, 88, 25, 'bottle', 10, 1, { expiry: '2027-08-31' }],
      ['Zincol Syrup 60ml', 2, 110, 82, 14, 'bottle', 10, 1, { expiry: '2027-02-20' }],
      ['Surgical Mask (box of 50)', 4, 250, 180, 30, 'box', 10, 1],
    ],
    suppliers: ['Nepal Pharma Distributors', 'MedSupply Nepal', 'Lomus Pharmaceuticals', 'Kathmandu Surgicals'],
    customers: ['Sita Sharma', 'Hari Bahadur KC', 'Sarita Poudel', 'Nabin Shrestha', 'Kamala Devi Yadav', 'Bishal Magar', 'Rekha Thapa', 'Suresh Chaudhary'],
    billsPerDay: 12,
    dayFactor: [1.1, 0.95, 0.98, 1.0, 1.0, 1.05, 0.92],
    growth: 0.1,
    vatRate: 0,
    expenses: [
      { category: 'Rent', amount: 18000, every: 30, note: 'Pharmacy rent' },
      { category: 'Staff salary', amount: 24000, every: 30, note: 'Pharmacist and helper' },
      { category: 'Electricity', amount: 2100, every: 30, note: 'NEA bill' },
      { category: 'Internet', amount: 1200, every: 30, note: 'Subisu' },
      { category: 'Transport', amount: 900, every: 7, note: 'Delivery to regular patients' },
      { category: 'Maintenance', amount: 2400, every: 45, note: 'Refrigerator servicing' },
    ],
  },
  {
    type: 'wholesale',
    name: 'Sagarmatha Traders',
    owner: 'Dinesh Agrawal',
    phone: '9841556677',
    address: 'Kalimati, Kathmandu',
    categories: ['Staples', 'Packaged food', 'Beverages', 'Household'],
    products: [
      ['Sugar 50kg sack', 0, 4200, 3980, 18, 'sack', 6, 4],
      ['Sunflower Oil carton (12 x 1L)', 0, 3900, 3660, 24, 'carton', 8, 3],
      ['Wai Wai carton (30 pcs)', 1, 690, 620, 60, 'carton', 15, 5],
      ['Salt carton (24 x 1kg)', 0, 760, 690, 40, 'carton', 10, 3],
      ['Tokla Tea carton (24 x 100g)', 2, 3200, 2950, 15, 'carton', 6, 2],
      ['Surf Excel carton (12 x 1kg)', 3, 4300, 4050, 12, 'carton', 5, 2],
      ['Parle-G carton (48 pcs)', 1, 1080, 985, 35, 'carton', 10, 4],
      ['Maggi Noodles carton (48 pcs)', 1, 1200, 1080, 28, 'carton', 8, 3],
    ],
    suppliers: ['CG Foods Nepal', 'Unilever Nepal Distributor', 'Sujal Foods', 'Nepal Sugar Mills'],
    customers: ['Himalayan Grocery Store', 'New Road General Store', 'Patan Mini Mart', 'Kirtipur Kirana', 'Bhaktapur Suppliers', 'Lalitpur Traders'],
    billsPerDay: 5,
    dayFactor: [0.8, 1.1, 1.0, 1.0, 1.05, 1.1, 0.9],
    growth: 0.12,
    vatRate: 13,
    expenses: [
      { category: 'Rent', amount: 30000, every: 30, note: 'Warehouse rent' },
      { category: 'Staff salary', amount: 42000, every: 30, note: 'Two loaders and one accountant' },
      { category: 'Transport', amount: 5200, every: 7, note: 'Truck delivery' },
      { category: 'Electricity', amount: 3200, every: 30, note: 'Warehouse NEA' },
    ],
  },
  {
    type: 'service',
    name: 'Kathmandu Bike Workshop',
    owner: 'Santosh Tamang',
    phone: '9861223344',
    address: 'Baneshwor, Kathmandu',
    categories: ['Labour', 'Parts', 'Oil & fluids', 'Washing'],
    products: [
      ['General service', 0, 800, 250, 999, 'job', 0, 6],
      ['Engine oil change (Castrol)', 2, 1450, 1050, 60, 'job', 10, 8],
      ['Brake pad replacement', 1, 1850, 1200, 24, 'job', 6, 4],
      ['Chain sprocket set', 1, 4200, 3100, 10, 'job', 4, 2],
      ['Puncture repair', 0, 250, 60, 999, 'job', 0, 5],
      ['Full wash', 3, 500, 150, 999, 'job', 0, 4],
      ['Battery check', 0, 300, 0, 999, 'job', 0, 2],
      ['Clutch plate replacement', 1, 2600, 1850, 8, 'job', 3, 1.5],
    ],
    suppliers: ['Bike Parts Nepal', 'Castrol Distributor', 'Kathmandu Tyre House'],
    customers: ['Anil Shrestha', 'Sunita Rai', 'Prabin Gurung', 'Manoj Karki', 'Aashish Lama'],
    billsPerDay: 6,
    dayFactor: [0.7, 1.1, 1.0, 0.95, 1.0, 1.2, 0.9],
    growth: 0.09,
    vatRate: 13,
    expenses: [
      { category: 'Rent', amount: 20000, every: 30, note: 'Workshop rent' },
      { category: 'Staff salary', amount: 38000, every: 30, note: 'Two mechanics' },
      { category: 'Electricity', amount: 2600, every: 30, note: 'NEA' },
      { category: 'Tools', amount: 3500, every: 40, note: 'Tool replacement' },
    ],
  },
  {
    type: 'ecommerce',
    name: 'Patan Handicrafts Store',
    owner: 'Sneha Maharjan',
    phone: '9808776655',
    address: 'Patan Dhoka, Lalitpur',
    categories: ['Stationery', 'Accessories', 'Home decor', 'Clothing', 'Jewellery'],
    products: [
      ['Handmade Lokta Notebook A5', 0, 650, 380, 42, 'pcs', 10, 5],
      ['Felt Ball Keychain', 1, 250, 110, 120, 'pcs', 25, 6],
      ['Pashmina Shawl (blend)', 3, 3200, 2100, 14, 'pcs', 5, 3],
      ['Brass Singing Bowl 10cm', 2, 2400, 1550, 9, 'pcs', 4, 2],
      ['Dhaka Topi (cotton)', 3, 850, 520, 26, 'pcs', 8, 3],
      ['Wooden Yak Figurine', 2, 1200, 700, 18, 'pcs', 6, 2],
      ['Hemp Tote Bag', 1, 950, 540, 30, 'pcs', 8, 4],
      ['Silver Plated Earrings', 4, 1450, 880, 16, 'pair', 6, 3],
    ],
    suppliers: ['Patan Craft Collective', 'Bhaktapur Handicraft House', 'Nepal Hemp Works'],
    customers: ['Rita Bajracharya', 'Manisha Shakya', 'Sophie Martin', 'Tenzing Sherpa', 'Alina Gurung'],
    billsPerDay: 6,
    dayFactor: [1.0, 0.95, 0.9, 0.95, 1.05, 1.2, 1.15],
    growth: 0.2,
    vatRate: 13,
    expenses: [
      { category: 'Rent', amount: 15000, every: 30, note: 'Studio rent' },
      { category: 'Packaging', amount: 2200, every: 7, note: 'Courier packing' },
      { category: 'Marketing', amount: 4000, every: 30, note: 'Meta ads' },
      { category: 'Transport', amount: 1100, every: 7, note: 'Courier pickup' },
    ],
  },
];

const expenseSpike = 3.1; // electricity bill spike for the anomaly example

function seedIfEmpty() {
  const count = (db.prepare('SELECT COUNT(*) AS c FROM products').get() as { c: number }).c;
  if (count > 0) return;

  const nowIso = new Date().toISOString().slice(0, 16);
  const insertSettings = db.prepare(
    `INSERT INTO settings (id, business_name, business_type, owner_name, phone, address, vat_enabled, vat_rate, setup_done)
     VALUES (1, ?, ?, ?, ?, ?, 1, 13, 0)`,
  );
  insertSettings.run(shops[0].name, shops[0].type, shops[0].owner, shops[0].phone, shops[0].address);
  db.prepare(`INSERT INTO users (name, phone, email, role, permission, created_at) VALUES (?, ?, ?, 'Owner', 'full', ?)`).run(
    shops[0].owner,
    shops[0].phone,
    'bikash@shresthakirana.com.np',
    nowIso,
  );

  const insCat = db.prepare('INSERT INTO categories (business_type, name) VALUES (?, ?)');
  const insProduct = db.prepare(
    `INSERT INTO products (business_type, name, category_id, price, cost, stock, unit, variant, expiry, low_stock, barcode, weight, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insCustomer = db.prepare('INSERT INTO customers (business_type, name, phone, address, created_at) VALUES (?, ?, ?, ?, ?)');
  const insSupplier = db.prepare('INSERT INTO suppliers (business_type, name, phone, address, created_at) VALUES (?, ?, ?, ?, ?)');
  const insBill = db.prepare(
    `INSERT INTO bills (business_type, bill_no, created_at, customer_id, customer_name, subtotal, discount, discount_type, vat, total, paid, payment, status, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insBillItem = db.prepare('INSERT INTO bill_items (bill_id, product_id, name, qty, price, cost, total) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const insExpense = db.prepare('INSERT INTO expenses (business_type, created_at, category, amount, note, payment, receipt) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const insPurchase = db.prepare('INSERT INTO purchases (business_type, ref, created_at, supplier_id, total, paid, status, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  const insPurchaseItem = db.prepare('INSERT INTO purchase_items (purchase_id, product_id, name, qty, cost, total) VALUES (?, ?, ?, ?, ?, ?)');
  const insPayment = db.prepare('INSERT INTO customer_payments (customer_id, amount, mode, created_at) VALUES (?, ?, ?, ?)');
  const insPost = db.prepare('INSERT INTO posts (business_type, platform, tone, body, status, scheduled_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const insAccount = db.prepare('INSERT INTO social_accounts (business_type, platform, handle, status) VALUES (?, ?, ?, ?)');
  const insNote = db.prepare('INSERT INTO notifications (business_type, title, body, kind, created_at, read, link) VALUES (?, ?, ?, ?, ?, ?, ?)');
  const insMove = db.prepare('INSERT INTO stock_moves (business_type, product_id, created_at, type, qty, note) VALUES (?, ?, ?, ?, ?, ?)');

  db.exec('BEGIN');
  try {
    shops.forEach((shop, shopIndex) => {
      const random = rng(9001 + shopIndex * 733);
      const catIds = shop.categories.map((name) => Number(insCat.run(shop.type, name).lastInsertRowid));
      const products: { id: number; name: string; price: number; cost: number; cat: number; weight: number; unit: string }[] = [];
      shop.products.forEach((p, i) => {
        const [name, cat, price, cost, stock, unit, low, hype, extra] = p;
        const res = insProduct.run(
          shop.type,
          name,
          catIds[cat],
          price,
          cost,
          stock,
          unit,
          extra?.variant ?? null,
          extra?.expiry ?? null,
          low,
          `8901${shopIndex}${String(100000 + i * 37).slice(0, 6)}`,
          hype,
          nowIso,
        );
        products.push({ id: Number(res.lastInsertRowid), name, price, cost, cat, weight: hype, unit });
      });

      const supplierIds = shop.suppliers.map((name, i) =>
        Number(insSupplier.run(shop.type, name, `98${shopIndex}${String(4100000 + i * 7331).slice(0, 7)}`, ['Kathmandu', 'Lalitpur', 'Bhaktapur'][i % 3], nowIso).lastInsertRowid),
      );
      const customerIds = shop.customers.map((name, i) =>
        Number(insCustomer.run(shop.type, name, `98${shopIndex}${String(4400000 + i * 6173).slice(0, 7)}`, null, nowIso).lastInsertRowid),
      );

      // 90 days of sales
      let billSeq = 1001;
      for (let back = 89; back >= 0; back--) {
        const offset = -back;
        const d = new Date(today);
        d.setDate(d.getDate() + offset);
        const weekday = d.getDay();
        let scale = shop.dayFactor[weekday] * (1 + (shop.growth * (89 - back)) / 89);
        if (back === 7) scale *= 0.42; // bandh / road closure
        if (back === 3) scale *= 1.38; // busy day
        if (back === 24) scale *= 0.62;
        const billsToday = Math.max(1, Math.round(shop.billsPerDay * scale * (0.86 + random() * 0.28)));

        for (let b = 0; b < billsToday; b++) {
          const hour = 8 + Math.floor(random() * 12);
          const minute = Math.floor(random() * 60);
          const createdAt = stamp(offset, hour, minute);
          const useCredit = random() < (shop.type === 'wholesale' ? 0.32 : 0.1);
          const customerIndex = random() < 0.72 ? Math.floor(random() * customerIds.length) : -1;
          const pay = useCredit ? 'credit' : random() < 0.62 ? 'cash' : 'qr';
          const itemCount = 1 + Math.floor(random() * 3);
          const chosen: typeof products = [];
          let guard = 0;
          while (chosen.length < Math.min(itemCount, products.length) && guard < 40) {
            guard++;
            const totalWeight = products.reduce((s, p) => s + p.weight, 0);
            let target = random() * totalWeight;
            for (const p of products) {
              target -= p.weight;
              if (target <= 0) {
                if (!chosen.includes(p)) chosen.push(p);
                break;
              }
            }
          }
          const lines = chosen.map((p) => {
            const qty = shop.type === 'wholesale' ? 1 + Math.floor(random() * 3) : 1 + Math.floor(random() * 2);
            const price = p.price;
            return { p, qty, price, total: price * qty };
          });
          const subtotal = lines.reduce((s, l) => s + l.total, 0);
          const discount = random() < 0.22 ? Math.round(subtotal * 0.05) : 0;
          const taxable = subtotal - discount;
          const vat = shop.vatRate > 0 && random() < 0.85 ? Math.round(taxable * (shop.vatRate / 100)) : 0;
          const total = taxable + vat;
          const billNo = `INV-${billSeq++}`;
          const billRes = insBill.run(
            shop.type,
            billNo,
            createdAt,
            customerIndex >= 0 ? customerIds[customerIndex] : null,
            customerIndex >= 0 ? shop.customers[customerIndex] : 'Walk-in',
            subtotal,
            discount,
            'rs',
            vat,
            total,
            pay === 'credit' ? 0 : total,
            pay,
            pay === 'credit' ? 'credit' : 'paid',
            null,
          );
          const billId = Number(billRes.lastInsertRowid);
          lines.forEach((l) => insBillItem.run(billId, l.p.id, l.p.name, l.qty, l.price, l.p.cost, l.total));
        }
      }

      // recurring expenses over 90 days
      shop.expenses.forEach((e, ei) => {
        for (let back = 89; back >= 0; back -= e.every) {
          const offset = -back;
          let amount = e.amount;
          const isSpike = /Electricity/i.test(e.category) && shop.type === 'retail' && back >= 9 && back <= 14;
          if (isSpike) amount = Math.round(amount * expenseSpike);
          if (random() < 0.18) amount = Math.round(amount * (0.92 + random() * 0.16));
          insExpense.run(shop.type, stamp(offset, 10, 30), e.category, amount, e.note, random() < 0.7 ? 'cash' : 'bank', random() < 0.25 ? 1 : 0);
          if (ei === 0 && isSpike) insExpense.run(shop.type, stamp(offset, 16, 10), 'Maintenance', 2400, 'Fridge compressor repair', 'cash', 1);
        }
      });

      // one clearly unusual expense, so the alert example has real evidence
      const electricity = shop.expenses.find((e) => /Electricity/i.test(e.category));
      if (electricity) {
        insExpense.run(
          shop.type,
          stamp(-12, 16, 10),
          'Electricity',
          Math.round(electricity.amount * 2.8),
          'Meter board replaced after a short circuit',
          'cash',
          1,
        );
      }

      // purchases
      for (let i = 0; i < 12; i++) {
        const back = Math.round(2 + i * 2.4);
        const supplier = i % supplierIds.length;
        const picked = products.filter((_, idx) => (idx + i) % 4 === 0).slice(0, 4);
        const lines = picked.map((p) => {
          const qty = 4 + Math.floor(random() * 20);
          return { p, qty, cost: p.cost, total: p.cost * qty };
        });
        const total = lines.reduce((s, l) => s + l.total, 0);
        const paid = i < 3 ? total : Math.round(total * 0.6);
        const ref = `PO-${2100 + i}`;
        const purchaseId = Number(
          insPurchase.run(shop.type, ref, stamp(-back, 9, 15), supplierIds[supplier], total, paid, paid >= total ? 'received' : 'partial', 'Weekly restock').lastInsertRowid,
        );
        lines.forEach((l) => {
          insPurchaseItem.run(purchaseId, l.p.id, l.p.name, l.qty, l.cost, l.total);
          insMove.run(shop.type, l.p.id, stamp(-back, 9, 15), 'purchase', l.qty, ref);
        });
        if (i === 2) {
          const p = products[products.length - 1];
          insMove.run(shop.type, p.id, stamp(-6, 18, 20), 'damaged', -2, 'Packet torn in storage');
        }
      }

      // credit payments: most cleared, a few still open
      customerIds.forEach((cid, i) => {
        if (i % 3 === 0) {
          insPayment.run(cid, 1500 + (i % 4) * 1000, 'cash', stamp(-(4 + (i % 7)), 17, 20));
        }
      });

      // marketing
      const platformSeed = shop.type === 'cafe' ? 'Instagram' : shop.type === 'ecommerce' ? 'Instagram' : 'Facebook';
      insPost.run(
        shop.type,
        platformSeed,
        'Friendly',
        shop.type === 'retail'
          ? 'Dashain stock has arrived. Wai Wai cartons, Dhara oil and Sona Mansuli rice are fresh in - order before the evening rush. Free home delivery within Jhamsikhel on orders over Rs 1,500.'
          : `${shop.name} is open today. Fresh stock, fair prices, and quick service. Come by before 7 pm.`,
        'published',
        stamp(-4, 11, 0),
        stamp(-5, 9, 0),
      );
      insPost.run(
        shop.type,
        platformSeed,
        'Warm',
        shop.type === 'retail'
          ? 'Winter mornings call for Tokla green tea. A 100g packet is Rs 150 this week - the same price as last year, even though our cost went up.'
          : 'New on the menu this week. Ask for it at the counter.',
        'scheduled',
        stamp(2, 8, 30),
        stamp(-1, 16, 0),
      );
      insAccount.run(shop.type, 'Facebook', '@' + shop.name.toLowerCase().replace(/[^a-z]+/g, ''), 'connected');
      insAccount.run(shop.type, 'Instagram', null, 'pending');
      insAccount.run(shop.type, 'TikTok', null, 'not_connected');

      insNote.run(shop.type, 'Stock is running low on 3 items', 'Check the low-stock list before the evening rush.', 'stock', stamp(0, 8, 5), 0, '/stock');
      insNote.run(shop.type, 'Credit payment due today', 'Two customers have credit older than 15 days.', 'credit', stamp(-1, 9, 40), 0, '/customers');
      insNote.run(shop.type, 'Yesterday closed above average', 'Sales were higher than a usual day. Insights has the detail.', 'sales', stamp(-1, 20, 10), 1, '/insights');
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

seedIfEmpty();

export const getSettings = () => db.prepare('SELECT * FROM settings WHERE id = 1').get() as Record<string, unknown>;
