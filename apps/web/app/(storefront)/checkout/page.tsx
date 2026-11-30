import type { Metadata } from "next";

import { getActiveDeliveryZones, getShopSettings } from "@abigail/database";

import { CheckoutForm } from "@/components/checkout-form";
import { getDb } from "@/lib/db";

export const metadata: Metadata = {
  title: "Checkout | Abigail's Cheesecakes",
  robots: { index: false },
};

// Delivery fees and the pickup discount can change, so refresh at most every 5 minutes.
export const revalidate = 300;

export default async function CheckoutPage() {
  const db = getDb();
  const [zones, settings] = await Promise.all([getActiveDeliveryZones(db), getShopSettings(db)]);

  return (
    <section className="mx-auto max-w-5xl px-4 py-12">
      <h1 className="text-3xl font-bold">Checkout</h1>
      <div className="mt-8">
        <CheckoutForm zones={zones} pickupDiscount={settings.pickup_discount_pence} />
      </div>
    </section>
  );
}
