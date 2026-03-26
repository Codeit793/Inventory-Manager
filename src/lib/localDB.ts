import type { Category, Product, Sale, Purchase, InventoryTransaction } from '@/types';

const DB_KEYS = {
  categories: 'grocery_categories',
  products: 'grocery_products',
  sales: 'grocery_sales',
  purchases: 'grocery_purchases',
  transactions: 'grocery_transactions',
  initialized: 'grocery_db_initialized',
};

// Default categories
const defaultCategories: Omit<Category, 'id' | 'created_at' | 'updated_at'>[] = [
  { name: 'Fruits & Vegetables', description: 'Fresh fruits and vegetables' },
  { name: 'Dairy & Eggs', description: 'Milk, cheese, yogurt, and eggs' },
  { name: 'Meat & Seafood', description: 'Fresh and frozen meat and seafood' },
  { name: 'Bakery', description: 'Bread, pastries, and baked goods' },
  { name: 'Beverages', description: 'Soft drinks, juices, and water' },
  { name: 'Snacks', description: 'Chips, cookies, and snacks' },
  { name: 'Frozen Foods', description: 'Frozen meals and ingredients' },
  { name: 'Canned Goods', description: 'Canned vegetables, fruits, and soups' },
  { name: 'Grains & Pasta', description: 'Rice, pasta, and cereals' },
  { name: 'Condiments & Sauces', description: 'Sauces, spices, and condiments' },
];

// Default products
const defaultProducts: Omit<Product, 'id' | 'created_at' | 'updated_at' | 'category_name'>[] = [
  { name: 'Apple - Red Delicious', sku: 'APL-001', barcode: '1234567890123', category_id: 1, unit: 'kg', purchase_price: 2.50, selling_price: 4.99, quantity: 50, min_stock_level: 20, max_stock_level: 100, is_active: true },
  { name: 'Banana', sku: 'BAN-001', barcode: '1234567890124', category_id: 1, unit: 'kg', purchase_price: 1.20, selling_price: 2.49, quantity: 80, min_stock_level: 30, max_stock_level: 150, is_active: true },
  { name: 'Whole Milk 1L', sku: 'MLK-001', barcode: '1234567890125', category_id: 2, unit: 'bottle', purchase_price: 1.80, selling_price: 3.29, quantity: 40, min_stock_level: 15, max_stock_level: 80, is_active: true },
  { name: 'Cheddar Cheese 500g', sku: 'CHS-001', barcode: '1234567890126', category_id: 2, unit: 'pack', purchase_price: 4.00, selling_price: 7.99, quantity: 25, min_stock_level: 10, max_stock_level: 50, is_active: true },
  { name: 'Chicken Breast 1kg', sku: 'CHI-001', barcode: '1234567890127', category_id: 3, unit: 'pack', purchase_price: 6.00, selling_price: 11.99, quantity: 30, min_stock_level: 15, max_stock_level: 60, is_active: true },
  { name: 'White Bread', sku: 'BRD-001', barcode: '1234567890128', category_id: 4, unit: 'loaf', purchase_price: 1.50, selling_price: 2.99, quantity: 35, min_stock_level: 10, max_stock_level: 50, is_active: true },
  { name: 'Coca-Cola 2L', sku: 'BEV-001', barcode: '1234567890129', category_id: 5, unit: 'bottle', purchase_price: 1.80, selling_price: 3.49, quantity: 60, min_stock_level: 20, max_stock_level: 100, is_active: true },
  { name: 'Potato Chips', sku: 'SNK-001', barcode: '1234567890130', category_id: 6, unit: 'pack', purchase_price: 1.20, selling_price: 2.49, quantity: 100, min_stock_level: 30, max_stock_level: 200, is_active: true },
  { name: 'Frozen Pizza', sku: 'FZN-001', barcode: '1234567890131', category_id: 7, unit: 'pack', purchase_price: 3.50, selling_price: 6.99, quantity: 45, min_stock_level: 15, max_stock_level: 80, is_active: true },
  { name: 'Tomato Sauce', sku: 'CAN-001', barcode: '1234567890132', category_id: 8, unit: 'can', purchase_price: 0.80, selling_price: 1.69, quantity: 70, min_stock_level: 25, max_stock_level: 100, is_active: true },
];

// Generate ID
function generateId(): number {
  return Date.now() + Math.floor(Math.random() * 1000);
}

// Get current timestamp
function now(): string {
  return new Date().toISOString();
}

