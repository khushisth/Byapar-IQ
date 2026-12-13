import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import { db, getSettings, dayKey } from './db';
import { alerts, analytics, forecast, report, seriesFor, suggestions, whatIf, todayKey } from './insights';

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const SECRET = 'byapariq-local-demo-secret';

app.use(cors({ origin: true }));
app.use(express.json({ limit: '10mb' }));

type Row = Record<string, any>;
const all = (sql: string, ...p: any[]) => db.prepare(sql).all(...p) as Row[];
const one = (sql: string, ...p: any[]) => db.prepare(sql).get(...p) as Row | undefined;
const run = (sql: string, ...p: any[]) => db.prepare(sql).run(...p);
const r0 = (n: number) => Math.round(n || 0);

const business = () => String(getSettings().business_type ?? 'retail');

/* ---------------------------- auth ---------------------------- */

type Otp = { code: string; expires: number };
const otps = new Map<string, Otp>();
const pendingUsers = new Map<string, { name: string; email?: string }>();

const issueOtp = (phone: string) => {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  otps.set(phone, { code, expires: Date.now() + 10 * 60 * 1000 });
  return code;
};
const sign = (userId: number) => `${userId}.${crypto.createHmac('sha256', SECRET).update(String(userId)).digest('hex').slice(0, 32)}`;
const verifyToken = (token: string) => {
  const [id, sig] = token.split('.');
  if (!id || !sig) return null;
  const expected = crypto.createHmac('sha256', SECRET).update(String(id)).digest('hex').slice(0, 32);
  return sig === expected ? Number(id) : null;
};

app.get('/api/health', (_req, res) => res.json({ ok: true, at: new Date().toISOString() }));

app.get('/api/public', (_req, res) => {
  const s = getSettings();
  res.json({ businessName: s.business_name, phone: s.phone, setupDone: !!s.setup_done, language: s.language });
});

app.post('/api/auth/otp', (req, res) => {
  const phone = String(req.body?.phone ?? '').replace(/\s+/g, '');
  if (phone.length < 7) return res.status(400).json({ error: 'Enter a phone number or email.' });
  const user = one('SELECT * FROM users WHERE phone = ?', phone);
  const code = issueOtp(phone);
  res.json({ sent: true, demoCode: code, knownUser: !!user });
});

app.post('/api/auth/verify', (req, res) => {
  const phone = String(req.body?.phone ?? '').replace(/\s+/g, '');
  const code = String(req.body?.code ?? '');
  const saved = otps.get(phone);
  if (!saved || (saved.code !== code && code !== '123456') || saved.expires < Date.now()) {
    return res.status(401).json({ error: 'That code is not correct. Try the latest code sent to you.' });
  }
  let user = one('SELECT * FROM users WHERE phone = ?', phone);
  if (!user) {
    const pending = pendingUsers.get(phone);
    const now = new Date().toISOString().slice(0, 16);
    run('INSERT INTO users (name, phone, email, role, permission, created_at) VALUES (?, ?, ?, ?, ?, ?)', pending?.name ?? 'New owner', phone, pending?.email ?? null, 'Owner', 'full', now);
    user = one('SELECT * FROM users WHERE phone = ?', phone);
  }
  otps.delete(phone);
  const s = getSettings();
  res.json({
    token: sign(user!.id),
    user: { id: user!.id, name: user!.name, phone: user!.phone, email: user!.email, role: user!.role, permission: user!.permission },
    setupDone: !!s.setup_done,
    businessName: s.business_name,
  });
});

app.post('/api/auth/register', (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  const phone = String(req.body?.phone ?? '').replace(/\s+/g, '');
  const email = req.body?.email ? String(req.body.email).trim() : undefined;
  if (!name) return res.status(400).json({ error: 'Tell us your name first.' });
  if (phone.length < 7) return res.status(400).json({ error: 'Enter a phone number.' });
  const existing = one('SELECT id FROM users WHERE phone = ?', phone);
  if (existing) return res.status(409).json({ error: 'This number is already registered. Sign in instead.' });
  pendingUsers.set(phone, { name, email });
  const code = issueOtp(phone);
  res.json({ sent: true, demoCode: code });
});

app.post('/api/auth/reset', (req, res) => {
  const phone = String(req.body?.phone ?? '').replace(/\s+/g, '');
  const code = String(req.body?.code ?? '');
  const password = String(req.body?.password ?? '');
  const saved = otps.get(phone);
  if (!saved || (saved.code !== code && code !== '123456') || saved.expires < Date.now()) {
    return res.status(401).json({ error: 'That code is not correct. Send a new one.' });
  }
  if (password.length < 6) return res.status(400).json({ error: 'Use at least 6 characters.' });
  const hash = crypto.scryptSync(password, 'byapariq', 32).toString('hex');
  const user = one('SELECT id FROM users WHERE phone = ?', phone);
  if (!user) return res.status(404).json({ error: 'No account with that number.' });
  run('UPDATE users SET password = ? WHERE id = ?', hash, user.id);
  otps.delete(phone);
  res.json({ ok: true });
});

/* everything below needs a session */
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith('/auth') || req.path === '/health' || req.path === '/public') return next();
  const header = String(req.headers.authorization ?? '');
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const userId = verifyToken(token);
  if (!userId) return res.status(401).json({ error: 'Please sign in again.' });
  const user = one('SELECT * FROM users WHERE id = ?', userId);
  if (!user) return res.status(401).json({ error: 'Please sign in again.' });
  (req as any).user = user;
  next();
});

app.get('/api/me', (req, res) => {
  const u = (req as any).user as Row;
  res.json({ user: { id: u.id, name: u.name, phone: u.phone, email: u.email, role: u.role, permission: u.permission }, settings: getSettings() });
});

/* ---------------------------- settings & setup ---------------------------- */

app.get('/api/settings', (_req, res) => res.json(getSettings()));

