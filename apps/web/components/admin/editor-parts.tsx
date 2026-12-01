"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/*
 * Pieces shared by the admin editors (product editor, settings page), so they
 * look and behave the same and a fix only has to be made once.
 */

/** A titled card holding one part of an editor. */
export function EditorSection({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * The bar fixed to the bottom of the screen with the status and the Save button.
 * Put it inside the <form>; its button submits the form.
 * ⚠️ Give the form bottom padding (pb-28) so the last field isn't hidden behind it.
 */
export function SaveBar({
  status,
  highlight,
  disabled,
  label,
}: {
  status: string;
  /** Shows the status text in bold (e.g. "Unsaved changes"). */
  highlight: boolean;
  disabled: boolean;
  label: string;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <p
          aria-live="polite"
          className={cn(
            "text-sm",
            highlight ? "font-medium text-foreground" : "text-muted-foreground",
          )}
        >
          {status}
        </p>
        <Button
          type="submit"
          size="lg"
          className="h-11 min-w-28 px-6 text-base"
          disabled={disabled}
        >
          {label}
        </Button>
      </div>
    </div>
  );
}

/** Asks the browser to warn before closing or reloading the tab while there are unsaved changes. */
export function useUnsavedChangesWarning(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) {
      return;
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);
}
