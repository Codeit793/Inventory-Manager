import { pool } from './db';

// ─── Categories ───────────────────────────────────────────────────────────────

export const categoriesStorage = {
  getAll: async () => {
    const { rows } = await pool.query(
      `SELECT c.*, COUNT(p.id)::int AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = TRUE
       GROUP BY c.id
       ORDER BY c.name`
    );
    return rows;
  },

  getById: async (id: number) => {
    const { rows } = await pool.query('SELECT * FROM categories WHERE id = $1', [id]);
    return rows[0] || null;
  },

  create: async (data: { name: string; description?: string }) => {
    const { rows } = await pool.query(
      `INSERT INTO categories (name, description) VALUES ($1, $2) RETURNING *`,
      [data.name.trim(), data.description?.trim() || null]
    );
    return rows[0];
  },

  update: async (id: number, data: { name?: string; description?: string }) => {
    const { rows } = await pool.query(
      `UPDATE categories SET
        name = COALESCE($1, name),
        description = COALESCE($2, description),
        updated_at = NOW()
       WHERE id = $3 RETURNING *`,
      [data.name?.trim() || null, data.description?.trim() ?? null, id]
    );
    return rows[0] || null;
  },

  delete: async (id: number) => {
    const { rows } = await pool.query(
      'DELETE FROM categories WHERE id = $1 RETURNING id', [id]
    );
    return rows.length > 0;
  },
};

// ─── Products ─────────────────────────────────────────────────────────────────