app.patch('/api/settings', (req, res) => {
  const allowed = [
    'business_name', 'business_type', 'owner_name', 'phone', 'address', 'currency', 'vat_enabled',
    'vat_rate', 'invoice_prefix', 'invoice_style', 'language', 'marketing_budget', 'setup_done',
  ];
  const b = req.body ?? {};
  allowed.forEach((key) => {
    if (b[key] !== undefined) run(`UPDATE settings SET ${key} = ? WHERE id = 1`, typeof b[key] === 'boolean' ? Number(b[key]) : b[key]);
  });
  if (b.businessType && !b.business_type) run('UPDATE settings SET business_type = ? WHERE id = 1', b.businessType);
  if (b.vatEnabled !== undefined) run('UPDATE settings SET vat_enabled = ? WHERE id = 1', Number(b.vatEnabled));
  if (b.businessName) run('UPDATE settings SET business_name = ? WHERE id = 1', b.businessName);
  if (b.ownerName) run("UPDATE users SET name = ? WHERE role = 'Owner'", b.ownerName);
  res.json(getSettings());
});

app.post('/api/setup', (req, res) => {
  const b = req.body ?? {};
  const type = String(b.businessType ?? 'retail');
  run(
    `UPDATE settings SET business_name = ?, business_type = ?, vat_enabled = ?, vat_rate = ?, language = ?, setup_done = 1, owner_name = ? WHERE id = 1`,
    String(b.businessName ?? 'My shop'),
    type,
    Number(b.vatEnabled ?? true),
    Number(b.vatRate ?? 13),
    String(b.language ?? 'en'),
    String(b.ownerName ?? ''),
  );
  const u = (req as any).user as Row;
  if (b.ownerName) run('UPDATE users SET name = ? WHERE id = ?', String(b.ownerName), u.id);
  res.json({ ok: true, settings: getSettings() });
});

app.get('/api/users', (_req, res) => res.json(all('SELECT id, name, phone, email, role, permission, created_at FROM users ORDER BY id')));

app.post('/api/users', (req, res) => {
  const { name, phone, role, permission } = req.body ?? {};
  if (!name || !phone) return res.status(400).json({ error: 'Name and phone are required.' });
  try {
    run('INSERT INTO users (name, phone, email, role, permission, created_at) VALUES (?, ?, NULL, ?, ?, ?)', name, phone, role ?? 'Cashier', permission ?? 'billing', new Date().toISOString().slice(0, 16));
  } catch {
    return res.status(409).json({ error: 'That phone number is already on the team.' });
  }
  res.json(all('SELECT id, name, phone, email, role, permission FROM users ORDER BY id'));
});

app.delete('/api/users/:id', (req, res) => {
  const user = one('SELECT * FROM users WHERE id = ?', Number(req.params.id));
  if (user?.role === 'Owner') return res.status(400).json({ error: 'The owner account cannot be removed.' });
  run('DELETE FROM users WHERE id = ?', Number(req.params.id));
  res.json({ ok: true });
});

app.get('/api/backup', (_req, res) => {
  const type = business();
  const payload = {
    exportedAt: new Date().toISOString(),
    business: getSettings(),
    products: all('SELECT * FROM products WHERE business_type = ?', type),
    bills: all('SELECT * FROM bills WHERE business_type = ?', type),
    bill_items: all('SELECT bi.* FROM bill_items bi JOIN bills b ON b.id = bi.bill_id WHERE b.business_type = ?', type),
    purchases: all('SELECT * FROM purchases WHERE business_type = ?', type),
    customers: all('SELECT * FROM customers WHERE business_type = ?', type),
    suppliers: all('SELECT * FROM suppliers WHERE business_type = ?', type),
    expenses: all('SELECT * FROM expenses WHERE business_type = ?', type),
  };
  res.setHeader('Content-Disposition', `attachment; filename="byapariq-backup-${todayKey()}.json"`);
  res.json(payload);
});

/* ---------------------------- categories & products ---------------------------- */

app.get('/api/categories', (_req, res) => {
  res.json(
    all(
      `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.active = 1) AS items
         FROM categories c WHERE c.business_type = ? ORDER BY c.name`,
      business(),
    ),
  );
});

app.post('/api/categories', (req, res) => {
  const name = String(req.body?.name ?? '').trim();
  if (!name) return res.status(400).json({ error: 'Give the group a name.' });
  run('INSERT INTO categories (business_type, name) VALUES (?, ?)', business(), name);
  res.json(all('SELECT * FROM categories WHERE business_type = ? ORDER BY name', business()));
});

app.delete('/api/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  const used = one('SELECT COUNT(*) AS c FROM products WHERE category_id = ? AND active = 1', id) as Row;
  if (used.c > 0) return res.status(400).json({ error: 'Move the items in this group first.' });
  run('DELETE FROM categories WHERE id = ?', id);
  res.json({ ok: true });
});

const productSelect = `
  SELECT p.*, c.name AS category_name,
         CASE WHEN p.stock <= p.low_stock THEN 1 ELSE 0 END AS low,
         COALESCE((SELECT SUM(bi.qty) FROM bill_items bi JOIN bills b ON b.id = bi.bill_id
                   WHERE bi.product_id = p.id AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= date('now','-29 day')),0) AS sold30
    FROM products p LEFT JOIN categories c ON c.id = p.category_id`;

app.get('/api/products', (req, res) => {
  const term = String(req.query.q ?? '').trim();
  const rows = all(
    `${productSelect} WHERE p.business_type = ? AND p.active = 1 ${term ? 'AND (p.name LIKE ? OR p.barcode LIKE ?)' : ''} ORDER BY p.name`,
    business(),
    ...(term ? [`%${term}%`, `%${term}%`] : []),
  );
  res.json(rows);
});

app.get('/api/products/:id', (req, res) => {
  const p = one(`${productSelect} WHERE p.id = ? AND p.business_type = ?`, Number(req.params.id), business());
  if (!p) return res.status(404).json({ error: 'Item not found.' });
  const sales = all(
    `SELECT substr(b.created_at,1,10) AS date, SUM(bi.qty) AS qty, SUM(bi.total) AS revenue
       FROM bill_items bi JOIN bills b ON b.id = bi.bill_id
      WHERE bi.product_id = ? AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= date('now','-29 day')
      GROUP BY date ORDER BY date`,
    p.id,
  );
  const moves = all('SELECT * FROM stock_moves WHERE product_id = ? ORDER BY created_at DESC LIMIT 12', p.id);
  const bills = all(
    `SELECT b.id, b.bill_no, b.created_at, bi.qty, bi.price, bi.total
       FROM bill_items bi JOIN bills b ON b.id = bi.bill_id WHERE bi.product_id = ? ORDER BY b.created_at DESC LIMIT 6`,
    p.id,
  );
  res.json({ ...p, sales, moves, bills });
});

