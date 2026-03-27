import { useEffect, useState } from 'react';
import { AlertTriangle, Package, TrendingUp, TrendingDown, History, Plus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { productsAPI, dashboardAPI } from '@/lib/api';
import type { Product, LowStockAlert, InventoryTransaction } from '@/types';

export function Inventory() {
  const { toast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [lowStockItems, setLowStockItems] = useState<LowStockAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isAdjustDialogOpen, setIsAdjustDialogOpen] = useState(false);
  const [isHistoryDialogOpen, setIsHistoryDialogOpen] = useState(false);
  const [productHistory, setProductHistory] = useState<InventoryTransaction[]>([]);
  const [adjustData, setAdjustData] = useState({
    type: 'in' as 'in' | 'out' | 'set',
    quantity: 0,
    notes: '',
  });

  useEffect(() => {
    loadData();
  }, [searchQuery]);

  async function loadData() {
    try {
      setLoading(true);
      const [productsRes, lowStockRes] = await Promise.all([
        productsAPI.getAll({ search: searchQuery || undefined }),
        dashboardAPI.getLowStock(),
      ]);
      setProducts(productsRes.data);
      setLowStockItems(lowStockRes.data);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleAdjustStock(product: Product) {
    setSelectedProduct(product);
    setAdjustData({ type: 'in', quantity: 0, notes: '' });
    setIsAdjustDialogOpen(true);
  }

  async function handleViewHistory(product: Product) {
    setSelectedProduct(product);
    try {
      const res = await productsAPI.getById(product.id);
      setProductHistory(res.data.transactions || []);
      setIsHistoryDialogOpen(true);
    } catch (error) {
      console.error('Failed to load history:', error);
      toast({ variant: 'destructive', title: 'Failed to load history' });
    }
  }

  async function handleSaveAdjustment() {
    if (!selectedProduct) return;
    if (adjustData.quantity <= 0) {
      toast({ variant: 'destructive', title: 'Please enter a quantity greater than 0' });
      return;
    }
    try {
      await productsAPI.adjustInventory(selectedProduct.id, {
        quantity: adjustData.quantity,
        type: adjustData.type,
        notes: adjustData.notes,
      });
      toast({ title: 'Stock adjusted successfully' });
      setIsAdjustDialogOpen(false);
      loadData();
    } catch (error) {
      console.error('Failed to adjust stock:', error);
      toast({ variant: 'destructive', title: 'Failed to adjust stock', description: (error as Error).message });
    }
  }

  function getStockStatus(product: Product) {
    if (product.quantity === 0) return { label: 'Out of Stock', color: 'text-red-600 bg-red-50' };
    if (product.quantity <= product.min_stock_level / 2) return { label: 'Critical', color: 'text-red-600 bg-red-50' };
    if (product.quantity <= product.min_stock_level) return { label: 'Low', color: 'text-amber-600 bg-amber-50' };
    return { label: 'Good', color: 'text-emerald-600 bg-emerald-50' };
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Inventory Management</h1>
          <p className="text-slate-500 mt-1">Track and manage your stock levels</p>
        </div>
        <Button onClick={loadData} variant="outline">
          Refresh
        </Button>
      </div>

      {/* Low Stock Alerts */}
      <Card className="border-amber-200">
        <CardHeader className="flex flex-row items-center justify-between bg-amber-50">
          <CardTitle className="flex items-center gap-2 text-amber-800">
            <AlertTriangle className="w-5 h-5" />
            Low Stock Alerts
          </CardTitle>
          <Badge variant="secondary">{lowStockItems.length} items need attention</Badge>
        </CardHeader>
        <CardContent className="p-0">
          {lowStockItems.length === 0 ? (
            <p className="text-slate-500 text-center py-6">No low stock items</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium text-slate-500">Product</th>
                    <th className="text-left py-3 px-4 font-medium text-slate-500">Current Stock</th>
                    <th className="text-left py-3 px-4 font-medium text-slate-500">Min Level</th>
                    <th className="text-left py-3 px-4 font-medium text-slate-500">Status</th>
                    <th className="text-right py-3 px-4 font-medium text-slate-500">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {lowStockItems.slice(0, 5).map((item) => (
                    <tr key={item.id} className="border-b hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div>
                          <p className="font-medium">{item.name}</p>
                          <p className="text-sm text-slate-500">{item.sku}</p>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold text-red-600">{item.quantity}</td>
                      <td className="py-3 px-4">{item.min_stock_level}</td>
                      <td className="py-3 px-4">
                        <Badge
                          variant={item.alert_level === 'out_of_stock' ? 'destructive' : 'default'}
                          className={item.alert_level === 'low' ? 'bg-amber-100 text-amber-800' : ''}
                        >
                          {item.alert_level === 'out_of_stock' ? 'Out of Stock' : item.alert_level === 'critical' ? 'Critical' : 'Low'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          size="sm"
                          onClick={() => {
                            const product = products.find(p => p.id === item.id);
                            if (product) handleAdjustStock(product);
                          }}
                        >
                          <Plus className="w-4 h-4 mr-1" />
                          Restock
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* All Products Inventory */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Stock Levels</CardTitle>
          <div className="relative w-64">
            <Package className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
            <Input
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-slate-50">
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Product</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Category</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Current Stock</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Min / Max</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Status</th>
                  <th className="text-right py-3 px-4 font-medium text-slate-500">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600 mx-auto"></div>
                    </td>
                  </tr>
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-slate-500">
                      No products found
                    </td>
                  </tr>
                ) : (
                  products.map((product) => {
                    const status = getStockStatus(product);
                    return (
                      <tr key={product.id} className="border-b hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <div>
                            <p className="font-medium">{product.name}</p>
                            <p className="text-sm text-slate-500">{product.sku}</p>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="outline">{product.category_name || 'Uncategorized'}</Badge>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium text-lg">{product.quantity}</span>
                          <span className="text-sm text-slate-500 ml-1">{product.unit}</span>
                        </td>
                        <td className="py-3 px-4 text-sm text-slate-500">
                          {product.min_stock_level} / {product.max_stock_level}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${status.color}`}>
                            {status.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleAdjustStock(product)}
                            >
                              <TrendingUp className="w-4 h-4 mr-1" />
                              Adjust
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleViewHistory(product)}
                            >
                              <History className="w-4 h-4 mr-1" />
                              History
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Adjust Stock Dialog */}
      <Dialog open={isAdjustDialogOpen} onOpenChange={setIsAdjustDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust Stock — {selectedProduct?.name}</DialogTitle>
            <DialogDescription>Add, remove, or set the stock quantity for this product.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
              <span className="text-slate-500">Current Stock:</span>
              <span className="font-bold text-lg">{selectedProduct?.quantity} {selectedProduct?.unit}</span>
            </div>
            <div className="space-y-2">
              <Label>Adjustment Type</Label>
              <Select
                value={adjustData.type}
                onValueChange={(value: 'in' | 'out' | 'set') => setAdjustData({ ...adjustData, type: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="in">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-emerald-600" />
                      Stock In (Add)
                    </div>
                  </SelectItem>
                  <SelectItem value="out">
                    <div className="flex items-center gap-2">
                      <TrendingDown className="w-4 h-4 text-red-600" />
                      Stock Out (Remove)
                    </div>
                  </SelectItem>
                  <SelectItem value="set">
                    <div className="flex items-center gap-2">
                      <Package className="w-4 h-4 text-blue-600" />
                      Set to Specific Value
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity</Label>
              <Input
                id="quantity"
                type="number"
                min="0"
                value={adjustData.quantity}
                onChange={(e) => setAdjustData({ ...adjustData, quantity: parseInt(e.target.value) || 0 })}
                placeholder="Enter quantity"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (Optional)</Label>
              <Textarea
                id="notes"
                value={adjustData.notes}
                onChange={(e) => setAdjustData({ ...adjustData, notes: e.target.value })}
                placeholder="Reason for adjustment..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAdjustDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveAdjustment} className="bg-emerald-600 hover:bg-emerald-700">
              Save Adjustment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* History Dialog */}
      <Dialog open={isHistoryDialogOpen} onOpenChange={setIsHistoryDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Stock History — {selectedProduct?.name}</DialogTitle>
            <DialogDescription>All inventory transactions recorded for this product.</DialogDescription>
          </DialogHeader>
          <div className="overflow-x-auto max-h-96 overflow-y-auto">
            <table className="w-full">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b">
                  <th className="text-left py-2 px-3 font-medium text-slate-500">Date</th>
                  <th className="text-left py-2 px-3 font-medium text-slate-500">Type</th>
                  <th className="text-left py-2 px-3 font-medium text-slate-500">Qty</th>
                  <th className="text-left py-2 px-3 font-medium text-slate-500">Previous</th>
                  <th className="text-left py-2 px-3 font-medium text-slate-500">New</th>
                  <th className="text-left py-2 px-3 font-medium text-slate-500">Reference</th>
                </tr>
              </thead>
              <tbody>
                {productHistory.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-4 text-slate-500">
                      No history available
                    </td>
                  </tr>
                ) : (
                  productHistory.map((tx) => (
                    <tr key={tx.id} className="border-b hover:bg-slate-50">
                      <td className="py-2 px-3 text-sm">
                        {new Date(tx.created_at).toLocaleString()}
                      </td>
                      <td className="py-2 px-3">
                        <Badge
                          variant={tx.type === 'in' ? 'default' : tx.type === 'out' ? 'destructive' : 'secondary'}
                          className={tx.type === 'in' ? 'bg-emerald-100 text-emerald-800' : ''}
                        >
                          {tx.type === 'in' ? 'In' : tx.type === 'out' ? 'Out' : 'Adj'}
                        </Badge>
                      </td>
                      <td className="py-2 px-3 font-medium">{tx.quantity}</td>
                      <td className="py-2 px-3 text-slate-500">{tx.previous_quantity}</td>
                      <td className="py-2 px-3 font-medium">{tx.new_quantity}</td>
                      <td className="py-2 px-3 text-sm text-slate-500">{tx.reference_type || '-'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
