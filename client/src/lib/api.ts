async function apiFetch(path: string, options?: RequestInit) {
  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.message || `Request failed: ${res.status}`);
  }
  return json;
}

// ─── Categories ──────────────────────────────────────────────────────────────

export const categoriesAPI = {
  getAll: () => apiFetch('/api/categories'),
  getById: (id: number) => apiFetch(`/api/categories/${id}`),
  create: (data: { name: string; description?: string }) =>
    apiFetch('/api/categories', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: { name?: string; description?: string }) =>
    apiFetch(`/api/categories/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: number) =>
    apiFetch(`/api/categories/${id}`, { method: 'DELETE' }),
};

// ─── Products ─────────────────────────────────────────────────────────────────

export const productsAPI = {
  getAll: (params?: { search?: string; category?: string; low_stock?: boolean; active?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.category) q.set('category', params.category);
    if (params?.low_stock) q.set('low_stock', 'true');
    const qs = q.toString() ? `?${q.toString()}` : '';
    return apiFetch(`/api/products${qs}`);
  },
  getById: (id: number) => apiFetch(`/api/products/${id}`),
  create: (data: Record<string, any>) =>
    apiFetch('/api/products', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number, data: Record<string, any>) =>
    apiFetch(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: number) =>
    apiFetch(`/api/products/${id}`, { method: 'DELETE' }),
  adjustInventory: (id: number, data: { quantity: number; type: 'in' | 'out' | 'set'; notes?: string }) =>
    apiFetch(`/api/products/${id}/adjust-inventory`, { method: 'POST', body: JSON.stringify(data) }),
};

// ─── Sales ────────────────────────────────────────────────────────────────────

export const salesAPI = {
  getAll: (params?: { customer?: string; start_date?: string; end_date?: string }) => {
    const q = new URLSearchParams();
    if (params?.customer) q.set('customer', params.customer);
    if (params?.start_date) q.set('start_date', params.start_date);
    if (params?.end_date) q.set('end_date', params.end_date);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return apiFetch(`/api/sales${qs}`);
  },
  getById: (id: number) => apiFetch(`/api/sales/${id}`),
  create: (data: Record<string, any>) =>
    apiFetch('/api/sales', { method: 'POST', body: JSON.stringify(data) }),
  delete: (id: number) =>
    apiFetch(`/api/sales/${id}`, { method: 'DELETE' }),
};

// ─── Purchases ────────────────────────────────────────────────────────────────

export const purchasesAPI = {
  getAll: (params?: { supplier?: string; start_date?: string; end_date?: string }) => {
    const q = new URLSearchParams();
    if (params?.supplier) q.set('supplier', params.supplier);
    if (params?.start_date) q.set('start_date', params.start_date);
    if (params?.end_date) q.set('end_date', params.end_date);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return apiFetch(`/api/purchases${qs}`);
  },
  getById: (id: number) => apiFetch(`/api/purchases/${id}`),
  create: (data: Record<string, any>) =>
    apiFetch('/api/purchases', { method: 'POST', body: JSON.stringify(data) }),
  updateStatus: (id: number, status: { payment_status?: string; delivery_status?: string }) =>
    apiFetch(`/api/purchases/${id}/status`, { method: 'PUT', body: JSON.stringify(status) }),
  delete: (id: number) =>
    apiFetch(`/api/purchases/${id}`, { method: 'DELETE' }),
};

// ─── Dashboard ────────────────────────────────────────────────────────────────

export const dashboardAPI = {
  getStats: () => apiFetch('/api/dashboard/stats'),
  getSalesChart: (period?: string) => {
    const qs = period ? `?period=${period}` : '';
    return apiFetch(`/api/dashboard/sales-chart${qs}`);
  },
  getTopProducts: (limit?: number) => {
    const qs = limit ? `?limit=${limit}` : '';
    return apiFetch(`/api/dashboard/top-products${qs}`);
  },
  getCategoryDistribution: () => apiFetch('/api/dashboard/category-distribution'),
  getLowStock: () => apiFetch('/api/dashboard/low-stock'),
  getInventoryMovement: (days?: number) => {
    const qs = days ? `?days=${days}` : '';
    return apiFetch(`/api/dashboard/inventory-movement${qs}`);
  },
};