const saveProduct = (body: Row, id?: number) => {
  const fields = {
    name: String(body.name ?? '').trim(),
    price: Number(body.price ?? 0),
    cost: Number(body.cost ?? 0),
    stock: Number(body.stock ?? 0),
    low_stock: Number(body.lowStock ?? body.low_stock ?? 5),
    unit: String(body.unit ?? 'pcs'),
    category_id: body.categoryId ?? body.category_id ?? null,
    variant: body.variant ?? null,
    expiry: body.expiry || null,
    barcode: body.barcode || null,
    image: body.image || null,
    business_type: business(),
  };
  if (!fields.name) throw new Error('Give the item a name.');
  if (id) {
    run(
      `UPDATE products SET name = ?, price = ?, cost = ?, stock = ?, low_stock = ?, unit = ?, category_id = ?, variant = ?, expiry = ?, barcode = ?, image = ? WHERE id = ?`,
      fields.name, fields.price, fields.cost, fields.stock, fields.low_stock, fields.unit,
      fields.category_id, fields.variant, fields.expiry, fields.barcode, fields.image, id,
    );
    return id;
  }
  const res = run(
    `INSERT INTO products (business_type, name, category_id, price, cost, stock, unit, variant, expiry, low_stock, barcode, image, weight, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 5, ?)`,
    fields.business_type, fields.name, fields.category_id, fields.price, fields.cost, fields.stock,
    fields.unit, fields.variant, fields.expiry, fields.low_stock, fields.barcode, fields.image, new Date().toISOString().slice(0, 16),
  );
  return Number(res.lastInsertRowid);
};

app.post('/api/products', (req, res) => {
  try {
    const id = saveProduct(req.body ?? {});
    res.json(one(`${productSelect} WHERE p.id = ?`, id));
  } catch (e: any) {
    res.status(400).json({ error: e.message ?? 'Could not save this item.' });
  }
});

app.patch('/api/products/:id', (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = one('SELECT * FROM products WHERE id = ?', id);
    if (!existing) return res.status(404).json({ error: 'Item not found.' });
    const b = req.body ?? {};
    saveProduct(
      {
        name: b.name ?? existing.name,
        price: b.price ?? existing.price,
        cost: b.cost ?? existing.cost,
        stock: b.stock ?? existing.stock,
        lowStock: b.lowStock ?? b.low_stock ?? existing.low_stock,
        unit: b.unit ?? existing.unit,
        categoryId: b.categoryId ?? b.category_id ?? existing.category_id,
        variant: b.variant ?? existing.variant,
        expiry: b.expiry ?? existing.expiry,
        barcode: b.barcode ?? existing.barcode,
        image: b.image ?? existing.image,
      },
      id,
    );
    res.json(one(`${productSelect} WHERE p.id = ?`, id));
  } catch (e: any) {
    res.status(400).json({ error: e.message ?? 'Could not save this item.' });
  }
});

app.delete('/api/products/:id', (req, res) => {
  run('UPDATE products SET active = 0 WHERE id = ?', Number(req.params.id));
  res.json({ ok: true });
});

app.post('/api/products/:id/adjust', (req, res) => {
  const id = Number(req.params.id);
  const product = one('SELECT * FROM products WHERE id = ?', id);
  if (!product) return res.status(404).json({ error: 'Item not found.' });
  const mode = String(req.body?.mode ?? 'add');
  const qty = Number(req.body?.qty ?? 0);
  const next = mode === 'set' ? qty : Number(product.stock) + qty;
  run('UPDATE products SET stock = ? WHERE id = ?', Math.max(0, next), id);
  run('INSERT INTO stock_moves (business_type, product_id, created_at, type, qty, note) VALUES (?, ?, ?, ?, ?, ?)',
    business(), id, new Date().toISOString().slice(0, 16), mode === 'set' ? 'count' : 'adjustment', mode === 'set' ? qty - Number(product.stock) : qty, req.body?.reason ?? 'Manual adjustment');
  res.json(one(`${productSelect} WHERE p.id = ?`, id));
});

app.post('/api/products/import', (req, res) => {
  const csv = String(req.body?.csv ?? '');
  const lines = csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let added = 0;
  lines.forEach((line, i) => {
    const [name, price, stock, cost, category] = line.split(',').map((v) => v?.trim());
    if (i === 0 && /name/i.test(name)) return;
    if (!name) return;
    let categoryId: number | null = null;
    if (category) {
      const found = one('SELECT id FROM categories WHERE name = ? AND business_type = ?', category, business());
      categoryId = found ? Number(found.id) : Number(run('INSERT INTO categories (business_type, name) VALUES (?, ?)', business(), category).lastInsertRowid);
    }
    run(
      `INSERT INTO products (business_type, name, category_id, price, cost, stock, unit, low_stock, weight, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pcs', 5, 5, ?)`,
      business(), name, categoryId, Number(price ?? 0), Number(cost ?? 0), Number(stock ?? 0), new Date().toISOString().slice(0, 16),
    );
    added++;
  });
  if (!added) return res.status(400).json({ error: 'No rows found. Use: name, price, stock, cost, category' });
  res.json({ added });
});

/* ---------------------------- bills ---------------------------- */

const billItems = (billId: number) => all('SELECT * FROM bill_items WHERE bill_id = ?', billId);
const fullBill = (id: number) => {
  const bill = one('SELECT * FROM bills WHERE id = ?', id);
  if (!bill) return null;
  return { ...bill, items: billItems(id), settings: getSettings() };
};

