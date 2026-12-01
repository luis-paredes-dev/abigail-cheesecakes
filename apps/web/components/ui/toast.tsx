"use client";

import { Toast } from "@base-ui/react/toast";
import { CircleAlert, CircleCheck, X } from "lucide-react";

/**
 * Pop-up confirmations ("Saved", "Couldn't save…") for the admin panel,
 * built on Base UI's Toast. Shown at the top (the editor's save bar is at the bottom); swipe up or right to dismiss.
 *
 * Wrap a layout in <Toaster>, then call useNotify() in any client component inside it.
 */
export function Toaster({ children }: { children: React.ReactNode }) {
  return (
    <Toast.Provider timeout={4000}>
      {children}
      <Toast.Portal>
        <Toast.Viewport className="fixed inset-x-0 top-4 z-50 mx-auto flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2 outline-none">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

function ToastList() {
  const { toasts } = Toast.useToastManager();

  return toasts.map((toast) => {
    const isError = toast.type === "error";
    const Icon = isError ? CircleAlert : CircleCheck;

    return (
      <Toast.Root
        key={toast.id}
        toast={toast}
        swipeDirection={["up", "right"]}
        className={
          "flex items-start gap-3 rounded-xl border bg-card p-4 text-card-foreground shadow-lg transition-[opacity,translate] duration-200 " +
          "[transform:translateX(var(--toast-swipe-movement-x))_translateY(var(--toast-swipe-movement-y))] " +
          "data-[starting-style]:-translate-y-4 data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 " +
          (isError ? "border-destructive/50" : "")
        }
      >
        <Icon
          aria-hidden="true"
          className={`mt-0.5 size-5 shrink-0 ${isError ? "text-destructive" : "text-primary"}`}
        />
        <Toast.Content className="min-w-0 flex-1">
          <Toast.Title className="text-sm font-semibold" />
          <Toast.Description className="text-sm text-muted-foreground" />
        </Toast.Content>
        {toast.actionProps && (
          <Toast.Action className="-my-1 shrink-0 rounded-lg border px-3 py-1.5 text-sm font-semibold hover:bg-muted" />
        )}
        <Toast.Close
          aria-label="Dismiss"
          className="-m-1 rounded-md p-1 text-muted-foreground hover:text-foreground"
        >
          <X aria-hidden="true" className="size-4" />
        </Toast.Close>
      </Toast.Root>
    );
  });
}

/** An optional button inside the pop-up, e.g. "Undo" or "View". */
type ToastButton = { label: string; onClick: () => void };

/**
 * Show a confirmation: notify.success("Saved") or notify.error("Couldn't save", "Please try again.").
 * Pass a button as the third argument, e.g. { label: "Undo", onClick: undo }.
 */
export function useNotify() {
  const manager = Toast.useToastManager();

  function add(
    type: "success" | "error",
    title: string,
    description?: string,
    button?: ToastButton,
  ) {
    let id = "";
    id = manager.add({
      title,
      description,
      type,
      ...(type === "error" ? { priority: "high" as const, timeout: 8000 } : {}),
      // Pop-ups with a button stay a little longer, so there's time to press it.
      ...(button && type === "success" ? { timeout: 6000 } : {}),
      actionProps: button
        ? {
            children: button.label,
            onClick: () => {
              manager.close(id);
              button.onClick();
            },
          }
        : undefined,
    });
    return id;
  }

  return {
    success: (title: string, description?: string, button?: ToastButton) =>
      add("success", title, description, button),
    error: (title: string, description?: string, button?: ToastButton) =>
      add("error", title, description, button),
  };
}
