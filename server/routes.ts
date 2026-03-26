import type { Express } from "express";
import { createServer, type Server } from "http";
import {
  categoriesStorage,
  productsStorage,
  salesStorage,
  purchasesStorage,
  transactionsStorage,
  dashboardStorage,
} from "./storage";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // ─── Categories ──────────────────────────────────────────────────────────────

  app.get('/api/categories', async (req, res) => {
    try {
      const data = await categoriesStorage.getAll();
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get('/api/categories/:id', async (req, res) => {
    try {
      const data = await categoriesStorage.getById(parseInt(req.params.id));
      if (!data) return res.status(404).json({ success: false, message: 'Category not found' });
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/categories', async (req, res) => {
    try {
      const { name, description } = req.body;
      if (!name?.trim()) return res.status(400).json({ success: false, message: 'Name is required' });
      const data = await categoriesStorage.create({ name, description });
      res.status(201).json({ success: true, data });
    } catch (err: any) {
      const msg = err.message?.includes('unique') ? 'Category name already exists' : err.message;
      res.status(400).json({ success: false, message: msg });
    }
  });

  app.put('/api/categories/:id', async (req, res) => {
    try {
      const data = await categoriesStorage.update(parseInt(req.params.id), req.body);
      if (!data) return res.status(404).json({ success: false, message: 'Category not found' });
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.delete('/api/categories/:id', async (req, res) => {
    try {
      const ok = await categoriesStorage.delete(parseInt(req.params.id));
      if (!ok) return res.status(404).json({ success: false, message: 'Category not found' });
      res.json({ success: true, message: 'Category deleted' });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // ─── Products ─────────────────────────────────────────────────────────────────

  app.get('/api/products', async (req, res) => {
    try {
      const { search, category, low_stock } = req.query;
      const data = await productsStorage.getAll({
        search: search as string,
        category: category as string,
        low_stock: low_stock === 'true',
      });
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get('/api/products/:id', async (req, res) => {
    try {
      const product = await productsStorage.getById(parseInt(req.params.id));
      if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
      const transactions = await transactionsStorage.getByProductId(product.id);
      res.json({ success: true, data: { ...product, transactions } });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/products', async (req, res) => {
    try {
      if (!req.body.name?.trim()) return res.status(400).json({ success: false, message: 'Name is required' });
      const data = await productsStorage.create(req.body);
      res.status(201).json({ success: true, data });
    } catch (err: any) {
      res.status(400).json({ success: false, message: err.message });
    }
  });

  app.put('/api/products/:id', async (req, res) => {
    try {
      const data = await productsStorage.update(parseInt(req.params.id), req.body);
      if (!data) return res.status(404).json({ success: false, message: 'Product not found' });
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.delete('/api/products/:id', async (req, res) => {
    try {
      const ok = await productsStorage.delete(parseInt(req.params.id));
      if (!ok) return res.status(404).json({ success: false, message: 'Product not found' });
      res.json({ success: true, message: 'Product deleted' });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/products/:id/adjust-inventory', async (req, res) => {
    try {
      const { quantity, type, notes } = req.body;
      const result = await productsStorage.adjustStock(parseInt(req.params.id), quantity, type, notes);
      if (!result) return res.status(404).json({ success: false, message: 'Product not found' });
      res.json({ success: true, data: { previous_quantity: result.previous, new_quantity: result.new } });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // ─── Sales ────────────────────────────────────────────────────────────────────

  app.get('/api/sales', async (req, res) => {
    try {
      const { customer, start_date, end_date } = req.query;
      const data = await salesStorage.getAll({
        customer: customer as string,
        start_date: start_date as string,
        end_date: end_date as string,
      });
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get('/api/sales/:id', async (req, res) => {
    try {
      const data = await salesStorage.getById(parseInt(req.params.id));
      if (!data) return res.status(404).json({ success: false, message: 'Sale not found' });
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/sales', async (req, res) => {
    try {
      if (!req.body.items?.length) return res.status(400).json({ success: false, message: 'Items are required' });
      const data = await salesStorage.create(req.body);
      res.status(201).json({ success: true, data });
    } catch (err: any) {
      res.status(400).json({ success: false, message: err.message });
    }
  });

  app.delete('/api/sales/:id', async (req, res) => {
    try {
      const ok = await salesStorage.delete(parseInt(req.params.id));
      if (!ok) return res.status(404).json({ success: false, message: 'Sale not found' });
      res.json({ success: true, message: 'Sale deleted' });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // ─── Purchases ────────────────────────────────────────────────────────────────

  app.get('/api/purchases', async (req, res) => {
    try {
      const { supplier, start_date, end_date } = req.query;
      const data = await purchasesStorage.getAll({
        supplier: supplier as string,
        start_date: start_date as string,
        end_date: end_date as string,
      });
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get('/api/purchases/:id', async (req, res) => {
    try {
      const data = await purchasesStorage.getById(parseInt(req.params.id));
      if (!data) return res.status(404).json({ success: false, message: 'Purchase not found' });
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post('/api/purchases', async (req, res) => {
    try {
      if (!req.body.items?.length) return res.status(400).json({ success: false, message: 'Items are required' });
      const data = await purchasesStorage.create(req.body);
      res.status(201).json({ success: true, data });
    } catch (err: any) {
      res.status(400).json({ success: false, message: err.message });
    }
  });

  app.put('/api/purchases/:id/status', async (req, res) => {
    try {
      const data = await purchasesStorage.updateStatus(parseInt(req.params.id), req.body);
      if (!data) return res.status(404).json({ success: false, message: 'Purchase not found' });
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.delete('/api/purchases/:id', async (req, res) => {
    try {
      const ok = await purchasesStorage.delete(parseInt(req.params.id));
      if (!ok) return res.status(404).json({ success: false, message: 'Purchase not found' });
      res.json({ success: true, message: 'Purchase deleted' });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // ─── Inventory ────────────────────────────────────────────────────────────────

  app.get('/api/inventory/transactions', async (req, res) => {
    try {
      const data = await transactionsStorage.getAll();
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // ─── Dashboard ────────────────────────────────────────────────────────────────

  app.get('/api/dashboard/stats', async (req, res) => {
    try {
      const data = await dashboardStorage.getStats();
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get('/api/dashboard/sales-chart', async (req, res) => {
    try {
      const data = await dashboardStorage.getSalesChart(req.query.period as string);
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get('/api/dashboard/top-products', async (req, res) => {
    try {
      const data = await dashboardStorage.getTopProducts(parseInt(req.query.limit as string) || 10);
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get('/api/dashboard/category-distribution', async (req, res) => {
    try {
      const data = await dashboardStorage.getCategoryDistribution();
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get('/api/dashboard/low-stock', async (req, res) => {
    try {
      const data = await dashboardStorage.getLowStock();
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get('/api/dashboard/inventory-movement', async (req, res) => {
    try {
      const days = parseInt(req.query.days as string) || 7;
      const { rows } = await (await import('./db')).pool.query(
        `SELECT type, reference_type, COUNT(*)::int AS transaction_count, SUM(quantity)::int AS total_quantity
         FROM inventory_transactions
         WHERE created_at >= NOW() - $1 * INTERVAL '1 day'
         GROUP BY type, reference_type`,
        [days]
      );
      res.json({ success: true, data: rows });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  return httpServer;
}
