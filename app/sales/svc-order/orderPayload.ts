export function buildDirectServiceOrderPayload(data: any, fallbackPayTerm: string) {
    const isOneTime = data.contractType === "One Time"

    return {
        ...data,
        frequency: isOneTime ? "Once" : "Month",
        qty: 1,
        debt: "no",
        paymentMethod: "Cash",
        payAmount: isOneTime ? Number(data.price) || 0 : 0,
        periodStart: "",
        periodEnd: "",
        payTerm: data.payTerm ?? fallbackPayTerm,
    }
}