export const productsStorage = {
  getAll: async (filters?: { search?: string; category?: string; low_stock?: boolean }) => {
    let query = `
      SELECT p.*, c.name AS category_name
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.is_active = TRUE`;
    const params: any[] = [];
    let i = 1;

    if (filters?.search) {
      query += ` AND (p.name ILIKE $${i} OR p.sku ILIKE $${i} OR p.barcode ILIKE $${i})`;
      params.push(`%${filters.search}%`);
      i++;
    }
    if (filters?.category) {
      query += ` AND p.category_id = $${i}`;
      params.push(parseInt(filters.category));
      i++;
    }
    if (filters?.low_stock) {
      query += ` AND p.quantity <= p.min_stock_level`;
    }

    query += ' ORDER BY p.name';
    const { rows } = await pool.query(query, params);
    return rows;
  },

  getById: async (id: number) => {
    const { rows } = await pool.query(
      `SELECT p.*, c.name AS category_name
       FROM products p LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = $1`, [id]
    );
    return rows[0] || null;
  },

  create: async (data: any) => {
    const { rows } = await pool.query(
      `INSERT INTO products
        (name, sku, barcode, category_id, description, unit,
         purchase_price, selling_price, quantity, min_stock_level,
         max_stock_level, expiry_date, supplier, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING *`,
      [
        data.name, data.sku || null, data.barcode || null,
        data.category_id || null, data.description || null,
        data.unit || 'pcs', data.purchase_price || 0,
        data.selling_price || 0, data.quantity || 0,
        data.min_stock_level || 10, data.max_stock_level || 100,
        data.expiry_date || null, data.supplier || null,
        data.is_active ?? true,
      ]
    );
    const product = rows[0];
    if (product.quantity > 0) {
      await pool.query(
        `INSERT INTO inventory_transactions
          (product_id, product_name, sku, type, quantity, previous_quantity, new_quantity, reference_type, notes)
         VALUES ($1,$2,$3,'in',$4,0,$4,'adjustment','Initial stock')`,
        [product.id, product.name, product.sku, product.quantity]
      );
    }
    return product;
  },

  update: async (id: number, data: any) => {
    const current = await productsStorage.getById(id);
    if (!current) return null;

    const { rows } = await pool.query(
      `UPDATE products SET
        name = COALESCE($1, name),
        sku = $2,
        barcode = $3,
        category_id = $4,
        description = $5,
        unit = COALESCE($6, unit),
        purchase_price = COALESCE($7, purchase_price),
        selling_price = COALESCE($8, selling_price),
        quantity = COALESCE($9, quantity),
        min_stock_level = COALESCE($10, min_stock_level),
        max_stock_level = COALESCE($11, max_stock_level),
        expiry_date = $12,
        supplier = $13,
        is_active = COALESCE($14, is_active),
        updated_at = NOW()
       WHERE id = $15 RETURNING *`,
      [
        data.name || null, data.sku ?? null, data.barcode ?? null,
        data.category_id ?? null, data.description ?? null,
        data.unit || null, data.purchase_price ?? null,
        data.selling_price ?? null, data.quantity ?? null,
        data.min_stock_level ?? null, data.max_stock_level ?? null,
        data.expiry_date ?? null, data.supplier ?? null,
        data.is_active ?? null, id,
      ]
    );

    const updated = rows[0];
    if (data.quantity !== undefined && Number(data.quantity) !== Number(current.quantity)) {
      const diff = Number(data.quantity) - Number(current.quantity);
      await pool.query(
        `INSERT INTO inventory_transactions
          (product_id, product_name, sku, type, quantity, previous_quantity, new_quantity, reference_type, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'adjustment','Manual adjustment')`,
        [
          id, updated.name, updated.sku,
          diff > 0 ? 'in' : 'out', Math.abs(diff),
          current.quantity, data.quantity,
        ]
      );
    }
    return updated;
  },

  delete: async (id: number) => {
    const { rows } = await pool.query(
      `UPDATE products SET is_active = FALSE, updated_at = NOW() WHERE id = $1 RETURNING id`, [id]
    );
    return rows.length > 0;
  },

  adjustStock: async (id: number, quantity: number, type: 'in' | 'out' | 'set', notes?: string) => {
    const product = await productsStorage.getById(id);
    if (!product) return null;

    const prev = Number(product.quantity);
    let newQty: number;
    if (type === 'set') newQty = quantity;
    else if (type === 'in') newQty = prev + quantity;
    else newQty = Math.max(0, prev - quantity);

    await pool.query(
      `UPDATE products SET quantity = $1, updated_at = NOW() WHERE id = $2`,
      [newQty, id]
    );
    await pool.query(
      `INSERT INTO inventory_transactions
        (product_id, product_name, sku, type, quantity, previous_quantity, new_quantity, reference_type, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'adjustment',$8)`,
      [
        id, product.name, product.sku,
        newQty > prev ? 'in' : newQty < prev ? 'out' : 'adjustment',
        Math.abs(newQty - prev), prev, newQty,
        notes || 'Inventory adjustment',
      ]
    );
    return { previous: prev, new: newQty };
  },
};

// ─── Sales ────────────────────────────────────────────────────────────────────