// Initialize database with default data
export function initializeDB(): void {
  if (localStorage.getItem(DB_KEYS.initialized)) return;

  // Create categories
  const categories: Category[] = defaultCategories.map((cat, index) => ({
    ...cat,
    id: index + 1,
    created_at: now(),
    updated_at: now(),
  }));
  localStorage.setItem(DB_KEYS.categories, JSON.stringify(categories));

  // Create products
  const products: Product[] = defaultProducts.map((prod, index) => ({
    ...prod,
    id: index + 1,
    category_name: categories.find(c => c.id === prod.category_id)?.name,
    created_at: now(),
    updated_at: now(),
  }));
  localStorage.setItem(DB_KEYS.products, JSON.stringify(products));

  // Initialize empty arrays
  localStorage.setItem(DB_KEYS.sales, JSON.stringify([]));
  localStorage.setItem(DB_KEYS.purchases, JSON.stringify([]));
  localStorage.setItem(DB_KEYS.transactions, JSON.stringify([]));

  localStorage.setItem(DB_KEYS.initialized, 'true');
}

// Reset database
export function resetDB(): void {
  localStorage.removeItem(DB_KEYS.categories);
  localStorage.removeItem(DB_KEYS.products);
  localStorage.removeItem(DB_KEYS.sales);
  localStorage.removeItem(DB_KEYS.purchases);
  localStorage.removeItem(DB_KEYS.transactions);
  localStorage.removeItem(DB_KEYS.initialized);
  initializeDB();
}

// Generic get all
function getAll<T>(key: string): T[] {
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : [];
}

// Generic save
function save<T>(key: string, data: T[]): void {
  localStorage.setItem(key, JSON.stringify(data));
}

// Categories
export const categoriesDB = {
  getAll: (): Category[] => getAll<Category>(DB_KEYS.categories),
  
  getById: (id: number): Category | undefined => {
    const categories = getAll<Category>(DB_KEYS.categories);
    return categories.find(c => c.id === id);
  },
  
  create: (data: { name: string; description?: string }): Category => {
    const categories = getAll<Category>(DB_KEYS.categories);
    const newCategory: Category = {
      ...data,
      id: generateId(),
      created_at: now(),
      updated_at: now(),
    };
    categories.push(newCategory);
    save(DB_KEYS.categories, categories);
    return newCategory;
  },
  
  update: (id: number, data: Partial<Category>): Category | null => {
    const categories = getAll<Category>(DB_KEYS.categories);
    const index = categories.findIndex(c => c.id === id);
    if (index === -1) return null;
    categories[index] = { ...categories[index], ...data, updated_at: now() };
    save(DB_KEYS.categories, categories);
    return categories[index];
  },
  
  delete: (id: number): boolean => {
    const categories = getAll<Category>(DB_KEYS.categories);
    const filtered = categories.filter(c => c.id !== id);
    if (filtered.length === categories.length) return false;
    save(DB_KEYS.categories, filtered);
    return true;
  },
};