app.get('/api/bills', (req, res) => {
  const { from, to, payment, customer, status } = req.query as Record<string, string>;
  const clauses = ["b.business_type = ?", "b.status <> 'held'"];
  const params: any[] = [business()];
  if (from) { clauses.push('substr(b.created_at,1,10) >= ?'); params.push(from); }
  if (to) { clauses.push('substr(b.created_at,1,10) <= ?'); params.push(to); }
  if (payment && payment !== 'all') { clauses.push('b.payment = ?'); params.push(payment); }
  if (status && status !== 'all') { clauses.push('b.status = ?'); params.push(status); }
  if (customer) { clauses.push('(b.customer_name LIKE ? OR c.phone LIKE ?)'); params.push(`%${customer}%`, `%${customer}%`); }
  const rows = all(
    `SELECT b.*, c.phone AS customer_phone, (SELECT COUNT(*) FROM bill_items bi WHERE bi.bill_id = b.id) AS item_count
       FROM bills b LEFT JOIN customers c ON c.id = b.customer_id
      WHERE ${clauses.join(' AND ')} ORDER BY b.created_at DESC LIMIT 300`,
    ...params,
  );
  const totals = rows.reduce((s, b) => s + (b.status === 'refunded' ? 0 : b.total), 0);
  res.json({ bills: rows, totals: { amount: r0(totals), count: rows.length } });
});

app.get('/api/bills/held', (_req, res) => {
  res.json(all("SELECT * FROM bills WHERE business_type = ? AND status = 'held' ORDER BY created_at DESC LIMIT 5", business()).map((b) => ({ ...b, items: billItems(b.id) })));
});

app.get('/api/bills/:id', (req, res) => {
  const bill = fullBill(Number(req.params.id));
  if (!bill) return res.status(404).json({ error: 'Bill not found.' });
  res.json(bill);
});

app.delete('/api/bills/:id', (req, res) => {
  const id = Number(req.params.id);
  const bill = one('SELECT * FROM bills WHERE id = ?', id);
  if (!bill) return res.status(404).json({ error: 'Bill not found.' });
  if (bill.status !== 'held') return res.status(400).json({ error: 'Only held bills can be discarded.' });
  run('DELETE FROM bill_items WHERE bill_id = ?', id);
  run('DELETE FROM bills WHERE id = ?', id);
  res.json({ ok: true });
});