export const salesStorage = {
  getAll: async (filters?: { customer?: string; start_date?: string; end_date?: string }) => {
    let query = `
      SELECT s.*, json_agg(json_build_object(
        'id', si.id, 'product_id', si.product_id,
        'product_name', si.product_name, 'sku', si.sku,
        'quantity', si.quantity, 'unit_price', si.unit_price,
        'total_price', si.total_price
      )) AS items
      FROM sales s
      LEFT JOIN sale_items si ON si.sale_id = s.id
      WHERE TRUE`;
    const params: any[] = [];
    let i = 1;

    if (filters?.customer) {
      query += ` AND s.customer_name ILIKE $${i}`;
      params.push(`%${filters.customer}%`);
      i++;
    }
    if (filters?.start_date) {
      query += ` AND s.created_at >= $${i}`;
      params.push(filters.start_date);
      i++;
    }
    if (filters?.end_date) {
      query += ` AND s.created_at <= $${i}`;
      params.push(filters.end_date);
      i++;
    }

    query += ' GROUP BY s.id ORDER BY s.created_at DESC';
    const { rows } = await pool.query(query, params);
    return rows.map(r => ({
      ...r,
      items: r.items?.filter((x: any) => x.id !== null) || [],
    }));
  },

  getById: async (id: number) => {
    const { rows } = await pool.query(
      `SELECT s.*, json_agg(json_build_object(
          'id', si.id, 'product_id', si.product_id,
          'product_name', si.product_name, 'sku', si.sku,
          'quantity', si.quantity, 'unit_price', si.unit_price,
          'total_price', si.total_price
        )) AS items
       FROM sales s
       LEFT JOIN sale_items si ON si.sale_id = s.id
       WHERE s.id = $1
       GROUP BY s.id`, [id]
    );
    if (!rows[0]) return null;
    return { ...rows[0], items: rows[0].items?.filter((x: any) => x.id !== null) || [] };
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
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const now = new Date();
      const prefix = `INV-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
      const { rows: last } = await client.query(
        `SELECT invoice_number FROM sales WHERE invoice_number LIKE $1 ORDER BY id DESC LIMIT 1`,
        [`${prefix}-%`]
      );
      let seq = 1;
      if (last.length > 0) {
        const parts = last[0].invoice_number.split('-');
        seq = parseInt(parts[parts.length - 1]) + 1;
      }
      const invoiceNumber = `${prefix}-${String(seq).padStart(4, '0')}`;

      let totalAmount = 0;
      const enrichedItems: any[] = [];
      for (const item of data.items) {
        const { rows: prodRows } = await client.query('SELECT * FROM products WHERE id = $1', [item.product_id]);
        const product = prodRows[0];
        if (!product) throw new Error(`Product ${item.product_id} not found`);
        if (product.quantity < item.quantity) throw new Error(`Insufficient stock for ${product.name}`);
        const total = item.quantity * item.unit_price;
        totalAmount += total;
        enrichedItems.push({ ...item, product, total });
      }

      const discount = data.discount_amount || 0;
      const tax = data.tax_amount || 0;
      const netAmount = totalAmount - discount + tax;

      const { rows: saleRows } = await client.query(
        `INSERT INTO sales
          (invoice_number, customer_name, customer_phone, total_amount,
           discount_amount, tax_amount, net_amount, payment_method, payment_status, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'paid',$9) RETURNING *`,
        [
          invoiceNumber, data.customer_name || null, data.customer_phone || null,
          totalAmount, discount, tax, netAmount,
          data.payment_method || 'cash', data.notes || null,
        ]
      );
      const sale = saleRows[0];

      for (const item of enrichedItems) {
        await client.query(
          `INSERT INTO sale_items (sale_id, product_id, product_name, sku, quantity, unit_price, total_price)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [sale.id, item.product_id, item.product.name, item.product.sku, item.quantity, item.unit_price, item.total]
        );
        const newQty = item.product.quantity - item.quantity;
        await client.query(
          `UPDATE products SET quantity = $1, updated_at = NOW() WHERE id = $2`,
          [newQty, item.product_id]
        );
        await client.query(
          `INSERT INTO inventory_transactions
            (product_id, product_name, sku, type, quantity, previous_quantity, new_quantity, reference_type, reference_id, notes)
           VALUES ($1,$2,$3,'out',$4,$5,$6,'sale',$7,$8)`,
          [
            item.product_id, item.product.name, item.product.sku,
            item.quantity, item.product.quantity, newQty, sale.id,
            `Sale ${invoiceNumber}`,
          ]
        );
      }

      await client.query('COMMIT');
      return await salesStorage.getById(sale.id);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  delete: async (id: number) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const sale = await salesStorage.getById(id);
      if (!sale) return false;

      for (const item of sale.items || []) {
        const { rows } = await client.query('SELECT quantity FROM products WHERE id = $1', [item.product_id]);
        if (rows[0]) {
          const newQty = Number(rows[0].quantity) + item.quantity;
          await client.query('UPDATE products SET quantity = $1, updated_at = NOW() WHERE id = $2', [newQty, item.product_id]);
          await client.query(
            `INSERT INTO inventory_transactions
              (product_id, product_name, sku, type, quantity, previous_quantity, new_quantity, reference_type, notes)
             VALUES ($1,$2,$3,'in',$4,$5,$6,'adjustment',$7)`,
            [
              item.product_id, item.product_name, item.sku,
              item.quantity, rows[0].quantity, newQty,
              `Sale reversal: ${sale.invoice_number}`,
            ]
          );
        }
      }
      await client.query('DELETE FROM sales WHERE id = $1', [id]);
      await client.query('COMMIT');
      return true;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },
};