// Products
export const productsDB = {
  getAll: (filters?: { search?: string; category?: string; low_stock?: boolean }): Product[] => {
    let products = getAll<Product>(DB_KEYS.products);
    const categories = getAll<Category>(DB_KEYS.categories);
    
    // Add category_name to products
    products = products.map(p => ({
      ...p,
      category_name: categories.find(c => c.id === p.category_id)?.name,
    }));
    
      products = products.filter(p => p.is_active); // Filter for active products
    
      if (filters?.search) {
      const search = filters.search.toLowerCase();
      products = products.filter(p => 
        p.name.toLowerCase().includes(search) ||
        p.sku?.toLowerCase().includes(search) ||
        p.barcode?.toLowerCase().includes(search)
      );
    }
    
    if (filters?.category) {
      products = products.filter(p => p.category_id === parseInt(filters.category!));
    }
    
    if (filters?.low_stock) {
      products = products.filter(p => p.quantity <= p.min_stock_level);
    }
    
    return products;
  },
  
  getById: (id: number): Product | undefined => {
    const products = getAll<Product>(DB_KEYS.products);
    const categories = getAll<Category>(DB_KEYS.categories);
    const product = products.find(p => p.id === id);
    if (product) {
      product.category_name = categories.find(c => c.id === product.category_id)?.name;
    }
    return product;
  },
  
  create: (data: Partial<Product>): Product => {
    const products = getAll<Product>(DB_KEYS.products);
    const categories = getAll<Category>(DB_KEYS.categories);
    const newProduct: Product = {
      id: generateId(),
      name: data.name || '',
      sku: data.sku,
      barcode: data.barcode,
      category_id: data.category_id,
      category_name: categories.find(c => c.id === data.category_id)?.name,
      description: data.description,
      unit: data.unit || 'pcs',
      purchase_price: data.purchase_price || 0,
      selling_price: data.selling_price || 0,
      quantity: data.quantity || 0,
      min_stock_level: data.min_stock_level || 10,
      max_stock_level: data.max_stock_level || 100,
      expiry_date: data.expiry_date,
      supplier: data.supplier,
      is_active: data.is_active ?? true,
      created_at: now(),
      updated_at: now(),
    };
    products.push(newProduct);
    save(DB_KEYS.products, products);
    
    // Record initial transaction if quantity > 0
    if (newProduct.quantity > 0) {
      transactionsDB.create({
        product_id: newProduct.id,
        type: 'in',
        quantity: newProduct.quantity,
        previous_quantity: 0,
        new_quantity: newProduct.quantity,
        reference_type: 'adjustment',
        notes: 'Initial stock',
      });
    }
    
    return newProduct;
  },
  
  update: (id: number, data: Partial<Product>): Product | null => {
    const products = getAll<Product>(DB_KEYS.products);
    const index = products.findIndex(p => p.id === id);
    if (index === -1) return null;
    
    const oldQuantity = products[index].quantity;
    
    products[index] = { 
      ...products[index], 
      ...data, 
      updated_at: now() 
    };
    save(DB_KEYS.products, products);
    
    // Record transaction if quantity changed
    if (data.quantity !== undefined && data.quantity !== oldQuantity) {
      const diff = data.quantity - oldQuantity;
      transactionsDB.create({
        product_id: id,
        type: diff > 0 ? 'in' : 'out',
        quantity: Math.abs(diff),
        previous_quantity: oldQuantity,
        new_quantity: data.quantity,
        reference_type: 'adjustment',
        notes: data.description || 'Manual adjustment',
      });
    }
    
    return products[index];
  },
  
  delete: (id: number): boolean => {
    const products = getAll<Product>(DB_KEYS.products);
    const filtered = products.filter(p => p.id !== id);
    if (filtered.length === products.length) return false;
    save(DB_KEYS.products, filtered);
    return true;
  },
  
  adjustStock: (id: number, quantity: number, type: 'in' | 'out' | 'set', notes?: string): { previous: number; new: number } | null => {
    const product = productsDB.getById(id);
    if (!product) return null;
    
    const previous = product.quantity;
    let newQuantity: number;
    
    if (type === 'set') {
      newQuantity = quantity;
    } else if (type === 'in') {
      newQuantity = previous + quantity;
    } else {
      newQuantity = previous - quantity;
    }
    
    if (newQuantity < 0) newQuantity = 0;
    
    const products = getAll<Product>(DB_KEYS.products);
    const index = products.findIndex(p => p.id === id);
    products[index].quantity = newQuantity;
    products[index].updated_at = now();
    save(DB_KEYS.products, products);
    
    transactionsDB.create({
      product_id: id,
      type: newQuantity > previous ? 'in' : newQuantity < previous ? 'out' : 'adjustment',
      quantity: Math.abs(newQuantity - previous),
      previous_quantity: previous,
      new_quantity: newQuantity,
      reference_type: 'adjustment',
      notes: notes || 'Inventory adjustment',
    });
    
    return { previous, new: newQuantity };
  },
};

// Transactions
export const transactionsDB = {
  getAll: (): InventoryTransaction[] => {
    const transactions = getAll<InventoryTransaction>(DB_KEYS.transactions);
    const products = getAll<Product>(DB_KEYS.products);
    return transactions.map(t => ({
      ...t,
      product_name: products.find(p => p.id === t.product_id)?.name,
      sku: products.find(p => p.id === t.product_id)?.sku,
    })).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },
  
  getByProductId: (productId: number): InventoryTransaction[] => {
    return transactionsDB.getAll().filter(t => t.product_id === productId);
  },
  
  create: (data: Partial<InventoryTransaction>): InventoryTransaction => {
    const transactions = getAll<InventoryTransaction>(DB_KEYS.transactions);
    const newTransaction: InventoryTransaction = {
      id: generateId(),
      product_id: data.product_id || 0,
      type: data.type || 'adjustment',
      quantity: data.quantity || 0,
      previous_quantity: data.previous_quantity || 0,
      new_quantity: data.new_quantity || 0,
      reference_type: data.reference_type,
      reference_id: data.reference_id,
      notes: data.notes,
      created_by: data.created_by,
      created_at: now(),
    };
    transactions.push(newTransaction);
    save(DB_KEYS.transactions, transactions);
    return newTransaction;
  },
};

