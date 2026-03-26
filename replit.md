# GroceryShop Manager

A full-stack grocery inventory management web application.

## Architecture

- **Frontend**: React + Vite + TypeScript, served via Express in dev mode
- **Backend**: Express (TypeScript) with PostgreSQL via `pg`
- **Routing**: `wouter` (client-side)
- **UI**: shadcn/ui components + Tailwind CSS (emerald/slate palette)
- **Charts**: Recharts
- **Database**: Replit-hosted PostgreSQL (no localStorage; all data persists server-side)

## Features

- **Dashboard** — KPI cards, sales chart (7/30/90 day), top products, category distribution, low-stock alerts
- **Products** — Full CRUD with searchable category combobox, SKU, barcode, pricing, stock levels, supplier, expiry date
- **Categories** — CRUD for product categories
- **Inventory** — Stock adjustment (in/out/set), transaction history per product
- **Sales** — Invoice-numbered sales with searchable product picker, line items, discounts/tax, payment methods
- **Purchases** — PO-numbered purchase orders, supplier info, delivery/payment status tracking

## Database Schema (PostgreSQL)

Tables:
- `categories` — Product categories
- `products` — Products with stock levels, pricing, SKU, barcode, supplier
- `sales` + `sale_items` — Sale invoices and line items (cascading delete)
- `purchases` + `purchase_items` — Purchase orders and line items (cascading delete)
- `inventory_transactions` — Full audit trail of all stock movements

All inventory changes (sales, purchases, manual adjustments) are recorded as transactions and update product quantities atomically using database transactions with ROLLBACK support.

## Key Files

| File | Purpose |
|---|---|
| `server/db.ts` | PostgreSQL connection pool |
| `server/storage.ts` | All database CRUD operations |
| `server/routes.ts` | REST API endpoints (`/api/*`) |
| `client/src/lib/api.ts` | Frontend HTTP API client |
| `client/src/pages/` | All 6 page components |
| `client/src/components/ui/combobox.tsx` | Reusable searchable dropdown (cmdk) |
| `client/src/components/Layout.tsx` | Sidebar navigation |

## Running

The `Start application` workflow runs `npm run dev` which starts the Express server on port 5000, serving both the API and the Vite-built frontend.
