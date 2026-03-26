import express from 'express';
import db from '../database.js';

const router = express.Router();

// Get all sales with optional filtering
router.get('/', (req, res) => {
  try {
    const { start_date, end_date, customer } = req.query;
    let query = `SELECT * FROM sales WHERE 1=1`;
    const params = [];
    
    if (start_date) {
      query += ` AND DATE(created_at) >= ?`;
      params.push(start_date);
    }
    
    if (end_date) {
      query += ` AND DATE(created_at) <= ?`;
      params.push(end_date);
    }
    
    if (customer) {
      query += ` AND customer_name LIKE ?`;
      params.push(`%${customer}%`);
    }
    
    query += ` ORDER BY created_at DESC`;
    
    const sales = db.prepare(query).all(...params);
    res.json({ success: true, data: sales });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get sale by ID with items
router.get('/:id', (req, res) => {
  try {
    const sale = db.prepare('SELECT * FROM sales WHERE id = ?').get(req.params.id);
    
    if (!sale) {
      return res.status(404).json({ success: false, error: 'Sale not found' });
    }
    
    const items = db.prepare(`
      SELECT si.*, p.name as product_name, p.sku
      FROM sale_items si
      JOIN products p ON si.product_id = p.id
      WHERE si.sale_id = ?
    `).all(req.params.id);
    
    res.json({ success: true, data: { ...sale, items } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create sale
router.post('/', (req, res) => {
  const transaction = db.transaction(() => {
    const {
      customer_name, customer_phone, items, payment_method,
      discount_amount, tax_amount, notes
    } = req.body;
    
    if (!items || !Array.isArray(items) || items.length === 0) {
      throw new Error('At least one item is required');
    }
    
    // Calculate totals
    let totalAmount = 0;
    for (const item of items) {
      totalAmount += item.quantity * item.unit_price;
    }
    
    const discount = discount_amount || 0;
    const tax = tax_amount || 0;
    const netAmount = totalAmount - discount + tax;
    
    // Generate invoice number
    const date = new Date();
    const invoicePrefix = 'INV-' + date.getFullYear() + String(date.getMonth() + 1).padStart(2, '0');
    const lastInvoice = db.prepare(`
      SELECT invoice_number FROM sales 
      WHERE invoice_number LIKE ? 
      ORDER BY invoice_number DESC LIMIT 1
    `).get(invoicePrefix + '%');
    
    const invoiceNumber = lastInvoice 
      ? invoicePrefix + '-' + String(parseInt(lastInvoice.invoice_number.split('-')[2]) + 1).padStart(4, '0')
      : invoicePrefix + '-0001';
    
    // Create sale
    const saleResult = db.prepare(`
      INSERT INTO sales (
        invoice_number, customer_name, customer_phone, total_amount,
        discount_amount, tax_amount, net_amount, payment_method, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(invoiceNumber, customer_name, customer_phone, totalAmount, discount, tax, netAmount, payment_method || 'cash', notes);
    
    const saleId = saleResult.lastInsertRowid;
    
    // Create sale items and update inventory
    const insertItem = db.prepare(`
      INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, total_price)
      VALUES (?, ?, ?, ?, ?)
    `);
    
    for (const item of items) {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id);
      
      if (!product) {
        throw new Error(`Product with ID ${item.product_id} not found`);
      }
      
      if (product.quantity < item.quantity) {
        throw new Error(`Insufficient stock for ${product.name}. Available: ${product.quantity}`);
      }
      
      const itemTotal = item.quantity * item.unit_price;
      insertItem.run(saleId, item.product_id, item.quantity, item.unit_price, itemTotal);
      
      // Update product quantity
      const newQuantity = product.quantity - item.quantity;
      db.prepare('UPDATE products SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(newQuantity, item.product_id);
      
      // Record inventory transaction
      db.prepare(`
        INSERT INTO inventory_transactions 
        (product_id, type, quantity, previous_quantity, new_quantity, reference_type, reference_id, notes)
        VALUES (?, 'out', ?, ?, ?, 'sale', ?, ?)
      `).run(item.product_id, item.quantity, product.quantity, newQuantity, saleId, `Sale ${invoiceNumber}`);
    }
    
    return { saleId, invoiceNumber };
  });
  
  try {
    const result = transaction();
    const sale = db.prepare('SELECT * FROM sales WHERE id = ?').get(result.saleId);
    res.status(201).json({ success: true, data: sale });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Delete sale (with inventory reversal)
router.delete('/:id', (req, res) => {
  const transaction = db.transaction(() => {
    const { id } = req.params;
    
    const sale = db.prepare('SELECT * FROM sales WHERE id = ?').get(id);
    if (!sale) {
      throw new Error('Sale not found');
    }
    
    const items = db.prepare('SELECT * FROM sale_items WHERE sale_id = ?').all(id);
    
    // Reverse inventory changes
    for (const item of items) {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id);
      const newQuantity = product.quantity + item.quantity;
      
      db.prepare('UPDATE products SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(newQuantity, item.product_id);
      
      // Record inventory transaction
      db.prepare(`
        INSERT INTO inventory_transactions 
        (product_id, type, quantity, previous_quantity, new_quantity, reference_type, notes)
        VALUES (?, 'in', ?, ?, ?, 'adjustment', ?)
      `).run(item.product_id, item.quantity, product.quantity, newQuantity, `Sale reversal: ${sale.invoice_number}`);
    }
    
    // Delete sale (cascade will delete items)
    db.prepare('DELETE FROM sales WHERE id = ?').run(id);
    
    return { invoiceNumber: sale.invoice_number };
  });
  
  try {
    const result = transaction();
    res.json({ success: true, message: `Sale ${result.invoiceNumber} deleted successfully` });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
