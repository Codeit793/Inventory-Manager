import express from 'express';
import db from '../database.js';

const router = express.Router();

// Get all products with optional filtering
router.get('/', (req, res) => {
  try {
    const { search, category, low_stock, active } = req.query;
    let query = `
      SELECT p.*, c.name as category_name 
      FROM products p 
      LEFT JOIN categories c ON p.category_id = c.id 
      WHERE 1=1
    `;
    const params = [];
    
    if (search) {
      query += ` AND (p.name LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    
    if (category) {
      query += ` AND p.category_id = ?`;
      params.push(category);
    }
    
    if (low_stock === 'true') {
      query += ` AND p.quantity <= p.min_stock_level`;
    }
    
    if (active === 'true') {
      query += ` AND p.is_active = 1`;
    }
    
    query += ` ORDER BY p.name`;
    
    const products = db.prepare(query).all(...params);
    res.json({ success: true, data: products });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get product by ID
router.get('/:id', (req, res) => {
  try {
    const product = db.prepare(`
      SELECT p.*, c.name as category_name 
      FROM products p 
      LEFT JOIN categories c ON p.category_id = c.id 
      WHERE p.id = ?
    `).get(req.params.id);
    
    if (!product) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }
    
    // Get recent transactions
    const transactions = db.prepare(`
      SELECT * FROM inventory_transactions 
      WHERE product_id = ? 
      ORDER BY created_at DESC 
      LIMIT 10
    `).all(req.params.id);
    
    res.json({ success: true, data: { ...product, transactions } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create product
router.post('/', (req, res) => {
  try {
    const {
      name, sku, barcode, category_id, description, unit,
      purchase_price, selling_price, quantity, min_stock_level,
      max_stock_level, expiry_date, supplier
    } = req.body;
    
    if (!name) {
      return res.status(400).json({ success: false, error: 'Product name is required' });
    }
    
    const result = db.prepare(`
      INSERT INTO products (
        name, sku, barcode, category_id, description, unit,
        purchase_price, selling_price, quantity, min_stock_level,
        max_stock_level, expiry_date, supplier
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      name, sku, barcode, category_id, description, unit || 'pcs',
      purchase_price || 0, selling_price || 0, quantity || 0,
      min_stock_level || 10, max_stock_level || 100, expiry_date, supplier
    );
    
    // Record initial inventory transaction if quantity > 0
    if (quantity > 0) {
      db.prepare(`
        INSERT INTO inventory_transactions 
        (product_id, type, quantity, previous_quantity, new_quantity, reference_type, notes)
        VALUES (?, 'in', ?, 0, ?, 'adjustment', 'Initial stock')
      `).run(result.lastInsertRowid, quantity, quantity);
    }
    
    const product = db.prepare(`
      SELECT p.*, c.name as category_name 
      FROM products p 
      LEFT JOIN categories c ON p.category_id = c.id 
      WHERE p.id = ?
    `).get(result.lastInsertRowid);
    
    res.status(201).json({ success: true, data: product });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      return res.status(400).json({ success: false, error: 'SKU or barcode already exists' });
    }
    res.status(500).json({ success: false, error: error.message });
  }
});

// Update product
router.put('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }
    
    // Handle quantity change with transaction
    if (updates.quantity !== undefined && updates.quantity !== existing.quantity) {
      const diff = updates.quantity - existing.quantity;
      const type = diff > 0 ? 'in' : 'out';
      
      db.prepare(`
        INSERT INTO inventory_transactions 
        (product_id, type, quantity, previous_quantity, new_quantity, reference_type, notes)
        VALUES (?, ?, ?, ?, ?, 'adjustment', ?)
      `).run(id, type, Math.abs(diff), existing.quantity, updates.quantity, updates.adjustment_notes || 'Manual adjustment');
    }
    
    db.prepare(`
      UPDATE products SET
        name = COALESCE(?, name),
        sku = COALESCE(?, sku),
        barcode = COALESCE(?, barcode),
        category_id = COALESCE(?, category_id),
        description = COALESCE(?, description),
        unit = COALESCE(?, unit),
        purchase_price = COALESCE(?, purchase_price),
        selling_price = COALESCE(?, selling_price),
        quantity = COALESCE(?, quantity),
        min_stock_level = COALESCE(?, min_stock_level),
        max_stock_level = COALESCE(?, max_stock_level),
        expiry_date = COALESCE(?, expiry_date),
        supplier = COALESCE(?, supplier),
        is_active = COALESCE(?, is_active),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      updates.name, updates.sku, updates.barcode, updates.category_id,
      updates.description, updates.unit, updates.purchase_price,
      updates.selling_price, updates.quantity, updates.min_stock_level,
      updates.max_stock_level, updates.expiry_date, updates.supplier,
      updates.is_active, id
    );
    
    const product = db.prepare(`
      SELECT p.*, c.name as category_name 
      FROM products p 
      LEFT JOIN categories c ON p.category_id = c.id 
      WHERE p.id = ?
    `).get(id);
    
    res.json({ success: true, data: product });
  } catch (error) {
    if (error.message.includes('UNIQUE constraint failed')) {
      return res.status(400).json({ success: false, error: 'SKU or barcode already exists' });
    }
    res.status(500).json({ success: false, error: error.message });
  }
});

// Delete product
router.delete('/:id', (req, res) => {
  try {
    const { id } = req.params;
    
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }
    
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    res.json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Adjust inventory
router.post('/:id/adjust', (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, type, notes } = req.body;
    
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!product) {
      return res.status(404).json({ success: false, error: 'Product not found' });
    }
    
    const previousQuantity = product.quantity;
    let newQuantity;
    
    if (type === 'set') {
      newQuantity = quantity;
    } else if (type === 'in') {
      newQuantity = previousQuantity + quantity;
    } else if (type === 'out') {
      newQuantity = previousQuantity - quantity;
    } else {
      return res.status(400).json({ success: false, error: 'Invalid adjustment type' });
    }
    
    if (newQuantity < 0) {
      return res.status(400).json({ success: false, error: 'Quantity cannot be negative' });
    }
    
    // Update product quantity
    db.prepare('UPDATE products SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(newQuantity, id);
    
    // Record transaction
    const transactionType = newQuantity > previousQuantity ? 'in' : 'out';
    const transactionQty = Math.abs(newQuantity - previousQuantity);
    
    db.prepare(`
      INSERT INTO inventory_transactions 
      (product_id, type, quantity, previous_quantity, new_quantity, reference_type, notes)
      VALUES (?, ?, ?, ?, ?, 'adjustment', ?)
    `).run(id, transactionType, transactionQty, previousQuantity, newQuantity, notes || 'Inventory adjustment');
    
    res.json({ 
      success: true, 
      data: { 
        previous_quantity: previousQuantity, 
        new_quantity: newQuantity 
      } 
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
