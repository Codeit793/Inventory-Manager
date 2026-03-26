export interface Category {
  id: number;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: number;
  name: string;
  sku?: string;
  barcode?: string;
  category_id?: number;
  category_name?: string;
  description?: string;
  unit: string;
  purchase_price: number;
  selling_price: number;
  quantity: number;
  min_stock_level: number;
  max_stock_level: number;
  expiry_date?: string;
  supplier?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InventoryTransaction {
  id: number;
  product_id: number;
  product_name?: string;
  sku?: string;
  type: 'in' | 'out' | 'adjustment';
  quantity: number;
  previous_quantity: number;
  new_quantity: number;
  reference_type?: string;
  reference_id?: number;
  notes?: string;
  created_by?: string;
  created_at: string;
}

export interface SaleItem {
  id?: number;
  sale_id?: number;
  product_id: number;
  product_name?: string;
  sku?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface Sale {
  id: number;
  invoice_number: string;
  customer_name?: string;
  customer_phone?: string;
  total_amount: number;
  discount_amount: number;
  tax_amount: number;
  net_amount: number;
  payment_method: string;
  payment_status: string;
  notes?: string;
  created_at: string;
  items?: SaleItem[];
}

export interface PurchaseItem {
  id?: number;
  purchase_id?: number;
  product_id: number;
  product_name?: string;
  sku?: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface Purchase {
  id: number;
  purchase_order_number: string;
  supplier_name?: string;
  supplier_phone?: string;
  total_amount: number;
  discount_amount: number;
  tax_amount: number;
  net_amount: number;
  payment_status: string;
  delivery_status: string;
  notes?: string;
  created_at: string;
  items?: PurchaseItem[];
}

export interface DashboardStats {
  total_products: number;
  low_stock_products: number;
  inventory_value: number;
  total_categories: number;
  today_sales: { count: number; total: number };
  week_sales: { count: number; total: number };
  month_sales: { count: number; total: number };
  recent_transactions: InventoryTransaction[];
}

export interface SalesChartData {
  date: string;
  orders: number;
  revenue: number;
}

export interface TopProduct {
  id: number;
  name: string;
  sku: string;
  total_sold: number;
  total_revenue: number;
}

export interface CategoryDistribution {
  category: string;
  product_count: number;
  total_quantity: number;
  inventory_value: number;
}

export interface LowStockAlert {
  id: number;
  name: string;
  sku: string;
  quantity: number;
  min_stock_level: number;
  category_name: string;
  alert_level: 'low' | 'critical' | 'out_of_stock';
}

export interface InventoryMovement {
  type: string;
  reference_type: string;
  transaction_count: number;
  total_quantity: number;
}
