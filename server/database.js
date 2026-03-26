import Database from 'better-sqlite3';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Ensure data directory exists
const dataDir = join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = join(dataDir, 'grocery_inventory.db');
const db = new Database(dbPath);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');

// Initialize database schema
function initDatabase() {
  // Categories table
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Products table
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      sku TEXT UNIQUE,
      barcode TEXT UNIQUE,
      category_id INTEGER,
      description TEXT,
      unit TEXT DEFAULT 'pcs',
      purchase_price REAL DEFAULT 0,
      selling_price REAL DEFAULT 0,
      quantity INTEGER DEFAULT 0,
      min_stock_level INTEGER DEFAULT 10,
      max_stock_level INTEGER DEFAULT 100,
      expiry_date DATE,
      supplier TEXT,
      is_active BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
    )
  `);

  // Inventory transactions table
  db.exec(`
    CREATE TABLE IF NOT EXISTS inventory_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('in', 'out', 'adjustment')),
      quantity INTEGER NOT NULL,
      previous_quantity INTEGER NOT NULL,
      new_quantity INTEGER NOT NULL,
      reference_type TEXT CHECK(reference_type IN ('sale', 'purchase', 'return', 'adjustment', 'waste')),
      reference_id INTEGER,
      notes TEXT,
      created_by TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    )
  `);

  // Sales table
  db.exec(`
    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT UNIQUE,
      customer_name TEXT,
      customer_phone TEXT,
      total_amount REAL DEFAULT 0,
      discount_amount REAL DEFAULT 0,
      tax_amount REAL DEFAULT 0,
      net_amount REAL DEFAULT 0,
      payment_method TEXT DEFAULT 'cash',
      payment_status TEXT DEFAULT 'paid',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Sale items table
  db.exec(`
    CREATE TABLE IF NOT EXISTS sale_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sale_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      total_price REAL NOT NULL,
      FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    )
  `);

  // Purchases table
  db.exec(`
    CREATE TABLE IF NOT EXISTS purchases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      purchase_order_number TEXT UNIQUE,
      supplier_name TEXT,
      supplier_phone TEXT,
      total_amount REAL DEFAULT 0,
      discount_amount REAL DEFAULT 0,
      tax_amount REAL DEFAULT 0,
      net_amount REAL DEFAULT 0,
      payment_status TEXT DEFAULT 'pending',
      delivery_status TEXT DEFAULT 'pending',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Purchase items table
  db.exec(`
    CREATE TABLE IF NOT EXISTS purchase_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      purchase_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      total_price REAL NOT NULL,
      FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    )
  `);

  // Suppliers table
  db.exec(`
    CREATE TABLE IF NOT EXISTS suppliers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      contact_person TEXT,
      phone TEXT,
      email TEXT,
      address TEXT,
      is_active BOOLEAN DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Insert default categories if none exist
  const categoryCount = db.prepare('SELECT COUNT(*) as count FROM categories').get();
  if (categoryCount.count === 0) {
    const defaultCategories = [
      { name: 'Fruits & Vegetables', description: 'Fresh fruits and vegetables' },
      { name: 'Dairy & Eggs', description: 'Milk, cheese, yogurt, and eggs' },
      { name: 'Meat & Seafood', description: 'Fresh and frozen meat and seafood' },
      { name: 'Bakery', description: 'Bread, pastries, and baked goods' },
      { name: 'Beverages', description: 'Soft drinks, juices, and water' },
      { name: 'Snacks', description: 'Chips, cookies, and snacks' },
      { name: 'Frozen Foods', description: 'Frozen meals and ingredients' },
      { name: 'Canned Goods', description: 'Canned vegetables, fruits, and soups' },
      { name: 'Grains & Pasta', description: 'Rice, pasta, and cereals' },
      { name: 'Condiments & Sauces', description: 'Sauces, spices, and condiments' }
    ];
    
    const insertCategory = db.prepare('INSERT INTO categories (name, description) VALUES (?, ?)');
    defaultCategories.forEach(cat => insertCategory.run(cat.name, cat.description));
  }

  // Insert sample products if none exist
  const productCount = db.prepare('SELECT COUNT(*) as count FROM products').get();
  if (productCount.count === 0) {
    const sampleProducts = [
      { name: 'Apple - Red Delicious', sku: 'APL-001', barcode: '1234567890123', category_id: 1, unit: 'kg', purchase_price: 2.50, selling_price: 4.99, quantity: 50, min_stock_level: 20 },
      { name: 'Banana', sku: 'BAN-001', barcode: '1234567890124', category_id: 1, unit: 'kg', purchase_price: 1.20, selling_price: 2.49, quantity: 80, min_stock_level: 30 },
      { name: 'Whole Milk 1L', sku: 'MLK-001', barcode: '1234567890125', category_id: 2, unit: 'bottle', purchase_price: 1.80, selling_price: 3.29, quantity: 40, min_stock_level: 15 },
      { name: 'Cheddar Cheese 500g', sku: 'CHS-001', barcode: '1234567890126', category_id: 2, unit: 'pack', purchase_price: 4.00, selling_price: 7.99, quantity: 25, min_stock_level: 10 },
      { name: 'Chicken Breast 1kg', sku: 'CHI-001', barcode: '1234567890127', category_id: 3, unit: 'pack', purchase_price: 6.00, selling_price: 11.99, quantity: 30, min_stock_level: 15 },
      { name: 'White Bread', sku: 'BRD-001', barcode: '1234567890128', category_id: 4, unit: 'loaf', purchase_price: 1.50, selling_price: 2.99, quantity: 35, min_stock_level: 10 },
      { name: 'Coca-Cola 2L', sku: 'BEV-001', barcode: '1234567890129', category_id: 5, unit: 'bottle', purchase_price: 1.80, selling_price: 3.49, quantity: 60, min_stock_level: 20 },
      { name: 'Potato Chips', sku: 'SNK-001', barcode: '1234567890130', category_id: 6, unit: 'pack', purchase_price: 1.20, selling_price: 2.49, quantity: 100, min_stock_level: 30 },
      { name: 'Frozen Pizza', sku: 'FZN-001', barcode: '1234567890131', category_id: 7, unit: 'pack', purchase_price: 3.50, selling_price: 6.99, quantity: 45, min_stock_level: 15 },
      { name: 'Tomato Sauce', sku: 'CAN-001', barcode: '1234567890132', category_id: 8, unit: 'can', purchase_price: 0.80, selling_price: 1.69, quantity: 70, min_stock_level: 25 }
    ];
    
    const insertProduct = db.prepare(`
      INSERT INTO products (name, sku, barcode, category_id, unit, purchase_price, selling_price, quantity, min_stock_level)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    sampleProducts.forEach(p => insertProduct.run(p.name, p.sku, p.barcode, p.category_id, p.unit, p.purchase_price, p.selling_price, p.quantity, p.min_stock_level));
  }

console.log('Database initialized successfully at:', dbPath);
}

// Initialize the database
initDatabase();

export default db;
