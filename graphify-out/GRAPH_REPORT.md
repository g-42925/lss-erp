# Graph Report - lss-erp  (2026-12-13)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 2224 nodes · 4790 edges · 142 communities (99 shown, 43 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 74 edges (avg confidence: 0.85)
- Token cost: 31,148 input · 29,696 output

## Graph Freshness
- Built from commit: `5c2dacd3`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Database Routes
- Financial Operations
- Inventory & Adjustments
- Finance Frontend
- Banking System
- Cash Sale & Invoices
- Purchases & Tax
- Order Management
- Cashflow Management
- Company & Payment
- COA & Quotations
- Debt Management
- Accounting & Journal
- Bank Account Management
- Order Processing
- Work Order Management
- Batch Management
- Debt & Admin
- Receiving & Inventory
- Customer & Supplier Management
- Service Invoice
- Asset Management
- Cash Management
- Product Sales
- Role & Permission Management
- Fix Scripts
- Authentication Management
- Goods Quotation
- Project Dependencies
- Contract Management
- Service Invoice
- Dev Dependencies
- Contract Creation
- Contract Editing
- Exit Management
- Adjustment Management
- Payroll Management
- Product Invoice
- Invoice Debugging
- TypeScript Config
- Dashboard Overview
- Bank Reporting
- Package Configuration
- Offline Purchase Sync
- Journal Reporting
- Remarks & Auditing
- Quotation Creation
- Quotation Editing
- Quotation List
- Purchase Approval
- Purchase Return
- Data Models
- Invoice Migration
- Inventory Receipt
- Purchase Operations
- COA Management
- Stock Reporting
- Contract Printing
- Tax Management
- Docker Compose
- Index & Sync
- Vendor Management
- COA Page
- Finance Purchase Return
- Log Management
- Profit & Loss
- Sales Items
- Receiving Log
- Contract Management
- Role Routes
- Invoice Logs
- Purchase Payment
- Sell Payment
- Predefined Settings
- Expiry Tracking
- Product Purchase
- OTP Generation
- Purchase Approval
- Application Layout
- Table Fix Script
- Unit Management
- Purchase Return Route
- Location Management
- Inventory Items
- Stock Management
- Clauses Notes
- User Management
- Allocation Management
- Category & Unit
- Contract List
- Quotation Printing
- Delivery Management
- Warehouse Management
- Inventory Availability
- Measure & Supplier
- Sales Catalog
- Refund Management
- Invoice Totals
- ESLint Config
- Invoice Check
- Inventory Management
- Usage Tracking
- Resource Allocation
- Service Categories
- File Upload & Proof
- PWA Configuration
- Prisma ORM
- Build Scripts
- Stock Deduction
- Receiving Inventory
- Online Status
- Mongoose Tests
- Testing & Routing
- Offline Mode
- Invoice Management
- Tax Invoice Modal
- HTTP Testing
- Database Tests
- Invoice Testing
- MongoDB Tests
- Raw Invoice Tests
- Raw Invoice Tests
- Raw Invoice Tests
- Availability
- Customer Management
- Product Management
- Shopping Cart
- Responsive Fix
- Error Handling
- API Constants
- Spreadsheet Import
- PostCSS Config
- PostCSS Config
- Regex Tests

## God Nodes (most connected - your core abstractions)
1. `connectToDatabase()` - 352 edges
2. `next` - 203 edges
3. `useAuth` - 184 edges
4. `mongoose` - 134 edges
5. `useFetch()` - 117 edges
6. `react` - 107 edges
7. `Purchases()` - 74 edges
8. `OrderContent()` - 45 edges
9. `Debt()` - 44 edges
10. `react-hook-form` - 38 edges

## Surprising Connections (you probably didn't know these)
- `GET()` --calls--> `connectToDatabase()`  [EXTRACTED]
  app/api/web/allocation/route.ts → lib/mongodb.js
- `POST()` --calls--> `connectToDatabase()`  [EXTRACTED]
  app/api/web/allocation/route.ts → lib/mongodb.js
- `PUT()` --calls--> `connectToDatabase()`  [EXTRACTED]
  app/api/web/allocation/route.ts → lib/mongodb.js
- `POST()` --calls--> `connectToDatabase()`  [EXTRACTED]
  app/api/web/assets/units/route.ts → lib/mongodb.js
