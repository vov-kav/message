const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, '../../data/shop.db');

if (!fs.existsSync(path.dirname(DB_PATH))) {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
}

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    description TEXT,
    price       REAL    NOT NULL,
    category_id INTEGER NOT NULL,
    photo_url   TEXT,
    is_active   INTEGER DEFAULT 1,
    FOREIGN KEY (category_id) REFERENCES categories(id)
  );

  CREATE TABLE IF NOT EXISTS cart_items (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity   INTEGER DEFAULT 1,
    UNIQUE(user_id, product_id)
  );

  CREATE TABLE IF NOT EXISTS orders (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id          INTEGER NOT NULL,
    total            REAL    NOT NULL,
    delivery_type    TEXT    NOT NULL,
    delivery_address TEXT,
    status           TEXT    DEFAULT 'pending',
    created_at       DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id       INTEGER NOT NULL,
    product_id     INTEGER NOT NULL,
    quantity       INTEGER NOT NULL,
    price_at_order REAL    NOT NULL,
    FOREIGN KEY (order_id)   REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  );
`);

function seedDatabase() {
  const { count } = db.prepare('SELECT COUNT(*) as count FROM categories').get();
  if (count > 0) return;

  const insertCat = db.prepare('INSERT INTO categories (name) VALUES (?)');
  const cat1 = insertCat.run('Électronique');
  const cat2 = insertCat.run('Vêtements');
  const cat3 = insertCat.run('Livres');

  const insertProd = db.prepare(`
    INSERT INTO products (name, description, price, category_id, photo_url)
    VALUES (?, ?, ?, ?, ?)
  `);

  insertProd.run(
    'Casque sans fil',
    'Casque premium avec réduction de bruit active, autonomie 30h',
    89.99, cat1.lastInsertRowid,
    'https://picsum.photos/seed/headphones/400/300'
  );
  insertProd.run(
    'Montre connectée',
    'Suivi santé, GPS intégré, étanche 50m',
    149.99, cat1.lastInsertRowid,
    'https://picsum.photos/seed/smartwatch/400/300'
  );
  insertProd.run(
    'T-Shirt classique',
    '100 % coton bio, disponible en 5 couleurs',
    19.99, cat2.lastInsertRowid,
    'https://picsum.photos/seed/tshirt/400/300'
  );
  insertProd.run(
    'Veste en jean',
    'Coupe droite intemporelle, toutes saisons',
    49.99, cat2.lastInsertRowid,
    'https://picsum.photos/seed/denim/400/300'
  );
  insertProd.run(
    'JavaScript : les bonnes pratiques',
    'Guide essentiel pour maîtriser JavaScript',
    24.99, cat3.lastInsertRowid,
    'https://picsum.photos/seed/jsbook/400/300'
  );
  insertProd.run(
    'Clean Code',
    'L\'artisanat du logiciel agile par Robert C. Martin',
    29.99, cat3.lastInsertRowid,
    'https://picsum.photos/seed/cleancode/400/300'
  );

  console.log('✅ Base de données initialisée avec les données de démo');
}

seedDatabase();

// ─── Categories ──────────────────────────────────────────────────────────────

const categoryQueries = {
  getAll: () => db.prepare('SELECT * FROM categories').all(),
  getById: (id) => db.prepare('SELECT * FROM categories WHERE id = ?').get(id),
};

// ─── Products ─────────────────────────────────────────────────────────────────

const productQueries = {
  getByCategory: (categoryId) =>
    db
      .prepare('SELECT * FROM products WHERE category_id = ? AND is_active = 1')
      .all(categoryId),

  getById: (id) =>
    db.prepare('SELECT * FROM products WHERE id = ?').get(id),

  getAll: () =>
    db
      .prepare(
        `SELECT p.*, c.name AS category_name
         FROM products p
         JOIN categories c ON p.category_id = c.id
         ORDER BY c.name, p.name`
      )
      .all(),

  create: (name, description, price, categoryId, photoUrl) =>
    db
      .prepare(
        'INSERT INTO products (name, description, price, category_id, photo_url) VALUES (?, ?, ?, ?, ?)'
      )
      .run(name, description, price, categoryId, photoUrl),

  toggleActive: (id) =>
    db
      .prepare(
        'UPDATE products SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END WHERE id = ?'
      )
      .run(id),
};

// ─── Cart ─────────────────────────────────────────────────────────────────────

const cartQueries = {
  getByUser: (userId) =>
    db
      .prepare(
        `SELECT ci.id, ci.user_id, ci.product_id, ci.quantity,
                p.name, p.price, p.photo_url, p.is_active
         FROM cart_items ci
         JOIN products p ON ci.product_id = p.id
         WHERE ci.user_id = ?`
      )
      .all(userId),

  addItem: (userId, productId, quantity = 1) =>
    db
      .prepare(
        `INSERT INTO cart_items (user_id, product_id, quantity)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id, product_id) DO UPDATE SET quantity = quantity + ?`
      )
      .run(userId, productId, quantity, quantity),

  updateQuantity: (userId, productId, quantity) => {
    if (quantity <= 0) {
      return db
        .prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?')
        .run(userId, productId);
    }
    return db
      .prepare('UPDATE cart_items SET quantity = ? WHERE user_id = ? AND product_id = ?')
      .run(quantity, userId, productId);
  },

  removeItem: (userId, productId) =>
    db
      .prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?')
      .run(userId, productId),

  clearCart: (userId) =>
    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(userId),

  getTotal: (userId) => {
    const row = db
      .prepare(
        `SELECT SUM(ci.quantity * p.price) AS total
         FROM cart_items ci
         JOIN products p ON ci.product_id = p.id
         WHERE ci.user_id = ?`
      )
      .get(userId);
    return row?.total || 0;
  },
};

// ─── Orders ───────────────────────────────────────────────────────────────────

const orderQueries = {
  create: (userId, total, deliveryType, deliveryAddress) =>
    db
      .prepare(
        `INSERT INTO orders (user_id, total, delivery_type, delivery_address, status)
         VALUES (?, ?, ?, ?, 'pending')`
      )
      .run(userId, total, deliveryType, deliveryAddress || null),

  addItem: (orderId, productId, quantity, priceAtOrder) =>
    db
      .prepare(
        'INSERT INTO order_items (order_id, product_id, quantity, price_at_order) VALUES (?, ?, ?, ?)'
      )
      .run(orderId, productId, quantity, priceAtOrder),

  getByUser: (userId) =>
    db
      .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId),

  getById: (id) =>
    db.prepare('SELECT * FROM orders WHERE id = ?').get(id),

  getItems: (orderId) =>
    db
      .prepare(
        `SELECT oi.*, p.name
         FROM order_items oi
         JOIN products p ON oi.product_id = p.id
         WHERE oi.order_id = ?`
      )
      .all(orderId),

  getAll: () =>
    db
      .prepare(
        `SELECT o.*, COUNT(oi.id) AS item_count
         FROM orders o
         LEFT JOIN order_items oi ON o.id = oi.order_id
         GROUP BY o.id
         ORDER BY o.created_at DESC`
      )
      .all(),

  updateStatus: (id, status) =>
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id),
};

module.exports = { db, categoryQueries, productQueries, cartQueries, orderQueries };
