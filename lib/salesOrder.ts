/* eslint-disable @typescript-eslint/no-explicit-any */

export function formatSalesOrderNumber(value: number, date: Date = new Date()): string {
  const year = String(date.getFullYear()).slice(-2);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `SO-${year}${month}${value}`;
}

/**
 * Generate a sales order number: SO-<yy><mm><sequence>.
 * Sequence is the current number of non-void orders for the same product + 1
 * (all time, no monthly reset). Pass productFilter to scope the count to one
 * product; when empty, falls back to productType only.
 */
export async function generateSalesOrderNumber(
  model: any,
  productType: "good" | "service" | null,
  dateField: string = "createdAt",
  date: Date = new Date(),
  productFilter: Record<string, unknown> = {}
): Promise<string> {
  const issueDate = Number.isNaN(date.getTime()) ? new Date() : date;

  const filter: Record<string, unknown> = {
    void: { $ne: true },
    ...productFilter,
  };
  if (productType) {
    filter.productType = productType;
  }

  let seq = await model.countDocuments(filter);
  let candidate = formatSalesOrderNumber(seq + 1, issueDate);
  while (await model.exists({ salesOrderNumber: candidate })) {
    seq += 1;
    candidate = formatSalesOrderNumber(seq + 1, issueDate);
  }

  return candidate;
}