// Sales
export const salesDB = {
  getAll: (): Sale[] => {
    const sales = getAll<Sale>(DB_KEYS.sales);
    return sales.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },
  
  getById: (id: number): Sale | undefined => {
    const sales = getAll<Sale>(DB_KEYS.sales);
    return sales.find(s => s.id === id);
  },
  
  create: (data: {
    customer_name?: string;
    customer_phone?: string;
    items: { product_id: number; quantity: number; unit_price: number }[];
    payment_method?: string;
    discount_amount?: number;
    tax_amount?: number;
    notes?: string;
  }): Sale => {
    const sales = getAll<Sale>(DB_KEYS.sales);
    const products = getAll<Product>(DB_KEYS.products);
    
    // Calculate totals
    let totalAmount = 0;
    const saleItems = data.items.map(item => {
      const product = products.find(p => p.id === item.product_id);
      const total = item.quantity * item.unit_price;
      totalAmount += total;
      return {
        id: generateId(),
        product_id: item.product_id,
        product_name: product?.name,
        sku: product?.sku,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total_price: total,
      };
    });
    
    const discount = data.discount_amount || 0;
    const tax = data.tax_amount || 0;
    const netAmount = totalAmount - discount + tax;
    
    // Generate invoice number
    const date = new Date();
    const invoicePrefix = 'INV-' + date.getFullYear() + String(date.getMonth() + 1).padStart(2, '0');
    const lastInvoice = sales.find(s => s.invoice_number?.startsWith(invoicePrefix));
    const invoiceNumber = lastInvoice 
      ? invoicePrefix + '-' + String(parseInt(lastInvoice.invoice_number!.split('-')[2]) + 1).padStart(4, '0')
      : invoicePrefix + '-0001';
    
    const newSale: Sale = {
      id: generateId(),
      invoice_number: invoiceNumber,
      customer_name: data.customer_name,
      customer_phone: data.customer_phone,
      total_amount: totalAmount,
      discount_amount: discount,
      tax_amount: tax,
      net_amount: netAmount,
      payment_method: data.payment_method || 'cash',
      payment_status: 'paid',
      notes: data.notes,
      created_at: now(),
      items: saleItems,
    };
    
    sales.push(newSale);
    save(DB_KEYS.sales, sales);
    
    // Update product quantities and record transactions
    data.items.forEach(item => {
      const product = products.find(p => p.id === item.product_id);
      if (product) {
        const newQuantity = product.quantity - item.quantity;
        const productIndex = products.findIndex(p => p.id === item.product_id);
        products[productIndex].quantity = newQuantity;
        products[productIndex].updated_at = now();
        
        transactionsDB.create({
          product_id: item.product_id,
          type: 'out',
          quantity: item.quantity,
          previous_quantity: product.quantity,
          new_quantity: newQuantity,
          reference_type: 'sale',
          reference_id: newSale.id,
          notes: `Sale ${invoiceNumber}`,
        });
      }
    });
    save(DB_KEYS.products, products);
    
    return newSale;
  },
  
  delete: (id: number): boolean => {
    const sales = getAll<Sale>(DB_KEYS.sales);
    const sale = sales.find(s => s.id === id);
    if (!sale) return false;
    
    // Reverse inventory changes
    const products = getAll<Product>(DB_KEYS.products);
    sale.items?.forEach(item => {
      const product = products.find(p => p.id === item.product_id);
      if (product) {
        const newQuantity = product.quantity + item.quantity;
        const productIndex = products.findIndex(p => p.id === item.product_id);
        products[productIndex].quantity = newQuantity;
        products[productIndex].updated_at = now();
        
        transactionsDB.create({
          product_id: item.product_id,
          type: 'in',
          quantity: item.quantity,
          previous_quantity: product.quantity,
          new_quantity: newQuantity,
          reference_type: 'adjustment',
          notes: `Sale reversal: ${sale.invoice_number}`,
        });
      }
    });
    save(DB_KEYS.products, products);
    
    const filtered = sales.filter(s => s.id !== id);
    save(DB_KEYS.sales, filtered);
    return true;
  },
};

