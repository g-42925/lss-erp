import Contract from "@/models/Contract";

const ROMAN_MONTHS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
];

type CompanyLike = { _id: unknown; invoiceCode?: string };
type ProductLike = { alias?: string; productId?: string };

export async function generateContractNumber(
  company: CompanyLike,
  product: ProductLike,
  date = new Date()
): Promise<string> {
  const existingContracts = await Contract.find({ companyId: company._id })
    .select("contractNumber")
    .lean<{ contractNumber?: string }[]>();

  let maxNumber = existingContracts.length;
  for (const item of existingContracts) {
    const match = item.contractNumber?.match(/^(\d+)\//);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!Number.isNaN(num) && num > maxNumber) {
        maxNumber = num;
      }
    }
  }

  const romanMonth = ROMAN_MONTHS[date.getMonth()];
  const year = date.getFullYear();
  const productAlias = product.alias?.trim() || product.productId || "-";

  return `${maxNumber + 1}/${company.invoiceCode}/${productAlias}/${romanMonth}/${year}`;
}

export async function isContractNumberTaken(
  companyId: unknown,
  contractNumber: string,
  excludeId?: string
): Promise<boolean> {
  const filter: Record<string, unknown> = { companyId, contractNumber };
  if (excludeId) filter._id = { $ne: excludeId };

  const existing = await Contract.findOne(filter).select("_id").lean();
  return Boolean(existing);
}
