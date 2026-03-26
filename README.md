# GroceryShop Inventory Manager

A **frontend-only** inventory management application for grocery shops. All data is stored locally in your browser using localStorage - no backend server required!

## 🎉 Live Demo
https://ksixyxetksczo.ok.kimi.link

## ✨ Features

### Dashboard
- Sales overview with interactive charts
- Low stock alerts
- Key metrics (total products, inventory value, today's sales)
- Recent inventory transactions

### Products Management
- Add, edit, delete products
- SKU and barcode support
- Set purchase and selling prices
- Track stock quantities
- Set min/max stock levels
- Categorize products
- Search and filter products

### Categories
- Create and manage product categories
- View product count per category
- Organize products effectively

### Inventory Management
- **Adjust Stock**: Add stock, remove stock, or set to specific value
- **View History**: See all stock movements for each product
- **Low Stock Alerts**: Visual alerts for products running low
- **Stock Status**: Good, Low, Critical, or Out of Stock indicators

### Sales
- Create sales orders
- Automatic stock deduction
- Add discounts and tax
- Multiple payment methods (Cash, Card, Transfer)
- View sale details and history
- Delete sales (with automatic stock reversal)

### Purchases
- Create purchase orders
- Automatic stock addition
- Track supplier information
- Update payment and delivery status
- View purchase details
- Delete purchases (with automatic stock reversal)

## 🚀 How to Run

### Option 1: Live Demo (No Setup Required)
Simply visit: https://ksixyxetksczo.ok.kimi.link

### Option 2: Run Locally
```bash
cd /mnt/okcomputer/output/app
npm install
npm run dev
```
Then open http://localhost:5173

## 💾 Data Storage

All data is stored in your browser's **localStorage**:
- Products
- Categories
- Sales
- Purchases
- Inventory transactions

**Note**: Data persists across browser sessions but is specific to each browser/device. Clearing browser data will reset the application.

### Default Data
The app comes pre-loaded with:
- 10 categories (Fruits & Vegetables, Dairy & Eggs, Meat & Seafood, etc.)
- 10 sample products with initial stock levels

## 📱 Screenshots

The application features:
- Modern, responsive design
- Dark sidebar navigation
- Interactive charts (Recharts)
- Card-based layouts
- Mobile-friendly interface

## 🛠️ Tech Stack

- **Frontend**: React 19 + TypeScript + Vite
- **Styling**: Tailwind CSS + shadcn/ui components
- **Charts**: Recharts
- **Icons**: Lucide React
- **State**: localStorage (no backend needed!)

## 📂 Project Structure

```
src/
├── components/       # Reusable UI components
├── pages/           # Main page components
│   ├── Dashboard.tsx
│   ├── Products.tsx
│   ├── Categories.tsx
│   ├── Inventory.tsx
│   ├── Sales.tsx
│   └── Purchases.tsx
├── lib/
│   ├── localDB.ts   # localStorage database layer
│   └── api.ts       # API interface (uses localDB)
├── types/           # TypeScript type definitions
└── App.tsx          # Main app with routing
```

## 🔑 Key Features for Inventory Management

### 1. Stock Adjustment
Go to **Inventory** page → Click "Adjust" button on any product:
- **Stock In**: Add quantity to existing stock
- **Stock Out**: Remove quantity from stock
- **Set**: Set stock to a specific value
- Add notes for tracking purposes

### 2. Low Stock Alerts
- Dashboard shows low stock alerts
- Inventory page highlights products needing attention
- Visual badges: Good (green), Low (amber), Critical (red), Out of Stock (red)

### 3. Transaction History
- Every stock change is logged
- View complete history per product
- Track sales, purchases, and manual adjustments

### 4. Sales & Purchase Integration
- Creating a sale automatically deducts stock
- Creating a purchase automatically adds stock
- Deleting reverses the stock changes

## 📝 License

MIT
