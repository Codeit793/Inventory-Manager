import { useEffect, useState } from 'react';
import {
  Package,
  AlertTriangle,
  ShoppingCart,
  DollarSign
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { dashboardAPI } from '@/lib/api';
import type { DashboardStats, SalesChartData, TopProduct, CategoryDistribution, LowStockAlert } from '@/types';

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

function StatCard({ title, value, subtitle, icon: Icon, trend }: {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ElementType;
  trend?: string;
}) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500">{title}</p>
            <h3 className="text-2xl font-bold mt-1">{value}</h3>
            {subtitle && <p className="text-sm text-slate-400 mt-1">{subtitle}</p>}
            {trend && <p className="text-xs text-emerald-600 mt-1">{trend}</p>}
          </div>
          <div className="w-12 h-12 bg-emerald-100 rounded-lg flex items-center justify-center">
            <Icon className="w-6 h-6 text-emerald-600" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [salesChart, setSalesChart] = useState<SalesChartData[]>([]);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [categoryDistribution, setCategoryDistribution] = useState<CategoryDistribution[]>([]);
  const [lowStock, setLowStock] = useState<LowStockAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartPeriod, setChartPeriod] = useState('7days');

  useEffect(() => {
    loadDashboardData();
  }, [chartPeriod]);

  async function loadDashboardData() {
    try {
      setLoading(true);
      const [statsRes, chartRes, topRes, catRes, lowStockRes] = await Promise.all([
        dashboardAPI.getStats(),
        dashboardAPI.getSalesChart(chartPeriod),
        dashboardAPI.getTopProducts(5),
        dashboardAPI.getCategoryDistribution(),
        dashboardAPI.getLowStock(),
      ]);

      setStats(statsRes.data);
      setSalesChart(chartRes.data);
      setTopProducts(topRes.data);
      setCategoryDistribution(catRes.data);
      setLowStock(lowStockRes.data.slice(0, 5));
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-slate-500 mt-1">Welcome back! Here's what's happening in your store.</p>
        </div>
        <Button onClick={loadDashboardData} variant="outline">
          Refresh Data
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Products"
          value={stats?.total_products || 0}
          subtitle={`${stats?.total_categories} categories`}
          icon={Package}
        />
        <StatCard
          title="Low Stock Alert"
          value={stats?.low_stock_products || 0}
          subtitle="Items need attention"
          icon={AlertTriangle}
        />
        <StatCard
          title="Today's Sales"
          value={`$${(stats?.today_sales.total || 0).toFixed(2)}`}
          subtitle={`${stats?.today_sales.count} orders`}
          icon={ShoppingCart}
        />
        <StatCard
          title="Inventory Value"
          value={`$${(stats?.inventory_value || 0).toFixed(2)}`}
          subtitle="Total investment"
          icon={DollarSign}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Sales Chart */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Sales Overview</CardTitle>
            <div className="flex gap-2">
              {['7days', '30days', '90days'].map((period) => (
                <Button
                  key={period}
                  variant={chartPeriod === period ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setChartPeriod(period)}
                >
                  {period === '7days' ? '7 Days' : period === '30days' ? '30 Days' : '90 Days'}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={salesChart}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                />
                <YAxis />
                <Tooltip 
                  formatter={(value: number) => [`$${value.toFixed(2)}`, 'Revenue']}
                  labelFormatter={(label) => new Date(label).toLocaleDateString()}
                />
                <Line 
                  type="monotone" 
                  dataKey="revenue" 
                  stroke="#10b981" 
                  strokeWidth={2}
                  dot={{ fill: '#10b981' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Top Products */}
        <Card>
          <CardHeader>
            <CardTitle>Top Selling Products</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={topProducts} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={120} tick={{ fontSize: 12 }} />
                <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} formatter={(value: number) => [value, 'Units Sold']} />
                <Bar dataKey="total_sold" fill="#3b82f6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Second Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Category Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Category Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={categoryDistribution.filter(c => c.product_count > 0)}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="product_count"
                  nameKey="category"
                >
                  {categoryDistribution.map((_entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-4 space-y-2">
              {categoryDistribution.filter(c => c.product_count > 0).map((cat, index) => (
                <div key={cat.category} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div 
                      className="w-3 h-3 rounded-full" 
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    <span className="truncate max-w-[120px]">{cat.category}</span>
                  </div>
                  <span className="font-medium">{cat.product_count}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Low Stock Alerts */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Low Stock Alerts
            </CardTitle>
            <Badge variant="secondary">{lowStock.length} items</Badge>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {lowStock.length === 0 ? (
                <p className="text-slate-500 text-center py-4">No low stock items</p>
              ) : (
                lowStock.map((item) => (
                  <div 
                    key={item.id} 
                    className={`flex items-center justify-between p-3 rounded-lg border ${
                      item.alert_level === 'out_of_stock' 
                        ? 'bg-red-50 border-red-200' 
                        : item.alert_level === 'critical'
                        ? 'bg-orange-50 border-orange-200'
                        : 'bg-amber-50 border-amber-200'
                    }`}
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{item.name}</span>
                        <Badge 
                          variant={
                            item.alert_level === 'out_of_stock' 
                              ? 'destructive' 
                              : item.alert_level === 'critical'
                              ? 'default'
                              : 'secondary'
                          }
                          className="text-xs"
                        >
                          {item.alert_level === 'out_of_stock' ? 'Out of Stock' : item.alert_level === 'critical' ? 'Critical' : 'Low'}
                        </Badge>
                      </div>
                      <p className="text-sm text-slate-500">{item.sku} • {item.category_name}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">{item.quantity} units</p>
                      <p className="text-sm text-slate-500">Min: {item.min_stock_level}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Transactions */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Inventory Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Product</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Type</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Quantity</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Previous</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">New</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Reference</th>
                  <th className="text-left py-3 px-4 font-medium text-slate-500">Date</th>
                </tr>
              </thead>
              <tbody>
                {stats?.recent_transactions.slice(0, 10).map((tx) => (
                  <tr key={tx.id} className="border-b hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div>
                        <p className="font-medium">{tx.product_name}</p>
                        <p className="text-sm text-slate-500">{tx.sku}</p>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <Badge 
                        variant={tx.type === 'in' ? 'default' : tx.type === 'out' ? 'destructive' : 'secondary'}
                        className={tx.type === 'in' ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100' : ''}
                      >
                        {tx.type === 'in' ? 'Stock In' : tx.type === 'out' ? 'Stock Out' : 'Adjustment'}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 font-medium">{tx.quantity}</td>
                    <td className="py-3 px-4 text-slate-500">{tx.previous_quantity}</td>
                    <td className="py-3 px-4 font-medium">{tx.new_quantity}</td>
                    <td className="py-3 px-4 text-slate-500">{tx.reference_type || '-'}</td>
                    <td className="py-3 px-4 text-slate-500">
                      {new Date(tx.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