- `PUT()` --calls--> `connectToDatabase()`  [EXTRACTED]
  app/api/web/assets/units/route.ts → lib/mongodb.js

## Import Cycles
- None detected.

## Communities (142 total, 43 thin omitted)

### Community 0 - "Database Routes"
Cohesion: 0.03
Nodes (93): GET(), PUT(), GET(), GET(), POST(), DELETE(), GET(), POST() (+85 more)

### Community 1 - "Financial Operations"
Cohesion: 0.05
Nodes (46): GET(), POST(), PUT(), POST(), PUT(), GET(), GET(), DELETE() (+38 more)

### Community 2 - "Inventory & Adjustments"
Cohesion: 0.05
Nodes (28): GET(), POST(), PUT(), PUT(), RemarkEntry, mongoose, mongoose, mongoose (+20 more)

### Community 3 - "Finance Frontend"
Cohesion: 0.11
Nodes (23): MONTH_OPTIONS, BANKS, FilterType, InvUsage, Failed, Failed, MenuPosition, MenuPosition (+15 more)

### Community 4 - "Banking System"
Cohesion: 0.06
Nodes (48): ApiResponse, BANK_OPTIONS, BankAccount, BankFields(), BasicInfo(), CashflowRef, Customer, DebtPaymentRef (+40 more)

### Community 5 - "Cash Sale & Invoices"
Cohesion: 0.07
Nodes (31): GET(), POST(), GET(), extractAccountNumberFromMethod(), GET(), isCashMethod(), PUT(), GET() (+23 more)

### Community 6 - "Purchases & Tax"
Cohesion: 0.07
Nodes (32): cleanProductName(), getUnitString(), Purchases(), addEditItemToDraft(), addItemToDraft(), addOfflineEditItem(), applyTaxSubmit(), calcAddItemsTotal() (+24 more)

### Community 7 - "Order Management"
Cohesion: 0.06
Nodes (24): BonFakturModal(), BonFakturModalProps, CompanyInfo, formatRp(), ReceiptContent(), OrderContent(), addToCart(), addUnvailable() (+16 more)

### Community 8 - "Cashflow Management"
Cohesion: 0.07
Nodes (31): BankAccount, CashflowReportPage(), fetchCashOutBalance(), getInitialModalData(), handlePrintSelected(), handleTransferSubmit(), onTransactionChange(), openEditModal() (+23 more)

### Community 9 - "Company & Payment"
Cohesion: 0.05
Nodes (23): GET(), POST(), GET(), allFeatures, GET(), GET(), GET(), PUT() (+15 more)

### Community 10 - "COA & Quotations"
Cohesion: 0.05
Nodes (26): GET(), DELETE(), GET(), PUT(), GET(), POST(), GET(), POST() (+18 more)

### Community 11 - "Debt Management"
Cohesion: 0.08
Nodes (29): Debt(), deleteLog(), deleteManualInvoice(), fetchAvailableBalance(), fetchDebts(), fetchManualInvoices(), getJakartaDateTime(), getLocalDateTime() (+21 more)

### Community 12 - "Accounting & Journal"
Cohesion: 0.06
Nodes (17): JournalPage(), Log(), Add(), ProductCatalog(), Add(), AddContent(), Packaging(), XList() (+9 more)

### Community 13 - "Bank Account Management"
Cohesion: 0.07
Nodes (16): BankAccounts(), Log(), Failed, Login(), Message(), Failed, Master(), Message() (+8 more)

### Community 14 - "Order Processing"
Cohesion: 0.06
Nodes (12): OrderPage(), OrderTabs(), buildDirectServiceOrderPayload(), Page(), ProductOrderView(), ServiceOrderView(), XOrderContent(), getOrderCustomerId() (+4 more)

### Community 15 - "Work Order Management"
Cohesion: 0.12
Nodes (29): WorkOrders(), discardPendingWorkOrder(), refreshPendingWorkOrders(), submit(), syncPendingNow(), uploadEmployeesCache(), bulkPutOfflineRows(), currentOfflineScope() (+21 more)

### Community 16 - "Batch Management"
Cohesion: 0.08
Nodes (12): Batches(), BatchesContent(), AssetsReport(), Failed, Receivable(), Failed, Receivable(), ParentMenu() (+4 more)

### Community 17 - "Debt & Admin"
Cohesion: 0.08
Nodes (20): DELETE(), GET(), PUT(), POST(), PATCH(), PUT(), POST(), PUT() (+12 more)

