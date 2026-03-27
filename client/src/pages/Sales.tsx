import { useEffect, useState } from 'react';
import { Plus, Search, Trash2, ShoppingCart, Eye } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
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
import { salesAPI, productsAPI } from '@/lib/api';
import type { Sale, Product, SaleItem } from '@/types';

export function Sales() {
  const { toast } = useToast();
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [formData, setFormData] = useState({
    customer_name: '',
    customer_phone: '',
    payment_method: 'cash',
    discount_amount: 0,
    tax_amount: 0,
    notes: '',
  });

  useEffect(() => {
    loadData();
  }, [searchQuery]);

  async function loadData() {
    try {
      setLoading(true);
      const [salesRes, productsRes] = await Promise.all([
        salesAPI.getAll({ customer: searchQuery || undefined }),
        productsAPI.getAll({ active: true }),
      ]);
      setSales(salesRes.data);
      setProducts(productsRes.data);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  }

  function handleAdd() {
    setFormData({
      customer_name: '',
      customer_phone: '',
      payment_method: 'cash',
      discount_amount: 0,
      tax_amount: 0,
      notes: '',
    });
    setSaleItems([]);
    setIsDialogOpen(true);
  }

  async function handleView(sale: Sale) {
    try {
      const res = await salesAPI.getById(sale.id);
      setSelectedSale(res.data);
      setIsViewDialogOpen(true);
    } catch (error) {
      console.error('Failed to load sale details:', error);
      toast({ variant: 'destructive', title: 'Failed to load sale details' });
    }
  }

  async function handleSave() {
    if (saleItems.length === 0) {
      toast({ variant: 'destructive', title: 'Please add at least one item' });
      return;
    }

    try {
      await salesAPI.create({
        customer_name: formData.customer_name,
        customer_phone: formData.customer_phone,
        payment_method: formData.payment_method,
        discount_amount: formData.discount_amount,
        tax_amount: formData.tax_amount,
        notes: formData.notes,
        items: saleItems.map(item => ({
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: item.unit_price,
        })),
      });

      toast({ title: 'Sale recorded successfully' });
      setIsDialogOpen(false);
      loadData();
    } catch (error) {
      console.error('Failed to create sale:', error);
      toast({ variant: 'destructive', title: 'Failed to create sale', description: (error as Error).message });
    }
  }

  async function confirmDelete() {
    if (deleteId === null) return;
    try {
      await salesAPI.delete(deleteId);
      toast({ title: 'Sale deleted' });
      loadData();
    } catch (error) {
      console.error('Failed to delete sale:', error);
      toast({ variant: 'destructive', title: 'Failed to delete sale', description: (error as Error).message });
    } finally {
      setDeleteId(null);
    }
  }

  function addSaleItem(productId: string) {
    const product = products.find(p => p.id === parseInt(productId));
    if (!product) return;

    const existingItem = saleItems.find(item => item.product_id === product.id);
    if (existingItem) {
      setSaleItems(saleItems.map(item =>
        item.product_id === product.id
          ? { ...item, quantity: item.quantity + 1, total_price: (item.quantity + 1) * item.unit_price }
          : item
      ));
    } else {
      setSaleItems([...saleItems, {
        product_id: product.id,
        product_name: product.name,
        sku: product.sku,
        quantity: 1,
        unit_price: product.selling_price,
        total_price: product.selling_price,
      }]);
    }
  }

  function updateItemQuantity(index: number, quantity: number) {
    if (quantity <= 0) {
      setSaleItems(saleItems.filter((_, i) => i !== index));
      return;
    }
    setSaleItems(saleItems.map((item, i) =>
      i === index ? { ...item, quantity, total_price: quantity * item.unit_price } : item
    ));
  }

  const subtotal = saleItems.reduce((sum, item) => sum + item.total_price, 0);
  const total = subtotal - formData.discount_amount + formData.tax_amount;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Sales</h1>
          <p className="text-slate-500 mt-1">Manage sales and transactions</p>
        </div>
        <Button onClick={handleAdd} className="bg-emerald-600 hover:bg-emerald-700">
          <Plus className="w-4 h-4 mr-2" />
          New Sale
        </Button>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
            <Input
              placeholder="Search by customer name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Sales Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-slate-50">
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Invoice</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Customer</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Date</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Items</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Total</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Payment</th>
                  <th className="text-right py-3 px-4 font-medium text-slate-500">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600 mx-auto"></div>
                    </td>
                  </tr>
                ) : sales.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-slate-500">
                      <ShoppingCart className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                      No sales found
                    </td>
                  </tr>
                ) : (
                  sales.map((sale) => (
                    <tr key={sale.id} className="border-b hover:bg-slate-50">
                      <td className="py-3 px-4 font-medium">{sale.invoice_number}</td>
                      <td className="py-3 px-4">{sale.customer_name || 'Walk-in Customer'}</td>
                      <td className="py-3 px-4 text-slate-500">
                        {new Date(sale.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="outline">{sale.items?.length || 0} items</Badge>
                      </td>
                      <td className="py-3 px-4 font-medium">₹{Number(sale.net_amount).toFixed(2)}</td>
                      <td className="py-3 px-4">
                        <Badge className="bg-emerald-100 text-emerald-800 capitalize">
                          {sale.payment_method}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleView(sale)}>
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteId(sale.id)}>
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* New Sale Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Sale</DialogTitle>
            <DialogDescription>Add products and complete the sale transaction.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Customer Info */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Customer Name</Label>
                <Input
                  value={formData.customer_name}
                  onChange={(e) => setFormData({ ...formData, customer_name: e.target.value })}
                  placeholder="Enter customer name"
                />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={formData.customer_phone}
                  onChange={(e) => setFormData({ ...formData, customer_phone: e.target.value })}
                  placeholder="Enter phone number"
                />
              </div>
            </div>

            {/* Add Items */}
            <div className="space-y-2">
              <Label>Add Product</Label>
              <Combobox
                options={products
                  .filter(p => p.quantity > 0)
                  .map(p => ({
                    value: String(p.id),
                    label: p.name,
                    sublabel: `₹${Number(p.selling_price).toFixed(2)} · Stock: ${p.quantity} ${p.unit}`,
                  }))}
                value=""
                onValueChange={(v) => { if (v) addSaleItem(v); }}
                placeholder="Search and select a product..."
                searchPlaceholder="Type to search products..."
                emptyText="No products available."
              />
            </div>

            {/* Items List */}
            {saleItems.length > 0 && (
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="text-left py-2 px-3 text-sm font-medium">Product</th>
                      <th className="text-left py-2 px-3 text-sm font-medium">Price</th>
                      <th className="text-left py-2 px-3 text-sm font-medium">Qty</th>
                      <th className="text-right py-2 px-3 text-sm font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {saleItems.map((item, index) => (
                      <tr key={index} className="border-t">
                        <td className="py-2 px-3">{item.product_name}</td>
                        <td className="py-2 px-3">₹{Number(item.unit_price).toFixed(2)}</td>
                        <td className="py-2 px-3">
                          <Input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => updateItemQuantity(index, parseInt(e.target.value) || 0)}
                            className="w-20 h-8"
                          />
                        </td>
                        <td className="py-2 px-3 text-right">₹{Number(item.total_price).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Totals */}
            <div className="space-y-2 border-t pt-4">
              <div className="flex justify-between text-sm">
                <span>Subtotal:</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Discount (₹)</Label>
                  <Input
                    type="number"
                    value={formData.discount_amount}
                    onChange={(e) => setFormData({ ...formData, discount_amount: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Tax (₹)</Label>
                  <Input
                    type="number"
                    value={formData.tax_amount}
                    onChange={(e) => setFormData({ ...formData, tax_amount: parseFloat(e.target.value) || 0 })}
                  />
                </div>
              </div>
              <div className="flex justify-between text-lg font-bold pt-2">
                <span>Total:</span>
                <span>₹{total.toFixed(2)}</span>
              </div>
            </div>

            {/* Payment Method */}
            <div className="space-y-2">
              <Label>Payment Method</Label>
              <Select
                value={formData.payment_method}
                onValueChange={(value) => setFormData({ ...formData, payment_method: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="transfer">Bank Transfer</SelectItem>
                  <SelectItem value="upi">UPI</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label>Notes</Label>
              <Input
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Optional notes..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} className="bg-emerald-600 hover:bg-emerald-700">
              Complete Sale
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Sale Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Sale Details — {selectedSale?.invoice_number}</DialogTitle>
            <DialogDescription>Full breakdown of this sale transaction.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-slate-500">Customer:</span>
                <p className="font-medium">{selectedSale?.customer_name || 'Walk-in Customer'}</p>
              </div>
              <div>
                <span className="text-slate-500">Date:</span>
                <p className="font-medium">{selectedSale && new Date(selectedSale.created_at).toLocaleString()}</p>
              </div>
              <div>
                <span className="text-slate-500">Payment Method:</span>
                <p className="font-medium capitalize">{selectedSale?.payment_method}</p>
              </div>
              <div>
                <span className="text-slate-500">Status:</span>
                <p className="font-medium capitalize">{selectedSale?.payment_status}</p>
              </div>
            </div>

            <div className="border rounded-lg overflow-hidden">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="text-left py-2 px-3 text-sm font-medium">Product</th>
                    <th className="text-left py-2 px-3 text-sm font-medium">Price</th>
                    <th className="text-left py-2 px-3 text-sm font-medium">Qty</th>
                    <th className="text-right py-2 px-3 text-sm font-medium">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedSale?.items?.map((item) => (
                    <tr key={item.id} className="border-t">
                      <td className="py-2 px-3">{item.product_name}</td>
                      <td className="py-2 px-3">₹{Number(item.unit_price).toFixed(2)}</td>
                      <td className="py-2 px-3">{item.quantity}</td>
                      <td className="py-2 px-3 text-right">₹{Number(item.total_price).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1 text-sm border-t pt-4">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>₹{Number(selectedSale?.total_amount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-red-600">
                <span>Discount:</span>
                <span>-₹{Number(selectedSale?.discount_amount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax:</span>
                <span>₹{Number(selectedSale?.tax_amount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold pt-2 border-t">
                <span>Total:</span>
                <span>₹{Number(selectedSale?.net_amount).toFixed(2)}</span>
              </div>
            </div>

            {selectedSale?.notes && (
              <div className="text-sm">
                <span className="text-slate-500">Notes:</span>
                <p className="mt-1">{selectedSale.notes}</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* DELETE CONFIRMATION */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => { if (!open) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Sale?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the sale record and restore the stock of sold items. This action cannot be undone.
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