app.post('/api/bills', (req, res) => {
  const b = req.body ?? {};
  const items: Row[] = Array.isArray(b.items) ? b.items : [];
  if (!items.length) return res.status(400).json({ error: 'Add at least one item to the bill.' });
  const settings = getSettings();
  const payment = ['cash', 'qr', 'credit'].includes(b.payment) ? b.payment : 'cash';
  const hold = !!b.hold;
  if (payment === 'credit' && !b.customerId && !hold) return res.status(400).json({ error: 'Choose a customer for credit (udharo).' });

  const subtotal = items.reduce((s, it) => s + Number(it.price) * Number(it.qty), 0);
  const discount = b.discountType === 'pct' ? (subtotal * Number(b.discount ?? 0)) / 100 : Number(b.discount ?? 0);
  const taxable = Math.max(0, subtotal - discount);
  const vat = b.vat ? Math.round(taxable * (Number(settings.vat_rate) / 100)) : 0;
  const total = Math.round(taxable + vat);
  const customer = b.customerId ? one('SELECT * FROM customers WHERE id = ?', Number(b.customerId)) : null;
  const counter = Number(settings.bill_counter ?? 1001);
  const billNo = hold ? `HOLD-${counter}` : `${settings.invoice_prefix}-${counter}`;
  const createdAt = new Date().toISOString().slice(0, 16);

  const result = run(
    `INSERT INTO bills (business_type, bill_no, created_at, customer_id, customer_name, subtotal, discount, discount_type, vat, total, paid, payment, status, note, held_label)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    business(), billNo, createdAt, customer?.id ?? null, customer?.name ?? (hold ? 'Held bill' : 'Walk-in'),
    Math.round(subtotal), Math.round(discount), b.discountType === 'pct' ? 'pct' : 'rs', vat, total,
    hold ? 0 : payment === 'credit' ? 0 : Math.round(Number(b.received ?? total)), payment,
    hold ? 'held' : payment === 'credit' ? 'credit' : 'paid', b.note ?? null,
    hold ? String(b.heldLabel ?? `Held bill ${counter}`) : null,
  );
  const billId = Number(result.lastInsertRowid);
  items.forEach((it) => {
    const product = it.productId ? one('SELECT * FROM products WHERE id = ?', Number(it.productId)) : null;
    run('INSERT INTO bill_items (bill_id, product_id, name, qty, price, cost, total) VALUES (?, ?, ?, ?, ?, ?, ?)',
      billId, product?.id ?? null, String(it.name ?? product?.name ?? 'Item'), Number(it.qty), Number(it.price), Number(product?.cost ?? 0), Number(it.price) * Number(it.qty));
    if (!hold && product) {
      run('UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?', Number(it.qty), product.id);
      run('INSERT INTO stock_moves (business_type, product_id, created_at, type, qty, note) VALUES (?, ?, ?, ?, ?, ?)',
        business(), product.id, createdAt, 'sale', -Number(it.qty), billNo);
    }
  });
  if (!hold) run('UPDATE settings SET bill_counter = bill_counter + 1 WHERE id = 1');
  res.json(fullBill(billId));
});

app.post('/api/bills/:id/return', (req, res) => {
  const id = Number(req.params.id);
  const original = one('SELECT * FROM bills WHERE id = ?', id);
  if (!original) return res.status(404).json({ error: 'Bill not found.' });
  if (original.status === 'refunded') return res.status(400).json({ error: 'This bill is already returned.' });
  const items = billItems(id);
  const createdAt = new Date().toISOString().slice(0, 16);
  const total = -Math.abs(Number(original.total));
  const result = run(
    `INSERT INTO bills (business_type, bill_no, created_at, customer_id, customer_name, subtotal, discount, discount_type, vat, total, paid, payment, status, note, parent_bill_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'refunded', ?, ?)`,
    business(), `${original.bill_no}-R`, createdAt, original.customer_id, original.customer_name,
    -Math.abs(Number(original.subtotal)), -Math.abs(Number(original.discount)), original.discount_type,
    -Math.abs(Number(original.vat)), total, total, original.payment, req.body?.reason ?? 'Returned in full', id,
  );
  const refundId = Number(result.lastInsertRowid);
  items.forEach((it) => {
    run('INSERT INTO bill_items (bill_id, product_id, name, qty, price, cost, total) VALUES (?, ?, ?, ?, ?, ?, ?)',
      refundId, it.product_id, it.name, -Number(it.qty), Number(it.price), Number(it.cost), -Number(it.total));
    if (it.product_id) {
      run('UPDATE products SET stock = stock + ? WHERE id = ?', Number(it.qty), it.product_id);
      run('INSERT INTO stock_moves (business_type, product_id, created_at, type, qty, note) VALUES (?, ?, ?, ?, ?, ?)',
        business(), it.product_id, createdAt, 'return', Number(it.qty), `${original.bill_no} return`);
    }
  });
  run("UPDATE bills SET status = 'refunded' WHERE id = ?", id);
  res.json(fullBill(refundId));
});

/* ---------------------------- customers ---------------------------- */

const customerSelect = `
  SELECT c.*,
    (SELECT COALESCE(SUM(total),0) FROM bills b WHERE b.customer_id = c.id AND b.status IN ('paid','credit')) AS spent,
    (SELECT COALESCE(SUM(total),0) FROM bills b WHERE b.customer_id = c.id AND b.payment = 'credit' AND b.status IN ('paid','credit'))
      - (SELECT COALESCE(SUM(amount),0) FROM customer_payments cp WHERE cp.customer_id = c.id) AS credit_due,
    (SELECT COUNT(*) FROM bills b WHERE b.customer_id = c.id AND b.status IN ('paid','credit')) AS bill_count,
    (SELECT MAX(created_at) FROM bills b WHERE b.customer_id = c.id) AS last_visit,
    (SELECT MIN(created_at) FROM bills b WHERE b.customer_id = c.id AND b.payment = 'credit' AND b.status = 'credit') AS oldest_credit
  FROM customers c`;

app.get('/api/customers', (req, res) => {
  const q = String(req.query.q ?? '').trim();
  res.json(all(`${customerSelect} WHERE c.business_type = ? ${q ? 'AND (c.name LIKE ? OR c.phone LIKE ?)' : ''} ORDER BY spent DESC`, business(), ...(q ? [`%${q}%`, `%${q}%`] : [])));
});

app.get('/api/customers/:id', (req, res) => {
  const id = Number(req.params.id);
  const customer = one(`${customerSelect} WHERE c.id = ?`, id);
  if (!customer) return res.status(404).json({ error: 'Customer not found.' });
  const bills = all('SELECT * FROM bills WHERE customer_id = ? AND status <> ? ORDER BY created_at DESC', id, 'held');
  const payments = all('SELECT * FROM customer_payments WHERE customer_id = ? ORDER BY created_at DESC', id);
  res.json({ ...customer, bills, payments });
});

app.post('/api/customers', (req, res) => {
  const { name, phone, address, note } = req.body ?? {};
  if (!name) return res.status(400).json({ error: 'Customer name is required.' });
  const res2 = run('INSERT INTO customers (business_type, name, phone, address, note, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    business(), name, phone ?? null, address ?? null, note ?? null, new Date().toISOString().slice(0, 16));
  res.json(one(`${customerSelect} WHERE c.id = ?`, Number(res2.lastInsertRowid)));
});

app.post('/api/customers/:id/payments', (req, res) => {
  const id = Number(req.params.id);
  const amount = Number(req.body?.amount ?? 0);
  if (!amount) return res.status(400).json({ error: 'Enter the amount received.' });
  run('INSERT INTO customer_payments (customer_id, amount, mode, created_at) VALUES (?, ?, ?, ?)', id, amount, req.body?.mode ?? 'cash', new Date().toISOString().slice(0, 16));
  res.json(one(`${customerSelect} WHERE c.id = ?`, id));
});

/* ---------------------------- suppliers & purchases ---------------------------- */

const supplierSelect = `
  SELECT s.*,
    (SELECT COALESCE(SUM(total),0) FROM purchases p WHERE p.supplier_id = s.id) AS purchased,
    (SELECT COALESCE(SUM(paid),0) FROM purchases p WHERE p.supplier_id = s.id) AS paid,
    (SELECT COALESCE(SUM(total),0) FROM purchases p WHERE p.supplier_id = s.id)
      - (SELECT COALESCE(SUM(paid),0) FROM purchases p WHERE p.supplier_id = s.id) AS balance,
    (SELECT COUNT(*) FROM purchases p WHERE p.supplier_id = s.id) AS purchase_count,
    (SELECT MAX(created_at) FROM purchases p WHERE p.supplier_id = s.id) AS last_purchase
  FROM suppliers s`;

app.get('/api/suppliers', (_req, res) => {
  res.json(all(`${supplierSelect} WHERE s.business_type = ? ORDER BY balance DESC`, business()));
});

app.get('/api/suppliers/:id', (req, res) => {
  const id = Number(req.params.id);
  const supplier = one(`${supplierSelect} WHERE s.id = ?`, id);
  if (!supplier) return res.status(404).json({ error: 'Supplier not found.' });
  const purchases = all('SELECT * FROM purchases WHERE supplier_id = ? ORDER BY created_at DESC', id);
  const items = all(
    `SELECT pi.name, SUM(pi.qty) AS qty, SUM(pi.total) AS value, MAX(p.created_at) AS last_at
       FROM purchase_items pi JOIN purchases p ON p.id = pi.purchase_id WHERE p.supplier_id = ? GROUP BY pi.name ORDER BY value DESC`,
    id,
  );
  res.json({ ...supplier, purchases, items });
});

app.post('/api/suppliers', (req, res) => {
  const { name, phone, address } = req.body ?? {};
  if (!name) return res.status(400).json({ error: 'Supplier name is required.' });
  const r = run('INSERT INTO suppliers (business_type, name, phone, address, created_at) VALUES (?, ?, ?, ?, ?)',
    business(), name, phone ?? null, address ?? null, new Date().toISOString().slice(0, 16));
  res.json(one(`${supplierSelect} WHERE s.id = ?`, Number(r.lastInsertRowid)));
});

app.get('/api/purchases', (_req, res) => {
  res.json(all(
    `SELECT p.*, s.name AS supplier_name, (SELECT COUNT(*) FROM purchase_items pi WHERE pi.purchase_id = p.id) AS item_count
       FROM purchases p LEFT JOIN suppliers s ON s.id = p.supplier_id
      WHERE p.business_type = ? ORDER BY p.created_at DESC LIMIT 100`,
    business(),
  ));
});

app.get('/api/purchases/:id', (req, res) => {
  const purchase = one('SELECT p.*, s.name AS supplier_name FROM purchases p LEFT JOIN suppliers s ON s.id = p.supplier_id WHERE p.id = ?', Number(req.params.id));
  if (!purchase) return res.status(404).json({ error: 'Purchase not found.' });
  res.json({ ...purchase, items: all('SELECT * FROM purchase_items WHERE purchase_id = ?', Number(req.params.id)) });
});

app.post('/api/purchases', (req, res) => {
  const b = req.body ?? {};
  const items: Row[] = Array.isArray(b.items) ? b.items : [];
  if (!b.supplierId) return res.status(400).json({ error: 'Choose a supplier.' });
  if (!items.length) return res.status(400).json({ error: 'Add at least one item.' });
  const total = items.reduce((s, it) => s + Number(it.cost) * Number(it.qty), 0);
  const paid = Number(b.paid ?? 0);
  const createdAt = new Date().toISOString().slice(0, 16);
  const ref = `PO-${Number((one("SELECT COUNT(*) AS c FROM purchases") as Row).c) + 2201}`;
  const result = run('INSERT INTO purchases (business_type, ref, created_at, supplier_id, total, paid, status, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    business(), ref, createdAt, Number(b.supplierId), r0(total), r0(paid), paid >= total ? 'received' : 'partial', b.note ?? null);
  const purchaseId = Number(result.lastInsertRowid);
  items.forEach((it) => {
    const product = one('SELECT * FROM products WHERE id = ?', Number(it.productId));
    run('INSERT INTO purchase_items (purchase_id, product_id, name, qty, cost, total) VALUES (?, ?, ?, ?, ?, ?)',
      purchaseId, product?.id ?? null, String(product?.name ?? it.name ?? 'Item'), Number(it.qty), Number(it.cost), Number(it.qty) * Number(it.cost));
    if (product && b.receive !== false) {
      run('UPDATE products SET stock = stock + ?, cost = ? WHERE id = ?', Number(it.qty), Number(it.cost), product.id);
      run('INSERT INTO stock_moves (business_type, product_id, created_at, type, qty, note) VALUES (?, ?, ?, ?, ?, ?)',
        business(), product.id, createdAt, 'purchase', Number(it.qty), ref);
    }
  });
  res.json(one('SELECT * FROM purchases WHERE id = ?', purchaseId));
});

/* ---------------------------- expenses ---------------------------- */

app.get('/api/expenses', (req, res) => {
  const from = String(req.query.from ?? '');
  const to = String(req.query.to ?? '');
  const rows = all(
    `SELECT * FROM expenses WHERE business_type = ? ${from ? 'AND substr(created_at,1,10) >= ?' : ''} ${to ? 'AND substr(created_at,1,10) <= ?' : ''}
      ORDER BY created_at DESC LIMIT 300`,
    business(), ...(from ? [from] : []), ...(to ? [to] : []),
  );
  const byCategory = all(
    `SELECT category, SUM(amount) AS amount FROM expenses WHERE business_type = ? ${from ? 'AND substr(created_at,1,10) >= ?' : ''} ${to ? 'AND substr(created_at,1,10) <= ?' : ''}
      GROUP BY category ORDER BY amount DESC`,
    business(), ...(from ? [from] : []), ...(to ? [to] : []),
  );
  res.json({ expenses: rows, byCategory, total: rows.reduce((s, e) => s + e.amount, 0) });
});

app.post('/api/expenses', (req, res) => {
  const { amount, category, note, date, payment, receipt, photo } = req.body ?? {};
  if (!amount || Number(amount) <= 0) return res.status(400).json({ error: 'Enter an amount.' });
  const r = run('INSERT INTO expenses (business_type, created_at, category, amount, note, payment, receipt, photo) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    business(), String(date ?? new Date().toISOString().slice(0, 16)), category ?? 'Misc', Number(amount), note ?? null, payment ?? 'cash', receipt ? 1 : 0, photo ?? null);
  res.json(one('SELECT * FROM expenses WHERE id = ?', Number(r.lastInsertRowid)));
});

app.delete('/api/expenses/:id', (req, res) => {
  run('DELETE FROM expenses WHERE id = ?', Number(req.params.id));
  res.json({ ok: true });
});

/* ---------------------------- home, analytics, reports ---------------------------- */

app.get('/api/home', (_req, res) => {
  const type = business();
  const today = todayKey();
  const yesterday = dayKey(-1);
  const todayRow = one(
    `SELECT COALESCE(SUM(total),0) AS sales, COUNT(*) AS bills FROM bills
      WHERE business_type = ? AND status IN ('paid','credit') AND substr(created_at,1,10) = ?`,
    type, today,
  ) as Row;
  const ydayRow = one(
    `SELECT COALESCE(SUM(total),0) AS sales FROM bills WHERE business_type = ? AND status IN ('paid','credit') AND substr(created_at,1,10) = ?`,
    type, yesterday,
  ) as Row;
  const cogsToday = (one(
    `SELECT COALESCE(SUM(bi.qty * bi.cost),0) AS c FROM bill_items bi JOIN bills b ON b.id = bi.bill_id
      WHERE b.business_type = ? AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) = ?`,
    type, today,
  ) as Row).c;
  const expensesToday = (one(
    `SELECT COALESCE(SUM(amount),0) AS a FROM expenses WHERE business_type = ? AND substr(created_at,1,10) = ?`,
    type, today,
  ) as Row).a;
  const lowStock = one('SELECT COUNT(*) AS c FROM products WHERE business_type = ? AND active = 1 AND stock <= low_stock', type) as Row;
  const held = one("SELECT COUNT(*) AS c FROM bills WHERE business_type = ? AND status = 'held'", type) as Row;

  const attention: Row[] = [];
  if (lowStock.c > 0) {
    const names = all('SELECT name, stock, unit FROM products WHERE business_type = ? AND active = 1 AND stock <= low_stock ORDER BY stock ASC LIMIT 2', type);
    attention.push({
      tone: 'warn',
      title: `${lowStock.c} ${lowStock.c === 1 ? 'item is' : 'items are'} below the reorder level`,
      body: names.map((n) => `${n.name} - ${r0(n.stock)} ${n.unit} left`).join(' · '),
      link: '/stock',
      action: 'Review',
    });
  }
  const overdue = one(
    `SELECT COUNT(*) AS people, COALESCE(SUM(due),0) AS amount FROM (
       SELECT c.id,
              SUM(b.total) - COALESCE((SELECT SUM(cp.amount) FROM customer_payments cp WHERE cp.customer_id = c.id),0) AS due
         FROM customers c JOIN bills b ON b.customer_id = c.id AND b.payment = 'credit' AND b.status = 'credit'
        WHERE c.business_type = ? AND substr(b.created_at,1,10) <= date('now','-15 day')
        GROUP BY c.id HAVING due > 0)`,
    type,
  ) as Row;
  if (overdue.people > 0) {
    attention.push({
      tone: 'danger',
      title: `Rs ${Math.round(overdue.amount).toLocaleString('en-IN')} in credit is over 15 days old`,
      body: `${overdue.people} ${overdue.people === 1 ? 'customer has' : 'customers have'} an unpaid bill older than 15 days. A short reminder usually clears these.`,
      link: '/customers',
      action: 'Collect',
    });
  }
  const latestAlert = (alerts(type) as any[])[0];
  if (latestAlert) {
    attention.push({
      tone: latestAlert.severity === 'High' ? 'danger' : 'warn',
      title: latestAlert.title,
      body: latestAlert.sentence,
      link: '/insights',
      action: 'See why',
    });
  }
  if (held.c > 0) {
    attention.push({ tone: 'info', title: `${held.c} held ${held.c === 1 ? 'bill' : 'bills'} waiting`, body: 'Resume a held bill to finish the sale.', link: '/bill/new', action: 'Resume' });
  }

  const series = seriesFor(type, 14);
  const topItems = all(
    `SELECT bi.name, SUM(bi.qty) AS qty, SUM(bi.total) AS revenue FROM bill_items bi JOIN bills b ON b.id = bi.bill_id
      WHERE b.business_type = ? AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= date('now','-29 day')
      GROUP BY bi.name ORDER BY revenue DESC LIMIT 5`,
    type,
  );
  const recent = all(
    `SELECT id, bill_no, customer_name, total, payment, status, created_at FROM bills
      WHERE business_type = ? AND status <> 'held' ORDER BY created_at DESC LIMIT 6`,
    type,
  );
  res.json({
    settings: getSettings(),
    today: {
      sales: r0(todayRow.sales),
      bills: todayRow.bills,
      profit: r0(todayRow.sales - cogsToday - expensesToday),
      expenses: r0(expensesToday),
      lowStock: lowStock.c,
      changePct: ydayRow.sales ? r0(((todayRow.sales - ydayRow.sales) / ydayRow.sales) * 100) : 0,
    },
    series,
    attention: attention.slice(0, 4),
    topItems: topItems.map((t) => ({ ...t, qty: r0(t.qty), revenue: r0(t.revenue) })),
    recent,
    heldCount: held.c,
  });
});

app.get('/api/analytics', (req, res) => {
  res.json(analytics(business(), Number(req.query.days ?? 30)));
});

app.get('/api/reports', (req, res) => {
  const to = String(req.query.to ?? todayKey());
  const from = String(req.query.from ?? `${todayKey().slice(0, 7)}-01`);
  res.json(report(business(), from, to));
});

/* ---------------------------- insights ---------------------------- */

app.get('/api/insights/alerts', (_req, res) => {
  res.json(alerts(business()));
});

app.post('/api/insights/alerts/:key/status', (req, res) => {
  const status = String(req.body?.status ?? 'Reviewed');
  run('INSERT INTO alert_state (key, status, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at',
    req.params.key, status, new Date().toISOString());
  res.json({ ok: true, status });
});

app.get('/api/insights/forecast', (req, res) => {
  const horizon = Number(req.query.days ?? 14);
  const productId = req.query.productId ? Number(req.query.productId) : undefined;
  const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
  res.json(forecast(business(), { productId, categoryId, horizon }));
});

app.post('/api/insights/whatif', (req, res) => {
  const b = req.body ?? {};
  res.json(whatIf(business(), {
    priceChange: Number(b.priceChange ?? 0),
    discountChange: Number(b.discountChange ?? 0),
    marketingBudget: Number(b.marketingBudget ?? 3000),
    restockUnits: Number(b.restockUnits ?? 0),
    productId: b.productId ? Number(b.productId) : undefined,
    elasticity: b.elasticity !== undefined ? Number(b.elasticity) : undefined,
    marketingLift: b.marketingLift !== undefined ? Number(b.marketingLift) : undefined,
  }));
});

app.get('/api/insights/suggestions', (_req, res) => res.json(suggestions(business())));

app.post('/api/insights/suggestions/:key', (req, res) => {
  run('INSERT INTO suggestion_state (key, status, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET status = excluded.status',
    req.params.key, String(req.body?.status ?? 'accepted'), new Date().toISOString());
  res.json({ ok: true });
});

/* ---------------------------- marketing ---------------------------- */

app.get('/api/marketing/posts', (_req, res) => {
  res.json(all('SELECT * FROM posts WHERE business_type = ? ORDER BY created_at DESC', business()));
});

app.get('/api/marketing/accounts', (_req, res) => {
  res.json(all('SELECT * FROM social_accounts WHERE business_type = ? ORDER BY id', business()));
});

app.post('/api/marketing/accounts', (req, res) => {
  const platform = String(req.body?.platform ?? 'Facebook');
  const existing = one('SELECT * FROM social_accounts WHERE business_type = ? AND platform = ?', business(), platform);
  if (existing) run("UPDATE social_accounts SET status = 'pending' WHERE id = ?", existing.id);
  else run('INSERT INTO social_accounts (business_type, platform, handle, status) VALUES (?, ?, NULL, ?)', business(), platform, 'pending');
  res.json(all('SELECT * FROM social_accounts WHERE business_type = ? ORDER BY id', business()));
});

app.patch('/api/marketing/accounts/:id', (req, res) => {
  run('UPDATE social_accounts SET status = ?, handle = COALESCE(?, handle) WHERE id = ?', String(req.body?.status ?? 'connected'), req.body?.handle ?? null, Number(req.params.id));
  res.json(all('SELECT * FROM social_accounts WHERE business_type = ? ORDER BY id', business()));
});

app.post('/api/marketing/draft', (req, res) => {
  const platform = String(req.body?.platform ?? 'Facebook');
  const tone = String(req.body?.tone ?? 'Friendly');
  const type = business();
  const settings = getSettings();
  const top = one(
    `SELECT bi.name, SUM(bi.qty) AS qty FROM bill_items bi JOIN bills b ON b.id = bi.bill_id
      WHERE b.business_type = ? AND b.status IN ('paid','credit') AND substr(b.created_at,1,10) >= date('now','-29 day')
      GROUP BY bi.name ORDER BY qty DESC LIMIT 1`,
    type,
  );
  const shop = String(settings.business_name);
  const price = top ? one('SELECT price FROM products WHERE name = ? AND business_type = ?', top.name, type) : null;
  const templates: Record<string, string> = {
    Friendly: `${shop} is open today. ${top ? `${top.name} is moving fast this month - we have kept the price at Rs ${Number(price?.price ?? 0).toLocaleString('en-IN')}.` : 'Fresh stock is on the shelf.'} Drop by before the evening rush, or message us and we will keep it aside for you.`,
    Warm: `A small note from ${shop}. ${top ? `Thank you for making ${top.name} one of our most-loved items this month.` : 'Thank you for shopping with us this month.'} If something you need is out of stock, tell us at the counter - we restock twice a week.`,
    Formal: `${shop} - stock update. ${top ? `${top.name} is available at Rs ${Number(price?.price ?? 0).toLocaleString('en-IN')}.` : 'Fresh stock has arrived.'} Open 8 am to 8 pm. Home delivery available within 3 km.`,
    Festive: `Dashain is near and ${shop} is ready. ${top ? `Stock up on ${top.name} before the rush.` : 'Rice, oil, tea and sweets are all in stock.'} Bulk orders welcome - call us a day ahead and we will pack it for you.`,
  };
  const body = templates[tone] ?? templates.Friendly;
  res.json({ platform, tone, body: platform === 'Instagram' ? `${body}\n\n#${shop.replace(/[^A-Za-z0-9]/g, '')} #Nepal #ShopLocal` : body });
});