### Community 18 - "Receiving & Inventory"
Cohesion: 0.16
Nodes (29): AssetUnitInput, getConversionFactor(), getItems(), getProductName(), getRemaining(), getSaleUnit(), getUnit(), hasConversion() (+21 more)

### Community 19 - "Customer & Supplier Management"
Cohesion: 0.08
Nodes (11): Customers(), List(), Suppliers(), Delivery(), usePermission(), can(), canCreate(), canDelete() (+3 more)

### Community 20 - "Service Invoice"
Cohesion: 0.12
Nodes (25): createInvoice(), createS3Client(), CustomerData, GET(), getPphDeduction(), InvoiceStatus, isInitialInvoice(), jsonError() (+17 more)

### Community 21 - "Asset Management"
Cohesion: 0.10
Nodes (20): Asset, AssetCategory, AssetsPage(), addUnit(), formatInputDate(), getLocalDate(), handleAddAsset(), handleAddUnit() (+12 more)

### Community 22 - "Cash Management"
Cohesion: 0.11
Nodes (22): CashflowRef, DebtPaymentRef, emptySignatures(), fmtDate(), IDR(), InvoicePaymentRef, PurchasePaymentRef, Signatures (+14 more)

### Community 23 - "Product Sales"
Cohesion: 0.11
Nodes (21): firstOfMonthStr(), fmtDate(), fmtMoney(), ProductSellEntry, ProductSellReportPage(), toExcel(), SummaryCard(), todayStr() (+13 more)

### Community 24 - "Role & Permission Management"
Cohesion: 0.10
Nodes (18): EditRoleForm, Feature, FeatureGroup, PermissionCheckbox(), PermissionGroup(), PermissionPanel(), PERMISSIONS, RoleData (+10 more)

### Community 25 - "Fix Scripts"
Cohesion: 0.08
Nodes (16): content, regexAddFields, content, code, content, fs, r1, regex10 (+8 more)

### Community 26 - "Authentication Management"
Cohesion: 0.14
Nodes (20): POST(), POST(), POST(), POST(), unauthorized(), attachSessionCookie(), clearSessionCookie(), createSessionToken() (+12 more)

### Community 27 - "Goods Quotation"
Cohesion: 0.11
Nodes (18): calcItemSubtotal(), calcTotals(), Catalog, GoodsQuotation, GoodsQuotationContent(), addVariantToItems(), fetchVariants(), handleSubmit() (+10 more)

### Community 28 - "Project Dependencies"
Cohesion: 0.09
Nodes (23): dependencies, crypto-js@^4.2.0, dexie@^4.4.7, @hugeicons/core-free-icons@^4.1.2, @hugeicons/react@^1.1.6, mongoose@^9.0.0, next@16.0.7, react@19.2.0 (+15 more)

### Community 29 - "Contract Management"
Cohesion: 0.13
Nodes (10): Article, ClausePoint, cloneClausePoints(), CopyContractModal(), addArticle(), addClausePoint(), CopyContractModalProps, defaultArticle() (+2 more)

### Community 31 - "Dev Dependencies"
Cohesion: 0.09
Nodes (21): devDependencies, daisyui@^5.5.13, prisma@^7.1.0, tailwindcss@^4.1.17, @tailwindcss/postcss@^4.1.17, @types/crypto-js@^4.2.2, @types/mongoose@^5.11.96, @types/node@^20 (+13 more)

### Community 32 - "Contract Creation"
Cohesion: 0.12
Nodes (8): Article, ClausePoint, CreateContract(), CreateContractContent(), addArticle(), addClausePoint(), defaultArticle(), defaultClausePoint()

### Community 33 - "Contract Editing"
Cohesion: 0.13
Nodes (9): Article, ClausePoint, defaultArticle(), defaultClausePoint(), EditContract(), EditContractContent(), addArticle(), addClausePoint() (+1 more)

### Community 34 - "Exit Management"
Cohesion: 0.16
Nodes (17): ExitEntry, ExitItemsPage(), handleEditSubmit(), handleFilter(), handleStoreBackSubmit(), handleSubmit(), handleWarehouseChange(), loadAll() (+9 more)

### Community 35 - "Adjustment Management"
Cohesion: 0.16
Nodes (17): AdjustEntry, AdjustmentsPage(), handleEditSubmit(), handleFilter(), handleStoreBackSubmit(), handleSubmit(), handleWarehouseChange(), loadAll() (+9 more)

