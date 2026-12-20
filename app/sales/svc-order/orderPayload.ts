import { getServiceOrderRange } from "@/lib/serviceOrder"

export function buildDirectServiceOrderPayload(data: any, fallbackPayTerm: string) {
    const isOneTime = data.contractType === "One Time"

    return {
        ...data,
        frequency: isOneTime ? "Once" : "Month",
        qty: isOneTime ? 1 : Number(data.qty) || 1,
        range: getServiceOrderRange(data.contractType, data.periodStart, data.periodEnd, data.range),
        debt: "no",
        paymentMethod: "Cash",
        payAmount: isOneTime ? Number(data.price) || 0 : 0,
        periodStart: isOneTime ? "" : (data.periodStart || ""),
        periodEnd: isOneTime ? "" : (data.periodEnd || ""),
        payTerm: data.payTerm ?? fallbackPayTerm,
    }
}