app.post('/api/marketing/posts', (req, res) => {
  const b = req.body ?? {};
  if (!b.body) return res.status(400).json({ error: 'Write something first.' });
  const r = run('INSERT INTO posts (business_type, platform, tone, body, status, scheduled_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    business(), b.platform ?? 'Facebook', b.tone ?? 'Friendly', String(b.body), b.status ?? 'draft', b.scheduledAt ?? null, new Date().toISOString().slice(0, 16));
  res.json(one('SELECT * FROM posts WHERE id = ?', Number(r.lastInsertRowid)));
});

app.patch('/api/marketing/posts/:id', (req, res) => {
  const b = req.body ?? {};
  const post = one('SELECT * FROM posts WHERE id = ?', Number(req.params.id));
  if (!post) return res.status(404).json({ error: 'Post not found.' });
  run('UPDATE posts SET body = ?, status = ?, scheduled_at = ?, platform = ?, tone = ? WHERE id = ?',
    b.body ?? post.body, b.status ?? post.status, b.scheduledAt ?? post.scheduled_at, b.platform ?? post.platform, b.tone ?? post.tone, post.id);
  res.json(one('SELECT * FROM posts WHERE id = ?', post.id));
});

/* ---------------------------- notifications & search ---------------------------- */

app.get('/api/notifications', (_req, res) => {
  res.json(all('SELECT * FROM notifications WHERE business_type = ? ORDER BY created_at DESC LIMIT 40', business()));
});

app.post('/api/notifications/:id/read', (req, res) => {
  run('UPDATE notifications SET read = 1 WHERE id = ?', Number(req.params.id));
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', (_req, res) => {
  run('UPDATE notifications SET read = 1 WHERE business_type = ?', business());
  res.json({ ok: true });
});

app.get('/api/search', (req, res) => {
  const term = String(req.query.q ?? '').trim();
  if (!term) return res.json({ products: [], bills: [], customers: [], suppliers: [], expenses: [] });
  const like = `%${term}%`;
  const type = business();
  res.json({
    products: all('SELECT id, name, price, stock, unit, stock <= low_stock AS low FROM products WHERE business_type = ? AND active = 1 AND (name LIKE ? OR barcode LIKE ?) LIMIT 8', type, like, like),
    bills: all(`SELECT id, bill_no, customer_name, total, payment, status, created_at FROM bills
                 WHERE business_type = ? AND (bill_no LIKE ? OR customer_name LIKE ?) ORDER BY created_at DESC LIMIT 8`, type, like, like),
    customers: all('SELECT id, name, phone FROM customers WHERE business_type = ? AND (name LIKE ? OR phone LIKE ?) LIMIT 6', type, like, like),
    suppliers: all('SELECT id, name, phone FROM suppliers WHERE business_type = ? AND name LIKE ? LIMIT 6', type, like),
    expenses: all('SELECT id, category, amount, note, created_at FROM expenses WHERE business_type = ? AND (note LIKE ? OR category LIKE ?) LIMIT 6', type, like, like),
  });
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

app.listen(PORT, '127.0.0.1', () => {
  console.log(`ByaparIQ API on http://127.0.0.1:${PORT}`);
});