### Community 36 - "Payroll Management"
Cohesion: 0.17
Nodes (14): BatchPaymentModal, Employee, EmployeeDetailModal, formatRp(), genderLabel(), InfoRow(), Month, PayrollData (+6 more)

### Community 37 - "Product Invoice"
Cohesion: 0.16
Nodes (9): Page(), ProductInvoiceView(), countDiscount(), countTotal(), getInvoiceItemAmount(), getInvoiceProduct(), getInvoiceSubtotal(), getInvoiceTaxes() (+1 more)

### Community 38 - "Invoice Debugging"
Cohesion: 0.11
Nodes (3): mongoose, mongoose, mongoose

### Community 39 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 40 - "Dashboard Overview"
Cohesion: 0.16
Nodes (14): AlertCard(), DashboardData, DashboardPage(), fmtDate(), IDR(), KpiCard(), LowStock, MonthlyPoint (+6 more)

### Community 41 - "Bank Reporting"
Cohesion: 0.18
Nodes (11): BankReport(), getFilteredLogs(), getFilteredTotals(), toExcel(), IDR(), PrintContent(), PrintGoodsQuotation(), TAX_LABEL (+3 more)

### Community 42 - "Package Configuration"
Cohesion: 0.11
Nodes (17): format@^0.2.2, formidable@^3.5.4, postcss@^8.5.6, @radix-ui/react-dialog@^1.1.16, react-select@^5.10.2, uuid@^13.0.0, zustand@^5.0.9, name (+9 more)

### Community 43 - "Offline Purchase Sync"
Cohesion: 0.21
Nodes (16): deleteOfflinePurchaseRecord(), listOfflinePurchases(), putOfflinePurchase(), ensureDraftIdempotencyKey(), generateFallbackTmpPoNumber(), isRetryableStatus(), markFailure(), parseJsonResponse() (+8 more)

### Community 44 - "Journal Reporting"
Cohesion: 0.20
Nodes (15): BankAccount, buildJournalEntry(), CashflowTransaction, CoaInfo, GeneralJournalReportPage(), exportActiveTabToExcel(), exportAllJournalsToExcel(), getFullDateTime() (+7 more)

### Community 45 - "Remarks & Auditing"
Cohesion: 0.21
Nodes (14): AuditRow(), DetailDrawer(), firstOfMonthStr(), fmtDate(), fmtDateTime(), InfoBox(), RemarkEntry, RemarkReportPage() (+6 more)

### Community 48 - "Quotation List"
Cohesion: 0.17
Nodes (9): QuotationList(), QuotationListContent(), fetchQuotations(), handleCopySubmit(), handleDelete(), handleLock(), handleResetFilter(), handleSearch() (+1 more)

### Community 49 - "Purchase Approval"
Cohesion: 0.18
Nodes (14): approve(), calcEditItemsTotal(), canCancelOrderedPo(), cancelPendingOp(), cancelPo(), editLinkSubmit(), editSubmit(), loadPendingOps() (+6 more)

### Community 50 - "Purchase Return"
Cohesion: 0.15
Nodes (9): Batch, IDR(), Purchase, PurchaseReturn, PurchaseReturnPage(), REASON_LABELS, STATUS_BADGE, STATUS_LABEL (+1 more)

### Community 51 - "Data Models"
Cohesion: 0.17
Nodes (6): InvUsageSchema, mongoose, run(), mongoose, run(), mongoose

### Community 52 - "Invoice Migration"
Cohesion: 0.14
Nodes (9): __dirname, __filename, Invoice, invoiceSchema, ServiceOrder, serviceOrderSchema, __dirname, __filename (+1 more)

### Community 53 - "Inventory Receipt"
Cohesion: 0.16
Nodes (6): PUT(), GET(), POST(), GET(), InvItemSchema, InvLogSchema

### Community 54 - "Purchase Operations"
Cohesion: 0.22
Nodes (13): putOfflinePurchaseOp(), markFailure(), newOpId(), OP_LABEL, postOperation(), PURCHASE_OP_ENDPOINT, PurchaseOpInput, purchaseOpLabel() (+5 more)

### Community 55 - "COA Management"
Cohesion: 0.21
Nodes (9): GET(), getCoasWithCashflowCount(), POST(), PUT(), GET(), POST(), coaSchema, journalLineSchema (+1 more)

