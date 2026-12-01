import { formatPrice } from "./units";

export type OrderMessageLine = {
  quantity: number;
  productName: string;
  sizeLabel: string;
  unitPricePence: number;
};

export type OrderMessageInput = {
  reference: string;
  customerName: string;
  phone: string;
  lines: OrderMessageLine[];
  fulfilment:
    | { method: "pickup"; discountPence: number }
    | { method: "delivery"; zoneName: string; feePence: number; address: string };
  notes?: string;
};

/** The WhatsApp message a customer sends to confirm their order. */
export function formatOrderMessage(input: OrderMessageInput): string {
  const subtotal = input.lines.reduce((sum, l) => sum + l.unitPricePence * l.quantity, 0);
  const fee = input.fulfilment.method === "delivery" ? input.fulfilment.feePence : 0;

  const parts = [
    "Hi Abigail! I've just placed an order on your website.",
    "",
    `Order: ${input.reference}`,
    `Name: ${input.customerName}`,
    `Phone: ${input.phone}`,
    "",
    ...input.lines.map(
      (l) =>
        `${l.quantity} × ${l.productName} (${l.sizeLabel}) — ${formatPrice(l.unitPricePence * l.quantity)}`,
    ),
    "",
    `Subtotal: ${formatPrice(subtotal)}`,
  ];

  if (input.fulfilment.method === "delivery") {
    parts.push(
      `Delivery (${input.fulfilment.zoneName}): ${formatPrice(fee)}`,
      `Total: ${formatPrice(subtotal + fee)}`,
      "",
      `Delivery address: ${input.fulfilment.address}`,
    );
  } else {
    const discount = input.fulfilment.discountPence;
    if (discount > 0) {
      parts.push(`Pickup discount: −${formatPrice(discount)}`);
    }
    parts.push(`Total: ${formatPrice(subtotal - discount)}`, "", "Pickup");
  }

  if (input.notes) {
    parts.push(`Notes: ${input.notes}`);
  }

  return parts.join("\n");
}

/** A link that opens WhatsApp with the message ready to send. Number in international format, digits only. */
export function whatsappLink(phoneNumber: string, message: string): string {
  return `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`;
}

/** Statuses an order can have (same values as the database). */
export type CustomerMessageStatus = "pending" | "confirmed" | "completed" | "cancelled";

/**
 * 🔧 The ready-made WhatsApp message Abigail can send a customer about their order.
 * Edit the wording freely; keep {first name} and the reference so customers know which order it is.
 */
export function customerStatusMessage(
  customerName: string,
  reference: string,
  status: CustomerMessageStatus,
): string {
  const firstName = customerName.trim().split(/\s+/)[0] ?? customerName;
  switch (status) {
    case "pending":
      return `Hi ${firstName}! Thanks for your order ${reference}. I'll confirm the details with you shortly.`;
    case "confirmed":
      return `Hi ${firstName}! Your order ${reference} is confirmed. Thank you!`;
    case "completed":
      return `Hi ${firstName}! Thank you for your order ${reference}. I hope you enjoy your cheesecake!`;
    case "cancelled":
      return `Hi ${firstName}, your order ${reference} has been cancelled. Please message me if you have any questions.`;
  }
}