// ─── Purchases ────────────────────────────────────────────────────────────────

export const purchasesStorage = {
  getAll: async (filters?: { supplier?: string; start_date?: string; end_date?: string }) => {
    let query = `
      SELECT p.*, json_agg(json_build_object(
        'id', pi.id, 'product_id', pi.product_id,
        'product_name', pi.product_name, 'sku', pi.sku,
        'quantity', pi.quantity, 'unit_price', pi.unit_price,
        'total_price', pi.total_price
      )) AS items
      FROM purchases p
      LEFT JOIN purchase_items pi ON pi.purchase_id = p.id
      WHERE TRUE`;
    const params: any[] = [];
    let i = 1;

    if (filters?.supplier) {
      query += ` AND p.supplier_name ILIKE $${i}`;
      params.push(`%${filters.supplier}%`);
      i++;
    }
    if (filters?.start_date) {
      query += ` AND p.created_at >= $${i}`;
      params.push(filters.start_date);
      i++;
    }
    if (filters?.end_date) {
      query += ` AND p.created_at <= $${i}`;
      params.push(filters.end_date);
      i++;
    }

    query += ' GROUP BY p.id ORDER BY p.created_at DESC';
    const { rows } = await pool.query(query, params);
    return rows.map(r => ({
      ...r,
      items: r.items?.filter((x: any) => x.id !== null) || [],
    }));
  },

  getById: async (id: number) => {
    const { rows } = await pool.query(
      `SELECT p.*, json_agg(json_build_object(
          'id', pi.id, 'product_id', pi.product_id,
          'product_name', pi.product_name, 'sku', pi.sku,
          'quantity', pi.quantity, 'unit_price', pi.unit_price,
          'total_price', pi.total_price
        )) AS items
       FROM purchases p
       LEFT JOIN purchase_items pi ON pi.purchase_id = p.id
       WHERE p.id = $1
       GROUP BY p.id`, [id]
    );
    if (!rows[0]) return null;
    return { ...rows[0], items: rows[0].items?.filter((x: any) => x.id !== null) || [] };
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
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const now = new Date();
      const prefix = `PO-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
      const { rows: last } = await client.query(
        `SELECT purchase_order_number FROM purchases WHERE purchase_order_number LIKE $1 ORDER BY id DESC LIMIT 1`,
        [`${prefix}-%`]
      );
      let seq = 1;
      if (last.length > 0) {
        const parts = last[0].purchase_order_number.split('-');
        seq = parseInt(parts[parts.length - 1]) + 1;
      }
      const poNumber = `${prefix}-${String(seq).padStart(4, '0')}`;

      let totalAmount = 0;
      const enrichedItems: any[] = [];
      for (const item of data.items) {
        const { rows: prodRows } = await client.query('SELECT * FROM products WHERE id = $1', [item.product_id]);
        const product = prodRows[0];
        if (!product) throw new Error(`Product ${item.product_id} not found`);
        const total = item.quantity * item.unit_price;
        totalAmount += total;
        enrichedItems.push({ ...item, product, total });
      }

      const discount = data.discount_amount || 0;
      const tax = data.tax_amount || 0;
      const netAmount = totalAmount - discount + tax;

      const { rows: purRows } = await client.query(
        `INSERT INTO purchases
          (purchase_order_number, supplier_name, supplier_phone, total_amount,
           discount_amount, tax_amount, net_amount, payment_status, delivery_status, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending',$9) RETURNING *`,
        [
          poNumber, data.supplier_name || null, data.supplier_phone || null,
          totalAmount, discount, tax, netAmount,
          data.payment_status || 'pending', data.notes || null,
        ]
      );
      const purchase = purRows[0];

      for (const item of enrichedItems) {
        await client.query(
          `INSERT INTO purchase_items (purchase_id, product_id, product_name, sku, quantity, unit_price, total_price)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [purchase.id, item.product_id, item.product.name, item.product.sku, item.quantity, item.unit_price, item.total]
        );
        const newQty = Number(item.product.quantity) + item.quantity;
        await client.query(
          `UPDATE products SET quantity = $1, updated_at = NOW() WHERE id = $2`,
          [newQty, item.product_id]
        );
        await client.query(
          `INSERT INTO inventory_transactions
            (product_id, product_name, sku, type, quantity, previous_quantity, new_quantity, reference_type, reference_id, notes)
           VALUES ($1,$2,$3,'in',$4,$5,$6,'purchase',$7,$8)`,
          [
            item.product_id, item.product.name, item.product.sku,
            item.quantity, item.product.quantity, newQty, purchase.id,
            `Purchase ${poNumber}`,
          ]
        );
      }

      await client.query('COMMIT');
      return await purchasesStorage.getById(purchase.id);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },

  updateStatus: async (id: number, status: { payment_status?: string; delivery_status?: string }) => {
    const { rows } = await pool.query(
      `UPDATE purchases SET
        payment_status = COALESCE($1, payment_status),
        delivery_status = COALESCE($2, delivery_status)
       WHERE id = $3 RETURNING *`,
      [status.payment_status || null, status.delivery_status || null, id]
    );
    return rows[0] || null;
  },

  delete: async (id: number) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const purchase = await purchasesStorage.getById(id);
      if (!purchase) return false;

      for (const item of purchase.items || []) {
        const { rows } = await client.query('SELECT quantity FROM products WHERE id = $1', [item.product_id]);
        if (rows[0]) {
          const newQty = Math.max(0, Number(rows[0].quantity) - item.quantity);
          await client.query('UPDATE products SET quantity = $1, updated_at = NOW() WHERE id = $2', [newQty, item.product_id]);
          await client.query(
            `INSERT INTO inventory_transactions
              (product_id, product_name, sku, type, quantity, previous_quantity, new_quantity, reference_type, notes)
             VALUES ($1,$2,$3,'out',$4,$5,$6,'adjustment',$7)`,
            [
              item.product_id, item.product_name, item.sku,
              item.quantity, rows[0].quantity, newQty,
              `Purchase reversal: ${purchase.purchase_order_number}`,
            ]
          );
        }
      }
      await client.query('DELETE FROM purchases WHERE id = $1', [id]);
      await client.query('COMMIT');
      return true;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  },
};

// ─── Inventory Transactions ───────────────────────────────────────────────────

export const transactionsStorage = {
  getAll: async () => {
    const { rows } = await pool.query(
      `SELECT it.*, p.name AS product_name, p.sku
       FROM inventory_transactions it
       LEFT JOIN products p ON p.id = it.product_id
       ORDER BY it.created_at DESC
       LIMIT 500`
    );
    return rows;
  },

  getByProductId: async (productId: number) => {
    const { rows } = await pool.query(
      `SELECT * FROM inventory_transactions WHERE product_id = $1 ORDER BY created_at DESC`, [productId]
    );
    return rows;
  },
};

// ─── Dashboard ────────────────────────────────────────────────────────────────

export const dashboardStorage = {
  getStats: async () => {
    const [products, categories, sales, lowStock, inventory] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS total, SUM(quantity * purchase_price) AS value FROM products WHERE is_active = TRUE`),
      pool.query(`SELECT COUNT(*)::int AS total FROM categories`),
      pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE)::int AS today_count,
          COALESCE(SUM(net_amount) FILTER (WHERE created_at::date = CURRENT_DATE), 0) AS today_total,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days')::int AS week_count,
          COALESCE(SUM(net_amount) FILTER (WHERE created_at >= NOW() - INTERVAL '7 days'), 0) AS week_total,
          COUNT(*) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days')::int AS month_count,
          COALESCE(SUM(net_amount) FILTER (WHERE created_at >= NOW() - INTERVAL '30 days'), 0) AS month_total
        FROM sales`),
      pool.query(`SELECT COUNT(*)::int AS total FROM products WHERE is_active = TRUE AND quantity <= min_stock_level`),
      pool.query(`
        SELECT it.*, p.name AS product_name, p.sku
        FROM inventory_transactions it
        LEFT JOIN products p ON p.id = it.product_id
        ORDER BY it.created_at DESC LIMIT 10`),
    ]);

    const p = products.rows[0];
    const c = categories.rows[0];
    const s = sales.rows[0];

    return {
      total_products: p.total,
      inventory_value: parseFloat(p.value || 0),
      total_categories: c.total,
      low_stock_products: lowStock.rows[0].total,
      today_sales: { count: s.today_count, total: parseFloat(s.today_total) },
      week_sales: { count: s.week_count, total: parseFloat(s.week_total) },
      month_sales: { count: s.month_count, total: parseFloat(s.month_total) },
      recent_transactions: inventory.rows,
    };
  },

  getSalesChart: async (period: string = '7') => {
    const days = parseInt(period) || 7;
    const { rows } = await pool.query(
      `SELECT
         TO_CHAR(gs.day, 'Mon DD') AS date,
         COALESCE(COUNT(s.id)::int, 0) AS orders,
         COALESCE(SUM(s.net_amount), 0) AS revenue
       FROM generate_series(
         (CURRENT_DATE - ($1 - 1) * INTERVAL '1 day'),
         CURRENT_DATE, '1 day'
       ) AS gs(day)
       LEFT JOIN sales s ON s.created_at::date = gs.day
       GROUP BY gs.day
       ORDER BY gs.day`,
      [days]
    );
    return rows;
  },

  getTopProducts: async (limit: number = 10) => {
    const { rows } = await pool.query(
      `SELECT p.id, p.name, p.sku,
         COALESCE(SUM(si.quantity)::int, 0) AS total_sold,
         COALESCE(SUM(si.total_price), 0) AS total_revenue
       FROM products p
       LEFT JOIN sale_items si ON si.product_id = p.id
       WHERE p.is_active = TRUE
       GROUP BY p.id
       ORDER BY total_sold DESC
       LIMIT $1`,
      [limit]
    );
    return rows;
  },

  getCategoryDistribution: async () => {
    const { rows } = await pool.query(
      `SELECT c.name AS category,
         COUNT(p.id)::int AS product_count,
         COALESCE(SUM(p.quantity)::int, 0) AS total_quantity,
         COALESCE(SUM(p.quantity * p.purchase_price), 0) AS inventory_value
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = TRUE
       GROUP BY c.id
       ORDER BY inventory_value DESC`
    );
    return rows;
  },

  getLowStock: async () => {
    const { rows } = await pool.query(
      `SELECT p.id, p.name, p.sku, p.quantity, p.min_stock_level,
         c.name AS category_name,
         CASE
           WHEN p.quantity = 0 THEN 'out_of_stock'
           WHEN p.quantity <= p.min_stock_level * 0.5 THEN 'critical'
           ELSE 'low'
         END AS alert_level
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.is_active = TRUE AND p.quantity <= p.min_stock_level
       ORDER BY p.quantity ASC`
    );
    return rows;
  },
};