### Community 56 - "Stock Reporting"
Cohesion: 0.23
Nodes (11): firstOfMonthStr(), fmtDate(), fmtNum(), ProductInfo, ProductMin, StockReportDailyEntry, StockReportPage(), toExcel() (+3 more)

### Community 57 - "Contract Printing"
Cohesion: 0.26
Nodes (11): A4Page(), Article, ClausePoint, ClausePointBlock(), ContractFooter(), ContractHeader(), formatFullDate(), formatMonthYear() (+3 more)

### Community 58 - "Tax Management"
Cohesion: 0.18
Nodes (5): Taxes(), TaxFormData, TaxItem, TaxModal(), TaxModalProps

### Community 59 - "Docker Compose"
Cohesion: 0.17
Nodes (11): command, container_name, image, ports, restart, volumes, working_dir, services (+3 more)

### Community 60 - "Index & Sync"
Cohesion: 0.35
Nodes (11): applyResults(), buildWorkOrderFormData(), openDatabase(), readDrafts(), syncAllDrafts(), syncEverything(), syncPurchaseOps(), syncWorkOrders() (+3 more)

### Community 62 - "COA Page"
Cohesion: 0.20
Nodes (3): CoaPage(), generateNextAccountCode(), openCreateModal()

### Community 63 - "Finance Purchase Return"
Cohesion: 0.22
Nodes (8): FILTER_TABS, FinancePurchaseReturnPage(), handleApprove(), IDR(), PurchaseReturn, REASON_LABELS, STATUS_BADGE, STATUS_LABEL

### Community 64 - "Log Management"
Cohesion: 0.20
Nodes (5): CreateLogForm, IDR(), InvItem, InvLog, InvLogsPage()

### Community 65 - "Profit & Loss"
Cohesion: 0.29
Nodes (7): fmtMoney(), ProfitLossEntry, ProfitLossReportPage(), toExcel(), startOfYearStr(), SummaryCard(), thisMonthStr()

### Community 67 - "Receiving Log"
Cohesion: 0.31
Nodes (11): ReceivingLogContent(), formatUnitValue(), getItemName(), getItemUnit(), handleClearSoFilter(), handleEditSubmit(), handleTabChange(), isObjectId() (+3 more)

### Community 68 - "Contract Management"
Cohesion: 0.20
Nodes (7): DELETE(), GET(), PUT(), GET(), POST(), ROMAN_MONTHS, contractSchema

### Community 69 - "Role Routes"
Cohesion: 0.20
Nodes (7): DELETE(), GET(), POST(), PUT(), AssignmentSchema, main(), mongoose

### Community 70 - "Invoice Logs"
Cohesion: 0.22
Nodes (4): FinanceInvLogsPage(), IDR(), InvItem, InvLog

### Community 71 - "Purchase Payment"
Cohesion: 0.33
Nodes (9): firstOfMonthStr(), fmt(), fmtDateOnly(), PaymentRow, PurchasePaymentReportPage(), handleRun(), runReport(), toExcel() (+1 more)

### Community 72 - "Sell Payment"
Cohesion: 0.33
Nodes (9): firstOfMonthStr(), fmt(), fmtDateOnly(), PaymentRow, SellPaymentReportPage(), handleRun(), runReport(), toExcel() (+1 more)

### Community 73 - "Predefined Settings"
Cohesion: 0.24
Nodes (7): categories, initialForm, Unit, UnitManager(), fetchUnits(), handleReset(), handleSubmit()

### Community 74 - "Expiry Tracking"
Cohesion: 0.33
Nodes (8): endOfYearStr(), ExpiryReportEntry, ExpiryReportPage(), isActuallyExpired(), toExcel(), firstOfMonthStr(), fmtDate(), SummaryCard()

### Community 75 - "Product Purchase"
Cohesion: 0.33
Nodes (8): firstOfMonthStr(), fmtDate(), fmtMoney(), ProductPurchaseEntry, ProductPurchaseReportPage(), toExcel(), SummaryCard(), todayStr()

### Community 76 - "OTP Generation"
Cohesion: 0.28
Nodes (6): POST(), Otp(), @react-email/components@^1.0.12, resend@^6.34.1, @react-email/components, resend

### Community 77 - "Purchase Approval"
Cohesion: 0.36
Nodes (8): PurchasesApproval(), approve(), approveAll(), _edit(), editSubmit(), fAsset(), reject(), updatePurchase()

