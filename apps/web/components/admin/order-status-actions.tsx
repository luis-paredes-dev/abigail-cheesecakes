"use client";

import { MessageCircle } from "lucide-react";
import { useOptimistic, useTransition } from "react";

import type { OrderStatus } from "@abigail/database";
import { customerStatusMessage, whatsappLink } from "@abigail/shared";

import { setOrderStatusAction } from "@/app/admin/(panel)/orders/actions";
import { OrderStatusBadge } from "@/components/admin/order-status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { useNotify } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/** 🔧 The buttons shown for each status: the natural next step first. */
const NEXT_STEPS: Record<
  OrderStatus,
  { status: OrderStatus; label: string; variant: "default" | "outline" | "destructive" }[]
> = {
  pending: [
    { status: "confirmed", label: "Confirm order", variant: "default" },
    { status: "cancelled", label: "Cancel order", variant: "destructive" },
  ],
  confirmed: [
    { status: "completed", label: "Mark completed", variant: "default" },
    { status: "cancelled", label: "Cancel order", variant: "destructive" },
  ],
  completed: [{ status: "confirmed", label: "Reopen order", variant: "outline" }],
  cancelled: [{ status: "pending", label: "Reopen order", variant: "outline" }],
};

const DONE_MESSAGE: Record<OrderStatus, string> = {
  pending: "Order reopened",
  confirmed: "Order confirmed",
  completed: "Order marked as completed",
  cancelled: "Order cancelled",
};

type Props = {
  orderId: string;
  status: OrderStatus;
  customerName: string;
  reference: string;
  /** Stored as +447700900123. */
  phone: string | null;
};

/**
 * Status buttons for one order. The change shows instantly; the pop-up offers
 * "Undo" for a few seconds, which puts the previous status back.
 */
export function OrderStatusActions({ orderId, status, customerName, reference, phone }: Props) {
  const [currentStatus, setOptimisticStatus] = useOptimistic(status);
  const [isPending, startTransition] = useTransition();
  const notify = useNotify();

  function change(next: OrderStatus, previous: OrderStatus, offerUndo: boolean) {
    startTransition(async () => {
      setOptimisticStatus(next);
      const result = await setOrderStatusAction(orderId, next);
      if (!result.ok) {
        notify.error("Couldn't update the order", result.message);
        return;
      }
      notify.success(
        DONE_MESSAGE[next],
        undefined,
        offerUndo ? { label: "Undo", onClick: () => change(previous, next, false) } : undefined,
      );
    });
  }

  const whatsappUrl = phone
    ? whatsappLink(
        phone.replace(/\D/g, ""),
        customerStatusMessage(customerName, reference, currentStatus),
      )
    : null;
  const firstName = customerName.trim().split(/\s+/)[0] ?? customerName;

  return (
    <section className="rounded-xl border bg-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Status</h2>
        <OrderStatusBadge status={currentStatus} className="text-sm" />
      </div>

      <div className="mt-4 space-y-2">
        {NEXT_STEPS[currentStatus].map((step) => (
          <Button
            key={step.status}
            type="button"
            variant={step.variant}
            size="lg"
            className="h-12 w-full text-base"
            disabled={isPending}
            onClick={() => change(step.status, currentStatus, true)}
          >
            {step.label}
          </Button>
        ))}
      </div>

      {whatsappUrl && (
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: "outline", size: "lg" }),
            "mt-4 h-12 w-full text-base",
          )}
        >
          <MessageCircle aria-hidden="true" />
          Message {firstName} on WhatsApp
        </a>
      )}
      {whatsappUrl && (
        <p className="mt-2 text-xs text-muted-foreground">
          Opens WhatsApp with a message about this order&apos;s status, ready for you to edit and
          send.
        </p>
      )}
    </section>
  );
}
