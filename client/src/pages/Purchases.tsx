import { useEffect, useState } from 'react';
import { Plus, Search, Trash2, Truck, Eye } from 'lucide-react';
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
import { purchasesAPI, productsAPI } from '@/lib/api';
import type { Purchase, Product, PurchaseItem } from '@/types';

export function Purchases() {
  const { toast } = useToast();
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [selectedPurchase, setSelectedPurchase] = useState<Purchase | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [purchaseItems, setPurchaseItems] = useState<PurchaseItem[]>([]);
  const [formData, setFormData] = useState({
    supplier_name: '',
    supplier_phone: '',
    payment_status: 'pending',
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
      const [purchasesRes, productsRes] = await Promise.all([
        purchasesAPI.getAll({ supplier: searchQuery || undefined }),
        productsAPI.getAll(),
      ]);
      setPurchases(purchasesRes.data);
      setProducts(productsRes.data);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  }

  function handleAdd() {
    setFormData({
      supplier_name: '',
      supplier_phone: '',
      payment_status: 'pending',
      discount_amount: 0,
      tax_amount: 0,
      notes: '',
    });
    setPurchaseItems([]);
    setIsDialogOpen(true);
  }

  async function handleView(purchase: Purchase) {
    try {
      const res = await purchasesAPI.getById(purchase.id);
      setSelectedPurchase(res.data);
      setIsViewDialogOpen(true);
    } catch (error) {
      console.error('Failed to load purchase details:', error);
      toast({ variant: 'destructive', title: 'Failed to load purchase details' });
    }
  }

  async function handleSave() {
    if (purchaseItems.length === 0) {
      toast({ variant: 'destructive', title: 'Please add at least one item' });
      return;
    }

    try {
      await purchasesAPI.create({
        supplier_name: formData.supplier_name,
        supplier_phone: formData.supplier_phone,
        payment_status: formData.payment_status,
        discount_amount: formData.discount_amount,
        tax_amount: formData.tax_amount,
        notes: formData.notes,
        items: purchaseItems.map(item => ({
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: item.unit_price,
        })),
      });

      toast({ title: 'Purchase order created successfully' });
      setIsDialogOpen(false);
      loadData();
    } catch (error) {
      console.error('Failed to create purchase:', error);
      toast({ variant: 'destructive', title: 'Failed to create purchase', description: (error as Error).message });
    }
  }

  async function handleUpdateStatus(id: number, status: { payment_status?: string; delivery_status?: string }) {
    try {
      await purchasesAPI.updateStatus(id, status);
      loadData();
    } catch (error) {
      console.error('Failed to update status:', error);
      toast({ variant: 'destructive', title: 'Failed to update status' });
    }
  }

  async function confirmDelete() {
    if (deleteId === null) return;
    try {
      await purchasesAPI.delete(deleteId);
      toast({ title: 'Purchase order deleted' });
      loadData();
    } catch (error) {
      console.error('Failed to delete purchase:', error);
      toast({ variant: 'destructive', title: 'Failed to delete purchase', description: (error as Error).message });
    } finally {
      setDeleteId(null);
    }
  }

  function addPurchaseItem(productId: string) {
    const product = products.find(p => p.id === parseInt(productId));
    if (!product) return;

    const existingItem = purchaseItems.find(item => item.product_id === product.id);
    if (existingItem) {
      setPurchaseItems(purchaseItems.map(item =>
        item.product_id === product.id
          ? { ...item, quantity: item.quantity + 1, total_price: (item.quantity + 1) * item.unit_price }
          : item
      ));
    } else {
      setPurchaseItems([...purchaseItems, {
        product_id: product.id,
        product_name: product.name,
        sku: product.sku,
        quantity: 1,
        unit_price: product.purchase_price,
        total_price: product.purchase_price,
      }]);
    }
  }

  function updateItemQuantity(index: number, quantity: number) {
    if (quantity <= 0) {
      setPurchaseItems(purchaseItems.filter((_, i) => i !== index));
      return;
    }
    setPurchaseItems(purchaseItems.map((item, i) =>
      i === index ? { ...item, quantity, total_price: quantity * item.unit_price } : item
    ));
  }

  function updateItemPrice(index: number, price: number) {
    setPurchaseItems(purchaseItems.map((item, i) =>
      i === index ? { ...item, unit_price: price, total_price: item.quantity * price } : item
    ));
  }

  const subtotal = purchaseItems.reduce((sum, item) => sum + item.total_price, 0);
  const total = subtotal - formData.discount_amount + formData.tax_amount;

  function getStatusBadge(status: string) {
    const variants: Record<string, string> = {
      paid: 'bg-emerald-100 text-emerald-800',
      pending: 'bg-amber-100 text-amber-800',
      overdue: 'bg-red-100 text-red-800',
      delivered: 'bg-emerald-100 text-emerald-800',
      pending_delivery: 'bg-blue-100 text-blue-800',
    };
    return variants[status] || 'bg-slate-100 text-slate-800';
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Purchases</h1>
          <p className="text-slate-500 mt-1">Manage purchase orders and suppliers</p>
        </div>
        <Button onClick={handleAdd} className="bg-emerald-600 hover:bg-emerald-700">
          <Plus className="w-4 h-4 mr-2" />
          New Purchase
        </Button>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
            <Input
              placeholder="Search by supplier name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Purchases Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-slate-50">
                  <th className="text-left py-3 px-4 font-medium text-slate-500">PO Number</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Supplier</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Date</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Total</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Payment</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Delivery</th>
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
                ) : purchases.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-slate-500">
                      <Truck className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                      No purchases found
                    </td>
                  </tr>
                ) : (
                  purchases.map((purchase) => (
                    <tr key={purchase.id} className="border-b hover:bg-slate-50">
                      <td className="py-3 px-4 font-medium">{purchase.purchase_order_number}</td>
                      <td className="py-3 px-4">{purchase.supplier_name || 'Unknown Supplier'}</td>
                      <td className="py-3 px-4 text-slate-500">
                        {new Date(purchase.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 font-medium">₹{Number(purchase.net_amount).toFixed(2)}</td>
                      <td className="py-3 px-4">
                        <Select
                          value={purchase.payment_status}
                          onValueChange={(value) => handleUpdateStatus(purchase.id, { payment_status: value })}
                        >
                          <SelectTrigger className="w-28 h-8 border-0 bg-transparent p-0">
                            <Badge className={getStatusBadge(purchase.payment_status)}>
                              {purchase.payment_status}
                            </Badge>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="paid">Paid</SelectItem>
                            <SelectItem value="overdue">Overdue</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="py-3 px-4">
                        <Select
                          value={purchase.delivery_status}
                          onValueChange={(value) => handleUpdateStatus(purchase.id, { delivery_status: value })}
                        >
                          <SelectTrigger className="w-28 h-8 border-0 bg-transparent p-0">
                            <Badge className={getStatusBadge(purchase.delivery_status)}>
                              {purchase.delivery_status}
                            </Badge>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="delivered">Delivered</SelectItem>
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="icon" onClick={() => handleView(purchase)}>
                            <Eye className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={() => setDeleteId(purchase.id)}>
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

      {/* New Purchase Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Purchase Order</DialogTitle>
            <DialogDescription>Add products and create a purchase order from your supplier.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Supplier Info */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Supplier Name</Label>
                <Input
                  value={formData.supplier_name}
                  onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                  placeholder="Enter supplier name"
                />
              </div>
              <div className="space-y-2">
                <Label>Supplier Phone</Label>
                <Input
                  value={formData.supplier_phone}
                  onChange={(e) => setFormData({ ...formData, supplier_phone: e.target.value })}
                  placeholder="Enter phone number"
                />
              </div>
            </div>

            {/* Add Items */}
            <div className="space-y-2">
              <Label>Add Product</Label>
              <Combobox
                options={products.map(p => ({
                  value: String(p.id),
                  label: p.name,
                  sublabel: `Cost: ₹${Number(p.purchase_price).toFixed(2)} · SKU: ${p.sku || 'N/A'}`,
                }))}
                value=""
                onValueChange={(v) => { if (v) addPurchaseItem(v); }}
                placeholder="Search and select a product..."
                searchPlaceholder="Type to search products..."
                emptyText="No products found."
              />
            </div>

            {/* Items List */}
            {purchaseItems.length > 0 && (
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="text-left py-2 px-3 text-sm font-medium">Product</th>
                      <th className="text-left py-2 px-3 text-sm font-medium">Unit Price</th>
                      <th className="text-left py-2 px-3 text-sm font-medium">Qty</th>
                      <th className="text-right py-2 px-3 text-sm font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchaseItems.map((item, index) => (
                      <tr key={index} className="border-t">
                        <td className="py-2 px-3">{item.product_name}</td>
                        <td className="py-2 px-3">
                          <Input
                            type="number"
                            step="0.01"
                            value={item.unit_price}
                            onChange={(e) => updateItemPrice(index, parseFloat(e.target.value) || 0)}
                            className="w-24 h-8"
                          />
                        </td>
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

            {/* Payment Status */}
            <div className="space-y-2">
              <Label>Payment Status</Label>
              <Select
                value={formData.payment_status}
                onValueChange={(value) => setFormData({ ...formData, payment_status: value })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="paid">Paid</SelectItem>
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
              Create Purchase Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Purchase Dialog */}
      <Dialog open={isViewDialogOpen} onOpenChange={setIsViewDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Purchase Details — {selectedPurchase?.purchase_order_number}</DialogTitle>
            <DialogDescription>Full breakdown of this purchase order.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-slate-500">Supplier:</span>
                <p className="font-medium">{selectedPurchase?.supplier_name || 'Unknown Supplier'}</p>
              </div>
              <div>
                <span className="text-slate-500">Date:</span>
                <p className="font-medium">{selectedPurchase && new Date(selectedPurchase.created_at).toLocaleString()}</p>
              </div>
              <div>
                <span className="text-slate-500">Payment Status:</span>
                <p className="font-medium capitalize">{selectedPurchase?.payment_status}</p>
              </div>
              <div>
                <span className="text-slate-500">Delivery Status:</span>
                <p className="font-medium capitalize">{selectedPurchase?.delivery_status}</p>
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
                  {selectedPurchase?.items?.map((item) => (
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
                <span>₹{Number(selectedPurchase?.total_amount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-red-600">
                <span>Discount:</span>
                <span>-₹{Number(selectedPurchase?.discount_amount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax:</span>
                <span>₹{Number(selectedPurchase?.tax_amount).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-lg font-bold pt-2 border-t">
                <span>Total:</span>
                <span>₹{Number(selectedPurchase?.net_amount).toFixed(2)}</span>
              </div>
            </div>

            {selectedPurchase?.notes && (
              <div className="text-sm">
                <span className="text-slate-500">Notes:</span>
                <p className="mt-1">{selectedPurchase.notes}</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* DELETE CONFIRMATION */}
      <AlertDialog open={deleteId !== null} onOpenChange={(open) => { if (!open) setDeleteId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Purchase Order?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the purchase order. Stock that was added by this purchase will not be reversed. This action cannot be undone.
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
