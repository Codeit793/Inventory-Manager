import express from 'express';
import db from '../database.js';

const router = express.Router();

// Get dashboard statistics
router.get('/stats', (req, res) => {
  try {
    // Total products
    const totalProducts = db.prepare('SELECT COUNT(*) as count FROM products WHERE is_active = 1').get();
    
    // Low stock products
    const lowStockProducts = db.prepare(`
      SELECT COUNT(*) as count FROM products 
      WHERE is_active = 1 AND quantity <= min_stock_level
    `).get();
    
    // Total inventory value
    const inventoryValue = db.prepare(`
      SELECT SUM(quantity * purchase_price) as value FROM products WHERE is_active = 1
    `).get();
    
    // Today's sales
    const todaySales = db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(net_amount), 0) as total 
      FROM sales 
      WHERE DATE(created_at) = DATE('now')
    `).get();
    
    // This week's sales
    const weekSales = db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(net_amount), 0) as total 
      FROM sales 
      WHERE created_at >= DATE('now', '-7 days')
    `).get();
    
    // This month's sales
    const monthSales = db.prepare(`
      SELECT COUNT(*) as count, COALESCE(SUM(net_amount), 0) as total 
      FROM sales 
      WHERE created_at >= DATE('now', '-30 days')
    `).get();
    
    // Total categories
    const totalCategories = db.prepare('SELECT COUNT(*) as count FROM categories').get();
    
    // Recent transactions
    const recentTransactions = db.prepare(`
      SELECT it.*, p.name as product_name, p.sku
      FROM inventory_transactions it
      JOIN products p ON it.product_id = p.id
      ORDER BY it.created_at DESC
      LIMIT 10
    `).all();
    
    res.json({
      success: true,
      data: {
        total_products: totalProducts.count,
        low_stock_products: lowStockProducts.count,
        inventory_value: inventoryValue.value || 0,
        total_categories: totalCategories.count,
        today_sales: { count: todaySales.count, total: todaySales.total },
        week_sales: { count: weekSales.count, total: weekSales.total },
        month_sales: { count: monthSales.count, total: monthSales.total },
        recent_transactions: recentTransactions
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get sales chart data
router.get('/sales-chart', (req, res) => {
  try {
    const { period = '7days' } = req.query;
    let dateFilter;
    
    switch (period) {
      case '30days':
        dateFilter = "DATE('now', '-30 days')";
        break;
      case '90days':
        dateFilter = "DATE('now', '-90 days')";
        break;
      case '12months':
        dateFilter = "DATE('now', '-12 months')";
        break;
      default:
        dateFilter = "DATE('now', '-7 days')";
    }
    
    const salesData = db.prepare(`
      SELECT 
        DATE(created_at) as date,
        COUNT(*) as orders,
        SUM(net_amount) as revenue
      FROM sales
      WHERE DATE(created_at) >= ${dateFilter}
      GROUP BY DATE(created_at)
      ORDER BY date
    `).all();
    
    res.json({ success: true, data: salesData });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get top selling products
router.get('/top-products', (req, res) => {
  try {
    const { limit = 10 } = req.query;
    
    const topProducts = db.prepare(`
      SELECT 
        p.id,
        p.name,
        p.sku,
        SUM(si.quantity) as total_sold,
        SUM(si.total_price) as total_revenue
      FROM sale_items si
      JOIN products p ON si.product_id = p.id
      GROUP BY p.id, p.name, p.sku
      ORDER BY total_sold DESC
      LIMIT ?
    `).all(limit);
    
    res.json({ success: true, data: topProducts });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get category distribution
router.get('/category-distribution', (req, res) => {
  try {
    const distribution = db.prepare(`
      SELECT 
        c.name as category,
        COUNT(p.id) as product_count,
        SUM(p.quantity) as total_quantity,
        SUM(p.quantity * p.purchase_price) as inventory_value
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id AND p.is_active = 1
      GROUP BY c.id, c.name
      ORDER BY product_count DESC
    `).all();
    
    res.json({ success: true, data: distribution });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get low stock alerts
router.get('/low-stock', (req, res) => {
  try {
    const lowStock = db.prepare(`
      SELECT 
        p.*,
        c.name as category_name,
        CASE 
          WHEN p.quantity = 0 THEN 'out_of_stock'
          WHEN p.quantity <= p.min_stock_level / 2 THEN 'critical'
          ELSE 'low'
        END as alert_level
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1 AND p.quantity <= p.min_stock_level
      ORDER BY p.quantity ASC
    `).all();
    
    res.json({ success: true, data: lowStock });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get inventory movement summary
router.get('/inventory-movement', (req, res) => {
  try {
    const { days = 7 } = req.query;
    
    const movement = db.prepare(`
      SELECT 
        type,
        reference_type,
        COUNT(*) as transaction_count,
        SUM(quantity) as total_quantity
      FROM inventory_transactions
      WHERE created_at >= DATE('now', '-${days} days')
      GROUP BY type, reference_type
      ORDER BY type, reference_type
    `).all();
    
    res.json({ success: true, data: movement });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