// Purchases
export const purchasesDB = {
  getAll: (): Purchase[] => {
    const purchases = getAll<Purchase>(DB_KEYS.purchases);
    return purchases.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },
  
  getById: (id: number): Purchase | undefined => {
    const purchases = getAll<Purchase>(DB_KEYS.purchases);
    return purchases.find(p => p.id === id);
  },
  
  create: (data: {
    supplier_name?: string;
    supplier_phone?: string;
    items: { product_id: number; quantity: number; unit_price: number }[];
    payment_status?: string;
    discount_amount?: number;
    tax_amount?: number;
    notes?: string;
  }): Purchase => {
    const purchases = getAll<Purchase>(DB_KEYS.purchases);
    const products = getAll<Product>(DB_KEYS.products);
    
    // Calculate totals
    let totalAmount = 0;
    const purchaseItems = data.items.map(item => {
      const product = products.find(p => p.id === item.product_id);
      const total = item.quantity * item.unit_price;
      totalAmount += total;
      return {
        id: generateId(),
        product_id: item.product_id,
        product_name: product?.name,
        sku: product?.sku,
        quantity: item.quantity,
        unit_price: item.unit_price,
        total_price: total,
      };
    });
    
    const discount = data.discount_amount || 0;
    const tax = data.tax_amount || 0;
    const netAmount = totalAmount - discount + tax;
    
    // Generate PO number
    const date = new Date();
    const poPrefix = 'PO-' + date.getFullYear() + String(date.getMonth() + 1).padStart(2, '0');
    const lastPO = purchases.find(p => p.purchase_order_number?.startsWith(poPrefix));
    const poNumber = lastPO 
      ? poPrefix + '-' + String(parseInt(lastPO.purchase_order_number!.split('-')[2]) + 1).padStart(4, '0')
      : poPrefix + '-0001';
    
    const newPurchase: Purchase = {
      id: generateId(),
      purchase_order_number: poNumber,
      supplier_name: data.supplier_name,
      supplier_phone: data.supplier_phone,
      total_amount: totalAmount,
      discount_amount: discount,
      tax_amount: tax,
      net_amount: netAmount,
      payment_status: data.payment_status || 'pending',
      delivery_status: 'pending',
      notes: data.notes,
      created_at: now(),
      items: purchaseItems,
    };
    
    purchases.push(newPurchase);
    save(DB_KEYS.purchases, purchases);
    
    // Update product quantities and record transactions
    data.items.forEach(item => {
      const product = products.find(p => p.id === item.product_id);
      if (product) {
        const newQuantity = product.quantity + item.quantity;
        const productIndex = products.findIndex(p => p.id === item.product_id);
        products[productIndex].quantity = newQuantity;
        products[productIndex].updated_at = now();
        
        transactionsDB.create({
          product_id: item.product_id,
          type: 'in',
          quantity: item.quantity,
          previous_quantity: product.quantity,
          new_quantity: newQuantity,
          reference_type: 'purchase',
          reference_id: newPurchase.id,
          notes: `Purchase ${poNumber}`,
        });
      }
    });
    save(DB_KEYS.products, products);
    
    return newPurchase;
  },
  
  updateStatus: (id: number, status: { payment_status?: string; delivery_status?: string }): Purchase | null => {
    const purchases = getAll<Purchase>(DB_KEYS.purchases);
    const index = purchases.findIndex(p => p.id === id);
    if (index === -1) return null;
    
    purchases[index] = {
      ...purchases[index],
      ...status,
    };
    save(DB_KEYS.purchases, purchases);
    return purchases[index];
  },
  
  delete: (id: number): boolean => {
    const purchases = getAll<Purchase>(DB_KEYS.purchases);
    const purchase = purchases.find(p => p.id === id);
    if (!purchase) return false;
    
    // Reverse inventory changes
    const products = getAll<Product>(DB_KEYS.products);
    purchase.items?.forEach(item => {
      const product = products.find(p => p.id === item.product_id);
      if (product && product.quantity >= item.quantity) {
        const newQuantity = product.quantity - item.quantity;
        const productIndex = products.findIndex(p => p.id === item.product_id);
        products[productIndex].quantity = newQuantity;
        products[productIndex].updated_at = now();
        
        transactionsDB.create({
          product_id: item.product_id,
          type: 'out',
          quantity: item.quantity,
          previous_quantity: product.quantity,
          new_quantity: newQuantity,
          reference_type: 'adjustment',
          notes: `Purchase reversal: ${purchase.purchase_order_number}`,
        });
      }
    });
    save(DB_KEYS.products, products);
    
    const filtered = purchases.filter(p => p.id !== id);
    save(DB_KEYS.purchases, filtered);
    return true;
  },
};