### Community 78 - "Application Layout"
Cohesion: 0.28
Nodes (6): geistMono, geistSans, metadata, RootLayout(), viewport, PWAInstaller()

### Community 80 - "Unit Management"
Cohesion: 0.25
Nodes (6): conditions, POST(), PUT(), statuses, AssetSchema, AssetUnitSchema

### Community 81 - "Purchase Return Route"
Cohesion: 0.46
Nodes (6): err(), GET(), ok(), POST(), PUT(), PurchaseReturnSchema

### Community 84 - "Stock Management"
Cohesion: 0.25
Nodes (4): Product, Stock(), StockItem, Warehouse

### Community 85 - "Clauses Notes"
Cohesion: 0.25
Nodes (6): ClausesNoteField(), ClausesNoteFieldProps, syncClausesNoteCustomer(), handleCustomerChange(), handleCustomerChange(), handleCustomerChange()

### Community 87 - "Allocation Management"
Cohesion: 0.29
Nodes (4): GET(), POST(), PUT(), allocationSchema

### Community 89 - "Contract List"
Cohesion: 0.43
Nodes (6): ContractList(), ContractListContent(), fetchContracts(), handleDelete(), handleResetFilter(), handleSearch()

### Community 90 - "Quotation Printing"
Cohesion: 0.48
Nodes (5): A4Page(), LetterheadFooter(), LetterheadHeader(), PrintQuotation(), Watermark()

### Community 91 - "Delivery Management"
Cohesion: 0.38
Nodes (4): Delivery(), fetchDeliveries(), submit(), submitEdit()

### Community 92 - "Warehouse Management"
Cohesion: 0.33
Nodes (3): WarehouseNew(), fetchWarehouses(), submit()

### Community 93 - "Inventory Availability"
Cohesion: 0.40
Nodes (5): AvailabilityPage(), handleRun(), runReport(), AvailabilityRow, Warehouse

### Community 95 - "Sales Catalog"
Cohesion: 0.33
Nodes (5): Catalog, CatalogFormData, PredefinedUnit, Variant, VariantFormData

### Community 96 - "Refund Management"
Cohesion: 0.40
Nodes (3): RefundLog(), closeModal(), handleProcess()

### Community 97 - "Invoice Totals"
Cohesion: 0.33
Nodes (4): fTotal(), getInvoiceTaxes(), hasPpnTax(), invoiceAmount()

### Community 98 - "ESLint Config"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^9, eslint-config-next@16.0.7, eslint, eslint-config-next

### Community 99 - "Invoice Check"
Cohesion: 0.33
Nodes (4): __dirname, __filename, Invoice, invoiceSchema

### Community 100 - "Inventory Management"
Cohesion: 0.40
Nodes (4): InvItem, ItemForm, selectStyles, Unit

### Community 101 - "Usage Tracking"
Cohesion: 0.60
Nodes (4): InvUsagePage(), closeEdit(), fetchUsage(), handleUpdate()

### Community 104 - "File Upload & Proof"
Cohesion: 0.60
Nodes (4): PphProofModal(), handleClose(), handleDelete(), handleUpload()

### Community 105 - "PWA Configuration"
Cohesion: 0.40
Nodes (4): nextConfig, withPWA, @ducanh2912/next-pwa@^10.2.9, @ducanh2912/next-pwa

### Community 106 - "Prisma ORM"
Cohesion: 0.40
Nodes (3): @prisma/client@^7.1.0, prisma, @prisma/client

### Community 107 - "Build Scripts"
Cohesion: 0.40
Nodes (5): scripts, build, dev, lint, start

### Community 109 - "Receiving Inventory"
Cohesion: 0.50
Nodes (3): Product, ReceivingLogItem, Unit

### Community 110 - "Online Status"
Cohesion: 0.83
Nodes (3): getSnapshot(), subscribe(), useOnlineStatus()

### Community 111 - "Mongoose Tests"
Cohesion: 0.50
Nodes (3): doc, Model, schema

### Community 115 - "Tax Invoice Modal"
Cohesion: 1.00
Nodes (3): TaxInvoiceModal(), handleClose(), handleSubmit()

