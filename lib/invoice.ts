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

/**
 * Generate an invoice number based on the month and year of the invoice's issue date.
 * Counts existing non-manual-vendor invoices for the company within that same month.
 */
export async function generateInvoiceNumber(
  companyId: unknown,
  invoiceCode: string,
  date: Date = new Date()
): Promise<string> {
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