// Dashboard stats
export const dashboardDB = {
  getStats: () => {
    const products = getAll<Product>(DB_KEYS.products);
    const sales = getAll<Sale>(DB_KEYS.sales);
    const categories = getAll<Category>(DB_KEYS.categories);
    const transactions = getAll<InventoryTransaction>(DB_KEYS.transactions);
    
    const now_date = new Date();
    const today = now_date.toDateString();
    const weekAgo = new Date(now_date.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now_date.getTime() - 30 * 24 * 60 * 60 * 1000);
    
    const todaySales = sales.filter(s => new Date(s.created_at).toDateString() === today);
    const weekSales = sales.filter(s => new Date(s.created_at) >= weekAgo);
    const monthSales = sales.filter(s => new Date(s.created_at) >= monthAgo);
    
    return {
      total_products: products.filter(p => p.is_active).length,
      low_stock_products: products.filter(p => p.is_active && p.quantity <= p.min_stock_level).length,
      inventory_value: products.reduce((sum, p) => sum + (p.quantity * p.purchase_price), 0),
      total_categories: categories.length,
      today_sales: {
        count: todaySales.length,
        total: todaySales.reduce((sum, s) => sum + s.net_amount, 0),
      },
      week_sales: {
        count: weekSales.length,
        total: weekSales.reduce((sum, s) => sum + s.net_amount, 0),
      },
      month_sales: {
        count: monthSales.length,
        total: monthSales.reduce((sum, s) => sum + s.net_amount, 0),
      },
      recent_transactions: transactions.slice(0, 10),
    };
  },
  
  getSalesChart: (period: string = '7days') => {
    const sales = getAll<Sale>(DB_KEYS.sales);
    const days = period === '7days' ? 7 : period === '30days' ? 30 : 90;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    
    const grouped: Record<string, { orders: number; revenue: number }> = {};
    
    for (let i = 0; i < days; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];
      grouped[dateStr] = { orders: 0, revenue: 0 };
    }
    
    sales.filter(s => new Date(s.created_at) >= startDate).forEach(s => {
      const dateStr = s.created_at.split('T')[0];
      if (grouped[dateStr]) {
        grouped[dateStr].orders++;
        grouped[dateStr].revenue += s.net_amount;
      }
    });
    
    return Object.entries(grouped)
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date));
  },
  
  getTopProducts: (limit: number = 10) => {
    const sales = getAll<Sale>(DB_KEYS.sales);
    const productMap: Record<number, { name: string; sku: string; total_sold: number; total_revenue: number }> = {};
    
    sales.forEach(sale => {
      sale.items?.forEach(item => {
        if (!productMap[item.product_id]) {
          productMap[item.product_id] = {
            name: item.product_name || '',
            sku: item.sku || '',
            total_sold: 0,
            total_revenue: 0,
          };
        }
        productMap[item.product_id].total_sold += item.quantity;
        productMap[item.product_id].total_revenue += item.total_price;
      });
    });
    
    return Object.entries(productMap)
      .map(([id, data]) => ({ id: parseInt(id), ...data }))
      .sort((a, b) => b.total_sold - a.total_sold)
      .slice(0, limit);
  },
  
  getCategoryDistribution: () => {
    const products = getAll<Product>(DB_KEYS.products);
    const categories = getAll<Category>(DB_KEYS.categories);
    
    return categories.map(cat => {
      const catProducts = products.filter(p => p.category_id === cat.id);
      return {
        category: cat.name,
        product_count: catProducts.length,
        total_quantity: catProducts.reduce((sum, p) => sum + p.quantity, 0),
        inventory_value: catProducts.reduce((sum, p) => sum + (p.quantity * p.purchase_price), 0),
      };
    });
  },
  
  getLowStock: () => {
    const products = getAll<Product>(DB_KEYS.products);
    const categories = getAll<Category>(DB_KEYS.categories);
    
    return products
      .filter(p => p.is_active && p.quantity <= p.min_stock_level)
      .map(p => ({
        id: p.id,
        name: p.name,
        sku: p.sku || '',
        quantity: p.quantity,
        min_stock_level: p.min_stock_level,
        category_name: categories.find(c => c.id === p.category_id)?.name || 'Uncategorized',
        alert_level: p.quantity === 0 ? 'out_of_stock' as const : p.quantity <= p.min_stock_level / 2 ? 'critical' as const : 'low' as const,
      }))
      .sort((a, b) => a.quantity - b.quantity);
  },
};

// Initialize on load
initializeDB();
