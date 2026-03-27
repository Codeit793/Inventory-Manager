import { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Trash2, Package, AlertTriangle, Barcode } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Combobox } from '@/components/ui/combobox';
import { useToast } from '@/hooks/use-toast';
import { productsAPI, categoriesAPI } from '@/lib/api';
import type { Product, Category } from '@/types';

const UNIT_OPTIONS = ['pcs', 'kg', 'g', 'lb', 'oz', 'bottle', 'can', 'pack', 'box', 'loaf', 'dozen', 'liter', 'ml'];

export function Products() {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showLowStock, setShowLowStock] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const emptyForm = {
    name: '',
    sku: '',
    barcode: '',
    category_id: undefined as number | undefined,
    description: '',
    unit: 'pcs',
    purchase_price: 0,
    selling_price: 0,
    quantity: 0,
    min_stock_level: 10,
    max_stock_level: 100,
    supplier: '',
    expiry_date: '',
    is_active: true,
  };

  const [formData, setFormData] = useState<typeof emptyForm>(emptyForm);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    loadData();
  }, [searchQuery, selectedCategory, showLowStock]);

  async function loadData() {
    try {
      setLoading(true);
      const [productsRes, categoriesRes] = await Promise.all([
        productsAPI.getAll({
          search: searchQuery || undefined,
          category: selectedCategory === 'all' ? undefined : selectedCategory,
          low_stock: showLowStock || undefined,
        }),
        categoriesAPI.getAll(),
      ]);
      setProducts(Array.isArray(productsRes?.data) ? productsRes.data : []);
      setCategories(Array.isArray(categoriesRes?.data) ? categoriesRes.data : []);
    } catch (error) {
      console.error('Failed to load data:', error);
      setProducts([]);
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }

  function handleEdit(product: Product) {
    setEditingProduct(product);
    setFormData({
      name: product.name || '',
      sku: product.sku || '',
      barcode: product.barcode || '',
      category_id: product.category_id,
      description: product.description || '',
      unit: product.unit || 'pcs',
      purchase_price: product.purchase_price ?? 0,
      selling_price: product.selling_price ?? 0,
      quantity: product.quantity ?? 0,
      min_stock_level: product.min_stock_level ?? 10,
      max_stock_level: product.max_stock_level ?? 100,
      supplier: product.supplier || '',
      expiry_date: product.expiry_date || '',
      is_active: product.is_active ?? true,
    });
    setIsDialogOpen(true);
  }

  function handleAdd() {
    setEditingProduct(null);
    setFormData(emptyForm);
    setIsDialogOpen(true);
  }

  async function handleSave() {
    if (!formData.name.trim()) {
      toast({ variant: 'destructive', title: 'Product name is required' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...formData,
        purchase_price: Number(formData.purchase_price),
        selling_price: Number(formData.selling_price),
        quantity: Number(formData.quantity),
        min_stock_level: Number(formData.min_stock_level),
        max_stock_level: Number(formData.max_stock_level),
        expiry_date: formData.expiry_date || undefined,
        supplier: formData.supplier || undefined,
        sku: formData.sku || undefined,
        barcode: formData.barcode || undefined,
      };
      if (editingProduct) {
        await productsAPI.update(editingProduct.id, payload);
        toast({ title: 'Product updated successfully' });
      } else {
        await productsAPI.create(payload);
        toast({ title: 'Product added successfully' });
      }
      setIsDialogOpen(false);
      loadData();
    } catch (error) {
      console.error('Save failed:', error);
      toast({ variant: 'destructive', title: 'Failed to save product', description: (error as Error).message });
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (deleteId === null) return;
    try {
      await productsAPI.delete(deleteId);
      toast({ title: 'Product deleted' });
      loadData();
    } catch (error) {
      console.error('Delete failed:', error);
      toast({ variant: 'destructive', title: 'Failed to delete product', description: (error as Error).message });
    } finally {
      setDeleteId(null);
    }
  }

  function getStockStatus(product: Product) {
    const qty = Number(product.quantity || 0);
    const min = Number(product.min_stock_level || 0);
    if (qty === 0) return { label: 'Out of Stock', className: 'bg-red-100 text-red-800' };
    if (qty <= min) return { label: 'Low Stock', className: 'bg-amber-100 text-amber-800' };
    return { label: 'In Stock', className: 'bg-emerald-100 text-emerald-800' };
  }

  const categoryOptions = categories.map((c) => ({ value: String(c.id), label: c.name }));

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Products</h1>
          <p className="text-slate-500 mt-1">Manage your product inventory</p>
        </div>
        <Button onClick={handleAdd} className="bg-emerald-600 hover:bg-emerald-700" data-testid="button-add-product">
          <Plus className="w-4 h-4 mr-2" />
          Add Product
        </Button>
      </div>

      {/* FILTERS */}
      <Card>
        <CardContent className="p-4 flex gap-3 flex-wrap">
          <div className="relative flex-1 min-w-48">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search by name, SKU or barcode..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              data-testid="input-search-products"
            />
          </div>
          <div className="w-52">
            <Combobox
              options={[{ value: 'all', label: 'All Categories' }, ...categoryOptions]}
              value={selectedCategory}
              onValueChange={(v) => setSelectedCategory(v || 'all')}
              placeholder="Filter by category"
              searchPlaceholder="Search categories..."
            />
          </div>
          <Button
            variant={showLowStock ? 'default' : 'outline'}
            onClick={() => setShowLowStock(!showLowStock)}
            data-testid="button-filter-low-stock"
          >
            <AlertTriangle className="w-4 h-4 mr-2" />
            Low Stock
          </Button>
        </CardContent>
      </Card>

      {/* TABLE */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 border-b">
                <th className="py-3 px-4 text-left font-medium text-slate-500">Product</th>
                <th className="py-3 px-4 text-left font-medium text-slate-500">SKU</th>
                <th className="py-3 px-4 text-left font-medium text-slate-500">Category</th>
                <th className="py-3 px-4 text-left font-medium text-slate-500">Price</th>
                <th className="py-3 px-4 text-left font-medium text-slate-500">Stock</th>
                <th className="py-3 px-4 text-left font-medium text-slate-500">Status</th>
                <th className="py-3 px-4 text-right font-medium text-slate-500">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-10">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600 mx-auto" />
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-10 text-slate-500">
                    <Package className="mx-auto mb-3 w-12 h-12 text-slate-300" />
                    No products found
                  </td>
                </tr>
              ) : (
                products.map((product) => {
                  const stock = getStockStatus(product);
                  return (
                    <tr key={product.id} className="border-b hover:bg-slate-50" data-testid={`row-product-${product.id}`}>
                      <td className="py-3 px-4">
                        <div className="font-medium">{product.name}</div>
                        {product.description && (
                          <div className="text-xs text-slate-400 truncate max-w-xs">{product.description}</div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div>{product.sku || '-'}</div>
                        {product.barcode && (
                          <div className="text-xs text-slate-400 flex items-center gap-1">
                            <Barcode className="w-3 h-3" />
                            {product.barcode}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{product.category_name || 'Uncategorized'}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium">₹{Number(product.selling_price || 0).toFixed(2)}</div>
                        <div className="text-xs text-slate-400">Cost: ₹{Number(product.purchase_price || 0).toFixed(2)}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div>{product.quantity || 0} {product.unit}</div>
                        <div className="text-xs text-slate-400">Min: {product.min_stock_level}</div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge className={stock.className}>{stock.label}</Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex justify-end gap-2">
                          <Button size="icon" variant="ghost" onClick={() => handleEdit(product)} data-testid={`button-edit-product-${product.id}`}>
                            <Edit2 className="w-4 h-4" />
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => setDeleteId(product.id)} data-testid={`button-delete-product-${product.id}`}>
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* ADD / EDIT DIALOG */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingProduct ? 'Edit Product' : 'Add Product'}</DialogTitle>
            <DialogDescription>
              {editingProduct ? 'Update the product details below.' : 'Fill in the details to add a new product.'}
            </DialogDescription>
          </DialogHeader>

          <div className="grid grid-cols-2 gap-4 py-2">
            <div className="col-span-2 space-y-1">
              <Label htmlFor="prod-name">Product Name <span className="text-red-500">*</span></Label>
              <Input
                id="prod-name"
                placeholder="e.g. Whole Milk 1L"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                data-testid="input-product-name"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="prod-sku">SKU</Label>
              <Input
                id="prod-sku"
                placeholder="e.g. MLK-001"
                value={formData.sku}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                data-testid="input-product-sku"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="prod-barcode">Barcode</Label>
              <Input
                id="prod-barcode"
                placeholder="e.g. 1234567890123"
                value={formData.barcode}
                onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                data-testid="input-product-barcode"
              />
            </div>

            <div className="space-y-1">
              <Label>Category</Label>
              <Combobox
                options={categoryOptions}
                value={formData.category_id !== undefined ? String(formData.category_id) : ''}
                onValueChange={(v) => setFormData({ ...formData, category_id: v ? parseInt(v) : undefined })}
                placeholder="Select category..."
                searchPlaceholder="Search categories..."
                emptyText="No categories found."
              />
            </div>

            <div className="space-y-1">
              <Label>Unit</Label>
              <Select value={formData.unit} onValueChange={(v) => setFormData({ ...formData, unit: v })}>
                <SelectTrigger data-testid="select-product-unit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {UNIT_OPTIONS.map((u) => (
                    <SelectItem key={u} value={u}>{u}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="prod-cost">Purchase Price (₹)</Label>
              <Input
                id="prod-cost"
                type="number"
                step="0.01"
                min="0"
                value={formData.purchase_price}
                onChange={(e) => setFormData({ ...formData, purchase_price: parseFloat(e.target.value) || 0 })}
                data-testid="input-product-purchase-price"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="prod-price">Selling Price (₹)</Label>
              <Input
                id="prod-price"
                type="number"
                step="0.01"
                min="0"
                value={formData.selling_price}
                onChange={(e) => setFormData({ ...formData, selling_price: parseFloat(e.target.value) || 0 })}
                data-testid="input-product-selling-price"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="prod-qty">Initial Quantity</Label>
              <Input
                id="prod-qty"
                type="number"
                min="0"
                value={formData.quantity}
                onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) || 0 })}
                data-testid="input-product-quantity"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="prod-min">Min Stock Level</Label>
              <Input
                id="prod-min"
                type="number"
                min="0"
                value={formData.min_stock_level}
                onChange={(e) => setFormData({ ...formData, min_stock_level: parseInt(e.target.value) || 0 })}
                data-testid="input-product-min-stock"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="prod-max">Max Stock Level</Label>
              <Input
                id="prod-max"
                type="number"
                min="0"
                value={formData.max_stock_level}
                onChange={(e) => setFormData({ ...formData, max_stock_level: parseInt(e.target.value) || 0 })}
                data-testid="input-product-max-stock"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="prod-supplier">Supplier</Label>
              <Input
                id="prod-supplier"
                placeholder="e.g. Fresh Farms Ltd."
                value={formData.supplier}
                onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                data-testid="input-product-supplier"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="prod-expiry">Expiry Date</Label>
              <Input
                id="prod-expiry"
                type="date"
                value={formData.expiry_date}
                onChange={(e) => setFormData({ ...formData, expiry_date: e.target.value })}
                data-testid="input-product-expiry"
              />
            </div>

            <div className="col-span-2 space-y-1">
              <Label htmlFor="prod-desc">Description</Label>
              <Textarea
                id="prod-desc"
                placeholder="Optional product description..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={2}
                data-testid="input-product-description"
              />
            </div>
          </div>

          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={saving}
              className="bg-emerald-600 hover:bg-emerald-700"
              data-testid="button-save-product"
            >
              {saving ? 'Saving...' : editingProduct ? 'Update Product' : 'Add Product'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DELETE CONFIRMATION */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => { if (!open) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Product?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the product and its inventory history. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
