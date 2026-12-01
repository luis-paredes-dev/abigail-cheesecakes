"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent } from "react";

import { useNotify } from "@/components/ui/toast";
import { createBrowserAuthClient } from "@/lib/supabase/client";

/**
 * Listens for new and changed orders (Supabase Realtime) on every admin page.
 * A new order shows a pop-up; any change refreshes the page's data.
 *
 * Phones close the live connection when the screen locks, so the data is also
 * refreshed whenever the admin tab becomes visible again.
 * ⚠️ Needs the orders table in the supabase_realtime publication (migration 20261130220000).
 */
export function OrdersLiveUpdates() {
  const router = useRouter();
  const notify = useNotify();

  const onOrderChange = useEffectEvent((isNew: boolean, row: Record<string, unknown>) => {
    if (isNew) {
      const name = typeof row.customer_name === "string" ? row.customer_name : "a customer";
      const reference = typeof row.reference === "string" ? row.reference : undefined;
      const id = typeof row.id === "string" ? row.id : undefined;
      notify.success(
        `New order from ${name}`,
        reference ? `Order ${reference}` : undefined,
        id ? { label: "View", onClick: () => router.push(`/admin/orders/${id}`) } : undefined,
      );
    }
    router.refresh();
  });

  const onBackInView = useEffectEvent(() => router.refresh());

  useEffect(() => {
    const supabase = createBrowserAuthClient();
    let channel: RealtimeChannel | null = null;
    let stopped = false;

    // Give Realtime the admin's login token, so RLS lets the order events through.
    void supabase.realtime.setAuth().then(() => {
      if (stopped) {
        return;
      }
      channel = supabase
        .channel("admin-orders")
        .on("postgres_changes", { event: "INSERT", schema: "public", table: "orders" }, (payload) =>
          onOrderChange(true, payload.new),
        )
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "orders" }, (payload) =>
          onOrderChange(false, payload.new),
        )
        .subscribe();
    });

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        onBackInView();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, []);

  return null;
}
