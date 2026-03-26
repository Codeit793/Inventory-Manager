import express from 'express';
import db from '../database.js';

const router = express.Router();

// Get all purchases with optional filtering
router.get('/', (req, res) => {
  try {
    const { start_date, end_date, supplier } = req.query;
    let query = `SELECT * FROM purchases WHERE 1=1`;
    const params = [];
    
    if (start_date) {
      query += ` AND DATE(created_at) >= ?`;
      params.push(start_date);
    }
    
    if (end_date) {
      query += ` AND DATE(created_at) <= ?`;
      params.push(end_date);
    }
    
    if (supplier) {
      query += ` AND supplier_name LIKE ?`;
      params.push(`%${supplier}%`);
    }
    
    query += ` ORDER BY created_at DESC`;
    
    const purchases = db.prepare(query).all(...params);
    res.json({ success: true, data: purchases });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get purchase by ID with items
router.get('/:id', (req, res) => {
  try {
    const purchase = db.prepare('SELECT * FROM purchases WHERE id = ?').get(req.params.id);
    
    if (!purchase) {
      return res.status(404).json({ success: false, error: 'Purchase not found' });
    }
    
    const items = db.prepare(`
      SELECT pi.*, p.name as product_name, p.sku
      FROM purchase_items pi
      JOIN products p ON pi.product_id = p.id
      WHERE pi.purchase_id = ?
    `).all(req.params.id);
    
    res.json({ success: true, data: { ...purchase, items } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create purchase
router.post('/', (req, res) => {
  const transaction = db.transaction(() => {
    const {
      supplier_name, supplier_phone, items, payment_status,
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
    
    // Generate PO number
    const date = new Date();
    const poPrefix = 'PO-' + date.getFullYear() + String(date.getMonth() + 1).padStart(2, '0');
    const lastPO = db.prepare(`
      SELECT purchase_order_number FROM purchases 
      WHERE purchase_order_number LIKE ? 
      ORDER BY purchase_order_number DESC LIMIT 1
    `).get(poPrefix + '%');
    
    const poNumber = lastPO 
      ? poPrefix + '-' + String(parseInt(lastPO.purchase_order_number.split('-')[2]) + 1).padStart(4, '0')
      : poPrefix + '-0001';
    
    // Create purchase
    const purchaseResult = db.prepare(`
      INSERT INTO purchases (
        purchase_order_number, supplier_name, supplier_phone, total_amount,
        discount_amount, tax_amount, net_amount, payment_status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(poNumber, supplier_name, supplier_phone, totalAmount, discount, tax, netAmount, payment_status || 'pending', notes);
    
    const purchaseId = purchaseResult.lastInsertRowid;
    
    // Create purchase items and update inventory
    const insertItem = db.prepare(`
      INSERT INTO purchase_items (purchase_id, product_id, quantity, unit_price, total_price)
      VALUES (?, ?, ?, ?, ?)
    `);
    
    for (const item of items) {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id);
      
      if (!product) {
        throw new Error(`Product with ID ${item.product_id} not found`);
      }
      
      const itemTotal = item.quantity * item.unit_price;
      insertItem.run(purchaseId, item.product_id, item.quantity, item.unit_price, itemTotal);
      
      // Update product quantity
      const newQuantity = product.quantity + item.quantity;
      db.prepare('UPDATE products SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(newQuantity, item.product_id);
      
      // Record inventory transaction
      db.prepare(`
        INSERT INTO inventory_transactions 
        (product_id, type, quantity, previous_quantity, new_quantity, reference_type, reference_id, notes)
        VALUES (?, 'in', ?, ?, ?, 'purchase', ?, ?)
      `).run(item.product_id, item.quantity, product.quantity, newQuantity, purchaseId, `Purchase ${poNumber}`);
    }
    
    return { purchaseId, poNumber };
  });
  
  try {
    const result = transaction();
    const purchase = db.prepare('SELECT * FROM purchases WHERE id = ?').get(result.purchaseId);
    res.status(201).json({ success: true, data: purchase });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

// Update purchase status
router.patch('/:id/status', (req, res) => {
  try {
    const { id } = req.params;
    const { payment_status, delivery_status } = req.body;
    
    const purchase = db.prepare('SELECT * FROM purchases WHERE id = ?').get(id);
    if (!purchase) {
      return res.status(404).json({ success: false, error: 'Purchase not found' });
    }
    
    db.prepare(`
      UPDATE purchases SET
        payment_status = COALESCE(?, payment_status),
        delivery_status = COALESCE(?, delivery_status)
      WHERE id = ?
    `).run(payment_status, delivery_status, id);
    
    const updated = db.prepare('SELECT * FROM purchases WHERE id = ?').get(id);
    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Delete purchase (with inventory reversal)
router.delete('/:id', (req, res) => {
  const transaction = db.transaction(() => {
    const { id } = req.params;
    
    const purchase = db.prepare('SELECT * FROM purchases WHERE id = ?').get(id);
    if (!purchase) {
      throw new Error('Purchase not found');
    }
    
    const items = db.prepare('SELECT * FROM purchase_items WHERE purchase_id = ?').all(id);
    
    // Reverse inventory changes
    for (const item of items) {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id);
      
      if (product.quantity < item.quantity) {
        throw new Error(`Cannot delete purchase. Insufficient stock for ${product.name}`);
      }
      
      const newQuantity = product.quantity - item.quantity;
      
      db.prepare('UPDATE products SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(newQuantity, item.product_id);
      
      // Record inventory transaction
      db.prepare(`
        INSERT INTO inventory_transactions 
        (product_id, type, quantity, previous_quantity, new_quantity, reference_type, notes)
        VALUES (?, 'out', ?, ?, ?, 'adjustment', ?)
      `).run(item.product_id, item.quantity, product.quantity, newQuantity, `Purchase reversal: ${purchase.purchase_order_number}`);
    }
    
    // Delete purchase (cascade will delete items)
    db.prepare('DELETE FROM purchases WHERE id = ?').run(id);
    
    return { poNumber: purchase.purchase_order_number };
  });
  
  try {
    const result = transaction();
    res.json({ success: true, message: `Purchase ${result.poNumber} deleted successfully` });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
