import { categoriesDB, productsDB, salesDB, purchasesDB, dashboardDB, transactionsDB } from './localDB';
import type { Category, Product } from '@/types';

// Simulate API delay
const delay = (ms: number = 100) => new Promise(resolve => setTimeout(resolve, ms));

// Categories API
export const categoriesAPI = {
  getAll: async () => {
    await delay();
    return { success: true, data: categoriesDB.getAll() };
  },
  getById: async (id: number) => {
    await delay();
    const data = categoriesDB.getById(id);
    if (!data) throw new Error('Category not found');
    return { success: true, data };
  },
  create: async (data: { name: string; description?: string }) => {
    await delay();
    try {
      const category = categoriesDB.create(data);
      return { success: true, data: category };
    } catch (error) {
      throw new Error('Category name already exists');
    }
  },
  update: async (id: number, data: Partial<Category>) => {
    await delay();
    const category = categoriesDB.update(id, data);
    if (!category) throw new Error('Category not found');
    return { success: true, data: category };
  },
  delete: async (id: number) => {
    await delay();
    const success = categoriesDB.delete(id);
    if (!success) throw new Error('Category not found or has products');
    return { success: true, message: 'Category deleted successfully' };
  },
};

// Products API
export const productsAPI = {
  getAll: async (params?: { search?: string; category?: string; low_stock?: boolean; active?: boolean }) => {
    await delay();
    const data = productsDB.getAll(params);
    return { success: true, data };
  },
  getById: async (id: number) => {
    await delay();
    const product = productsDB.getById(id);
    if (!product) throw new Error('Product not found');
    const transactions = transactionsDB.getByProductId(id);
    return { success: true, data: { ...product, transactions } };
  },
  create: async (data: Partial<Product>) => {
    await delay();
    try {
      const product = productsDB.create(data);
      return { success: true, data: product };
    } catch (error) {
      throw new Error('SKU or barcode already exists');
    }
  },
  update: async (id: number, data: Partial<Product>) => {
    await delay();
    const product = productsDB.update(id, data);
    if (!product) throw new Error('Product not found');
    return { success: true, data: product };
  },
  delete: async (id: number) => {
    await delay();
    const success = productsDB.delete(id);
    if (!success) throw new Error('Product not found');
    return { success: true, message: 'Product deleted successfully' };
  },
  adjustInventory: async (id: number, data: { quantity: number; type: 'in' | 'out' | 'set'; notes?: string }) => {
    await delay();
    const result = productsDB.adjustStock(id, data.quantity, data.type, data.notes);
    if (!result) throw new Error('Product not found');
    return { success: true, data: { previous_quantity: result.previous, new_quantity: result.new } };
  },
};

// Sales API
export const salesAPI = {
  getAll: async (params?: { start_date?: string; end_date?: string; customer?: string }) => {
    await delay();
    let sales = salesDB.getAll();
    
    if (params?.customer) {
      sales = sales.filter(s => s.customer_name?.toLowerCase().includes(params.customer!.toLowerCase()));
    }
    if (params?.start_date) {
      sales = sales.filter(s => s.created_at >= params.start_date!);
    }
    if (params?.end_date) {
      sales = sales.filter(s => s.created_at <= params.end_date!);
    }
    
    return { success: true, data: sales };
  },
  getById: async (id: number) => {
    await delay();
    const sale = salesDB.getById(id);
    if (!sale) throw new Error('Sale not found');
    return { success: true, data: sale };
  },
  create: async (data: {
    customer_name?: string;
    customer_phone?: string;
    items: { product_id: number; quantity: number; unit_price: number }[];
    payment_method?: string;
    discount_amount?: number;
    tax_amount?: number;
    notes?: string;
  }) => {
    await delay();
    try {
      const sale = salesDB.create(data);
      return { success: true, data: sale };
    } catch (error) {
      throw new Error((error as Error).message);
    }
  },
  delete: async (id: number) => {
    await delay();
    const success = salesDB.delete(id);
    if (!success) throw new Error('Sale not found');
    return { success: true, message: 'Sale deleted successfully' };
  },
};

// Purchases API
export const purchasesAPI = {
  getAll: async (params?: { start_date?: string; end_date?: string; supplier?: string }) => {
    await delay();
    let purchases = purchasesDB.getAll();
    
    if (params?.supplier) {
      purchases = purchases.filter(p => p.supplier_name?.toLowerCase().includes(params.supplier!.toLowerCase()));
    }
    if (params?.start_date) {
      purchases = purchases.filter(p => p.created_at >= params.start_date!);
    }
    if (params?.end_date) {
      purchases = purchases.filter(p => p.created_at <= params.end_date!);
    }
    
    return { success: true, data: purchases };
  },
  getById: async (id: number) => {
    await delay();
    const purchase = purchasesDB.getById(id);
    if (!purchase) throw new Error('Purchase not found');
    return { success: true, data: purchase };
  },
  create: async (data: {
    supplier_name?: string;
    supplier_phone?: string;
    items: { product_id: number; quantity: number; unit_price: number }[];
    payment_status?: string;
    discount_amount?: number;
    tax_amount?: number;
    notes?: string;
  }) => {
    await delay();
    try {
      const purchase = purchasesDB.create(data);
      return { success: true, data: purchase };
    } catch (error) {
      throw new Error((error as Error).message);
    }
  },
  updateStatus: async (id: number, status: { payment_status?: string; delivery_status?: string }) => {
    await delay();
    const purchase = purchasesDB.updateStatus(id, status);
    if (!purchase) throw new Error('Purchase not found');
    return { success: true, data: purchase };
  },
  delete: async (id: number) => {
    await delay();
    const success = purchasesDB.delete(id);
    if (!success) throw new Error('Purchase not found');
    return { success: true, message: 'Purchase deleted successfully' };
  },
};

// Dashboard API
export const dashboardAPI = {
  getStats: async () => {
    await delay();
    return { success: true, data: dashboardDB.getStats() };
  },
  getSalesChart: async (period?: string) => {
    await delay();
    return { success: true, data: dashboardDB.getSalesChart(period) };
  },
  getTopProducts: async (limit?: number) => {
    await delay();
    return { success: true, data: dashboardDB.getTopProducts(limit) };
  },
  getCategoryDistribution: async () => {
    await delay();
    return { success: true, data: dashboardDB.getCategoryDistribution() };
  },
  getLowStock: async () => {
    await delay();
    return { success: true, data: dashboardDB.getLowStock() };
  },
  getInventoryMovement: async (days?: number) => {
    await delay();
    const transactions = transactionsDB.getAll().filter(t => {
      const txDate = new Date(t.created_at);
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - (days || 7));
      return txDate >= cutoff;
    });
    
    const grouped: Record<string, { type: string; reference_type: string; transaction_count: number; total_quantity: number }> = {};
    
    transactions.forEach(t => {
      const key = `${t.type}-${t.reference_type}`;
      if (!grouped[key]) {
        grouped[key] = { type: t.type, reference_type: t.reference_type || 'adjustment', transaction_count: 0, total_quantity: 0 };
      }
      grouped[key].transaction_count++;
      grouped[key].total_quantity += t.quantity;
    });
    
    return { success: true, data: Object.values(grouped) };
  },
};
