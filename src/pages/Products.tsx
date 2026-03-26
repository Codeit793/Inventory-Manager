import { useEffect, useState } from 'react';
import { Plus, Search, Edit2, Trash2, Package, AlertTriangle, Barcode } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { productsAPI, categoriesAPI } from '@/lib/api';
import type { Product, Category } from '@/types';

export function Products() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showLowStock, setShowLowStock] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [formData, setFormData] = useState<Partial<Product>>({
    name: '',
    sku: '',
    barcode: '',
    category_id: undefined,
    description: '',
    unit: 'pcs',
    purchase_price: 0,
    selling_price: 0,
    quantity: 0,
    min_stock_level: 10,
    max_stock_level: 100,
  });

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

      // SAFE DATA EXTRACTION
      setProducts(Array.isArray(productsRes?.data) ? productsRes.data : []);
      setCategories(Array.isArray(categoriesRes?.data) ? categoriesRes.data : []);
    } catch (error) {
      console.error('❌ Failed to load data:', error);
      setProducts([]);
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }

  function handleEdit(product: Product) {
    setEditingProduct(product);
    setFormData({ ...product });
    setIsDialogOpen(true);
  }

  function handleAdd() {
    setEditingProduct(null);
    setFormData({
      name: '',
      sku: '',
      barcode: '',
      category_id: undefined,
      description: '',
      unit: 'pcs',
      purchase_price: 0,
      selling_price: 0,
      quantity: 0,
      min_stock_level: 10,
      max_stock_level: 100,
    });
    setIsDialogOpen(true);
  }

  async function handleSave() {
    try {
      if (editingProduct) {
        await productsAPI.update(editingProduct.id, formData);
      } else {
        await productsAPI.create(formData);
      }
      setIsDialogOpen(false);
      loadData();
    } catch (error) {
      console.error('❌ Save failed:', error);
      alert('Failed to save product');
    }
  }

  async function handleDelete(id: number) {
    if (!confirm('Delete this product?')) return;
    try {
      await productsAPI.delete(id);
      loadData();
    } catch (error) {
      console.error('❌ Delete failed:', error);
    }
  }

  function getStockStatus(product: Product) {
    const qty = Number(product.quantity || 0);
    const min = Number(product.min_stock_level || 0);

    if (qty === 0) return { label: 'Out of Stock', variant: 'destructive' as const };
    if (qty <= min) return { label: 'Low Stock', variant: 'default' as const };
    return { label: 'In Stock', variant: 'secondary' as const };
  }

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <div className="flex justify-between">
        <div>
          <h1 className="text-3xl font-bold">Products</h1>
          <p className="text-slate-500">Manage your inventory</p>
        </div>
        <Button onClick={handleAdd}>
          <Plus className="w-4 h-4 mr-2" />
          Add Product
        </Button>
      </div>

      {/* FILTERS */}
      <Card>
        <CardContent className="p-4 flex gap-4 flex-wrap">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
            <Input
              placeholder="Search..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            variant={showLowStock ? 'default' : 'outline'}
            onClick={() => setShowLowStock(!showLowStock)}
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
              <tr className="bg-gray-50 border-b">
                <th className="p-3 text-left">Product</th>
                <th className="p-3 text-left">SKU</th>
                <th className="p-3 text-left">Category</th>
                <th className="p-3 text-left">Price</th>
                <th className="p-3 text-left">Stock</th>
                <th className="p-3 text-left">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center p-6">
                    Loading...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center p-6 text-gray-500">
                    <Package className="mx-auto mb-2" />
                    No products found
                  </td>
                </tr>
              ) : (
                (products || []).map((product) => {
                  const stock = getStockStatus(product);

                  return (
                    <tr key={product.id} className="border-b">
                      <td className="p-3">{product.name}</td>

                      <td className="p-3">
                        {product.sku || '-'}
                        {product.barcode && (
                          <div className="text-xs text-gray-500 flex gap-1">
                            <Barcode className="w-3 h-3" />
                            {product.barcode}
                          </div>
                        )}
                      </td>

                      <td className="p-3">
                        {product.category_name || 'Uncategorized'}
                      </td>

                      <td className="p-3">
                        ₹{Number(product.selling_price || 0).toFixed(2)}
                      </td>

                      <td className="p-3">
                        {product.quantity || 0} {product.unit || ''}
                      </td>

                      <td className="p-3">
                        <Badge>{stock.label}</Badge>
                      </td>

                      <td className="p-3 text-right flex justify-end gap-2">
                        <Button size="icon" onClick={() => handleEdit(product)}>
                          <Edit2 className="w-4 h-4" />
                        </Button>

                        <Button size="icon" onClick={() => handleDelete(product.id)}>
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* DIALOG (UNCHANGED BASICALLY) */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingProduct ? 'Edit Product' : 'Add Product'}
            </DialogTitle>
          </DialogHeader>

          <Input
            placeholder="Product Name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          />

          <DialogFooter>
            <Button onClick={handleSave}>
              {editingProduct ? 'Update' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}