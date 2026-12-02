import Invoice from "@/models/Invoice";

export function formatInvoiceSequence(value: number): string {
  return String(value).padStart(4, "0");
}

export function buildInvoiceNumber(
  invoiceCode: string,
  count: number,
  date: Date
): string {
  const year = String(date.getFullYear()).slice(-2);
  const month = String(date.getMonth() + 1).padStart(2, "0");

  return `${invoiceCode}${year}${month}${formatInvoiceSequence(count + 1)}`;
}

export function getInvoiceMonthRange(date: Date = new Date()): {
  issueDate: Date;
  startOfMonth: Date;
  startOfNextMonth: Date;
} {
  const issueDate = Number.isNaN(date.getTime()) ? new Date() : date;

  const startOfMonth = new Date(
    issueDate.getFullYear(),
    issueDate.getMonth(),
    1
  );
  const startOfNextMonth = new Date(
    issueDate.getFullYear(),
    issueDate.getMonth() + 1,
    1
  );

  return { issueDate, startOfMonth, startOfNextMonth };
}

export function formatInvoicePeriod(date: Date): string {
  const issueDate = Number.isNaN(date.getTime()) ? new Date() : date;
  return issueDate.toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });
}

/**
 * Find an existing non-void invoice for the same salesOrderNumber / salesOrderId
 * within the same month and year as `date`.
 */
export async function findInvoiceInPeriod({
  companyId,
  salesOrderNumber,
  salesOrderId,
  date,
  excludeInvoiceId,
}: {
  companyId?: unknown;
  salesOrderNumber?: string | null;
  salesOrderId?: unknown;
  date: Date;
  excludeInvoiceId?: unknown;
}) {
  const matchOr: Record<string, unknown>[] = [];
  if (salesOrderNumber) {
    matchOr.push({ salesOrderNumber });
  }
  if (salesOrderId) {
    matchOr.push({ salesOrderId });
  }
  if (matchOr.length === 0) return null;

  const { issueDate, startOfMonth, startOfNextMonth } =
    getInvoiceMonthRange(date);

  const query: Record<string, unknown> = {
    $or: matchOr,
    invoiceType: { $ne: "vendor_manual" },
    void: { $ne: true },
    date: {
      $gte: startOfMonth,
      $lt: startOfNextMonth,
    },
  };

  if (companyId) {
    query.companyId = companyId;
  }
  if (excludeInvoiceId) {
    query._id = { $ne: excludeInvoiceId };
  }

  const existing = (await Invoice.findOne(query)
    .select("_id invoiceNumber salesOrderNumber date status")
    .lean()) as {
    _id: unknown;
    invoiceNumber: string;
    salesOrderNumber?: string;
    date: Date;
    status: string;
  } | null;

  return existing ? { existing, issueDate } : null;
}

/**
 * Generate an invoice number based on the month and year of the invoice's issue date.
 * Counts existing non-manual-vendor invoices for the company within that same month.
 */
export async function generateInvoiceNumber(
  companyId: unknown,
  invoiceCode: string,
  date: Date = new Date()
): Promise<string> {
  const { issueDate, startOfMonth, startOfNextMonth } =
    getInvoiceMonthRange(date);

  const invoiceCount = await Invoice.countDocuments({
    companyId,
    invoiceType: { $ne: "vendor_manual" },
    date: {
      $gte: startOfMonth,
      $lt: startOfNextMonth,
    },
  });

  return buildInvoiceNumber(invoiceCode, invoiceCount, issueDate);
}