## Knowledge Gaps
- **43 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Finance Frontend` to `Database Routes`, `Financial Operations`, `Inventory & Adjustments`, `Cash Sale & Invoices`, `Permission Check`, `Company & Payment`, `COA & Quotations`, `Accounting & Journal`, `Bank Account Management`, `Order Processing`, `Work Order Management`, `Batch Management`, `Debt & Admin`, `Receiving & Inventory`, `Service Invoice`, `Asset Management`, `Product Sales`, `Role & Permission Management`, `Authentication Management`, `Goods Quotation`, `Project Dependencies`, `Contract Creation`, `Contract Editing`, `Exit Management`, `Adjustment Management`, `Dashboard Overview`, `Bank Reporting`, `Package Configuration`, `Remarks & Auditing`, `Purchase Return`, `Inventory Receipt`, `COA Management`, `Stock Reporting`, `Contract Printing`, `Tax Management`, `Log Management`, `Profit & Loss`, `Contract Management`, `Role Routes`, `Invoice Logs`, `Purchase Payment`, `Sell Payment`, `Expiry Tracking`, `Product Purchase`, `OTP Generation`, `Application Layout`, `Unit Management`, `Purchase Return Route`, `Stock Management`, `Allocation Management`, `Quotation Printing`, `Inventory Availability`, `Sales Catalog`, `Inventory Management`, `PWA Configuration`, `Receiving Inventory`, `Testing & Routing`, `Offline Mode`, `About Page`, `Voucher Page`, `Manifest`?**
  _High betweenness centrality (0.380) - this node is a cross-community bridge._
- **Should `Database Routes` be split into smaller, more focused modules?**
  _Cohesion score 0.027488961686369464 - nodes in this community are weakly interconnected._
- **Why does `useAuth` connect `Accounting & Journal` to `Finance Frontend`, `Banking System`, `Purchases & Tax`, `Order Management`, `Cashflow Management`, `Debt Management`, `Bank Account Management`, `Order Processing`, `Work Order Management`, `Batch Management`, `Receiving & Inventory`, `Customer & Supplier Management`, `Asset Management`, `Cash Management`, `Product Sales`, `Role & Permission Management`, `Goods Quotation`, `Service Invoice`, `Contract Creation`, `Contract Editing`, `Exit Management`, `Adjustment Management`, `Payroll Management`, `Product Invoice`, `Dashboard Overview`, `Bank Reporting`, `Journal Reporting`, `Remarks & Auditing`, `Quotation Creation`, `Quotation Editing`, `Quotation List`, `Purchase Return`, `Stock Reporting`, `Contract Printing`, `Tax Management`, `Vendor Management`, `COA Page`, `Finance Purchase Return`, `Log Management`, `Profit & Loss`, `Sales Items`, `Receiving Log`, `Invoice Logs`, `Purchase Payment`, `Sell Payment`, `Expiry Tracking`, `Product Purchase`, `Purchase Approval`, `Location Management`, `Inventory Items`, `Stock Management`, `User Management`, `Category & Unit`, `Contract List`, `Quotation Printing`, `Delivery Management`, `Warehouse Management`, `Inventory Availability`, `Measure & Supplier`, `Sales Catalog`, `Refund Management`, `Inventory Management`, `Usage Tracking`, `Resource Allocation`, `Service Categories`, `Receiving Inventory`?**
  _High betweenness centrality (0.314) - this node is a cross-community bridge._
- **Should `Financial Operations` be split into smaller, more focused modules?**
  _Cohesion score 0.048513302034428794 - nodes in this community are weakly interconnected._
- **Why does `mongoose` connect `Inventory & Adjustments` to `Database Routes`, `Financial Operations`, `Cash Sale & Invoices`, `Company & Payment`, `COA & Quotations`, `Debt & Admin`, `Service Invoice`, `Project Dependencies`, `Invoice Debugging`, `Package Configuration`, `Data Models`, `Invoice Migration`, `Inventory Receipt`, `COA Management`, `Contract Management`, `Role Routes`, `Unit Management`, `Purchase Return Route`, `Allocation Management`, `Invoice Check`, `Mongoose Tests`, `Testing & Routing`, `Database Tests`, `Invoice Testing`, `MongoDB Tests`?**
  _High betweenness centrality (0.083) - this node is a cross-community bridge._
- **Should `Inventory & Adjustments` be split into smaller, more focused modules?**
  _Cohesion score 0.05472837022132797 - nodes in this community are weakly interconnected._
- **Should `Finance Frontend` be split into smaller, more focused modules?**
  _Cohesion score 0.11153846153846154 - nodes in this community are weakly interconnected._