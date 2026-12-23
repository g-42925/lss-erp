export interface FeatureDef {
  group: string
  name: string
  link: string
  isSuperAdminOnly?: boolean
}

const SUPERADMIN_LINKS = new Set([
  "/users",
  "/roles",
  "/users/features",
  "/access",
  "/products/location",
])

export const FEATURE_CATALOG: FeatureDef[] = [
  // User Management
  { group: "User Management", name: "Users", link: "/users", isSuperAdminOnly: true },
  { group: "User Management", name: "Roles", link: "/roles", isSuperAdminOnly: true },
  { group: "User Management", name: "Feature Access", link: "/users/features", isSuperAdminOnly: true },
  { group: "User Management", name: "Akses", link: "/access", isSuperAdminOnly: true },
  { group: "User Management", name: "Location", link: "/products/location", isSuperAdminOnly: true },
  // Contacts
  { group: "Contacts", name: "Customers", link: "/customers" },
  { group: "Contacts", name: "Vendor", link: "/vendor" },
  { group: "Contacts", name: "Suppliers", link: "/suppliers" },
  // Product
  { group: "Product", name: "Catalog", link: "/products/catalog" },
  { group: "Product", name: "New", link: "/products/add/good" },
  { group: "Product", name: "UoM", link: "/products/packaging" },
  { group: "Product", name: "List", link: "/products/list" },
  // Warehouse
  { group: "Warehouse", name: "Exit", link: "/inventory/exit" },
  { group: "Warehouse", name: "Adjust", link: "/warehouse/adjust" },
  { group: "Warehouse", name: "Stock", link: "/warehouse/availability" },
  { group: "Warehouse", name: "Shipping", link: "/warehouse/movement" },
  { group: "Warehouse", name: "Shipping Log", link: "/warehouse/log" },
  { group: "Warehouse", name: "New", link: "/warehouse/new" },
  { group: "Warehouse", name: "Receiving", link: "/warehouse/receiving" },
  { group: "Warehouse", name: "Receiving Log", link: "/warehouse/rlog" },
  { group: "Warehouse", name: "Stock Alerts", link: "/warehouse/alerts" },
  // Inventory
  { group: "Inventory", name: "Items", link: "/inventory/items" },
  { group: "Inventory", name: "Usage Logs", link: "/inventory/usage" },
  { group: "Inventory", name: "Batch Management", link: "/batches" },
  { group: "Inventory", name: "Config", link: "/predefined" },
  // Purchases
  { group: "Purchases", name: "Requisition", link: "/purchases" },
  { group: "Purchases", name: "Purchase Return", link: "/purchases/purchase-return" },
  // Sales
  { group: "Sales", name: "Items", link: "/sales/items" },
  { group: "Sales", name: "Service", link: "/sales/service" },
  { group: "Sales", name: "Quotation Barang", link: "/sales/goods-quotation" },
  { group: "Sales", name: "Order", link: "/sales/order" },
  { group: "Sales", name: "Refund Log", link: "/sales/refund" },
  { group: "Sales", name: "Invoice", link: "/sales/invoice" },
  { group: "Sales", name: "Quotation", link: "/sales/quotation" },
  { group: "Sales", name: "Contracts", link: "/sales/contract" },
  // Finance
  { group: "Finance", name: "Purchases Approval", link: "/finance/purchases" },
  { group: "Finance", name: "Purchase Return Approval", link: "/finance/purchase-return" },
  { group: "Finance", name: "Debts", link: "/finance/debt" },
  { group: "Finance", name: "Bank Accounts", link: "/finance/bank-accounts" },
  { group: "Finance", name: "Voucher", link: "/finance/voucher" },
  { group: "Finance", name: "Voucher Cash", link: "/finance/voucher/cash" },
  { group: "Finance", name: "Voucher Bank", link: "/finance/voucher/bank" },
  { group: "Finance", name: "Finance Log", link: "/finance/log" },
  { group: "Finance", name: "Service Log", link: "/finance/svc-log" },
  { group: "Finance", name: "Inventory Logs", link: "/finance/inv-logs" },
  // Accounting
  { group: "Accounting", name: "General Journal", link: "/finance/accounting/journal" },
  { group: "Accounting", name: "Master COA", link: "/finance/accounting/coa" },
  { group: "Accounting", name: "Assets Summary", link: "/finance/accounting/coa/assets" },
  // Payroll / HMR
  { group: "HMR", name: "Payroll", link: "/payroll" },
  // Asset
  { group: "Asset", name: "Asset Perusahaan", link: "/assets" },
  // Master Data
  { group: "Master Data", name: "Master Data Config", link: "/master" },
  { group: "Master Data", name: "Taxes", link: "/sales/taxes" },
  // Report
  { group: "Report", name: "Cashflow", link: "/dashboard/finance/cashflow" },
  { group: "Report", name: "General Journal", link: "/reports/journal" },
  { group: "Report", name: "Bank Report", link: "/reports/bank-report" },
  { group: "Report", name: "Profit & Loss", link: "/reports/profit-loss" },
  { group: "Report", name: "Tax Report", link: "/reports/tax" },
  { group: "Report", name: "Product Sales", link: "/reports/product-sell" },
  { group: "Report", name: "Product Purchases", link: "/reports/product-purchase" },
  { group: "Report", name: "Sell Payment", link: "/finance/report/sell-payment" },
  { group: "Report", name: "Purchase Payment", link: "/finance/report/purchase-payment" },
  { group: "Report", name: "Stock Report", link: "/reports/stock-report" },
  { group: "Report", name: "Remark Report", link: "/reports/remarks" },
  { group: "Report", name: "Expiry Report", link: "/reports/expiry" },
  { group: "Report", name: "Work Orders", link: "/work-orders" },
]

export const ALL_FEATURE_LINKS: string[] = Array.from(
  new Set([...FEATURE_CATALOG.map((f) => f.link), ...SUPERADMIN_LINKS])
)

/**
 * URL lama yang sudah digabung ke URL sidebar saat ini.
 * Dipakai untuk memindahkan konfigurasi dan assignment role ke URL baru.
 */
export const LEGACY_LINK_ALIASES: Record<string, string> = {
  "/sales/p-invoice": "/sales/invoice",
  "/sales/svc-invoice": "/sales/invoice",
}

export function normalizeFeatureLink(link: string): string {
  return LEGACY_LINK_ALIASES[link] ?? link
}

/**
 * Links yang selalu hanya untuk superadmin, terlepas dari konfigurasi database.
 */
export function isAlwaysSuperAdminLink(link: string): boolean {
  return SUPERADMIN_LINKS.has(link)
}

export function isSuperAdminOnlyFeature(
  link: string,
  flagFromDb?: boolean
): boolean {
  return isAlwaysSuperAdminLink(link) || flagFromDb === true
}
