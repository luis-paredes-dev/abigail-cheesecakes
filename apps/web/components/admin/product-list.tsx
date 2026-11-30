"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CakeSlice, GripVertical, Trash2, TriangleAlert } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";

import type { AdminProductListItem } from "@abigail/database";
import { formatPrice } from "@abigail/shared";

import {
  deleteProductAction,
  reorderProductsAction,
  setProductActiveAction,
} from "@/app/admin/(panel)/products/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useNotify } from "@/components/ui/toast";
import type { ActionResult } from "@/lib/action-result";
import { productImageUrl } from "@/lib/product-images";
import { cn } from "@/lib/utils";

type Product = AdminProductListItem;

type Change =
  | { type: "reorder"; ids: string[] }
  | { type: "active"; id: string; isActive: boolean }
  | { type: "delete"; id: string };

/** How a change looks on screen before the server confirms it. */
function applyChange(products: Product[], change: Change): Product[] {
  switch (change.type) {
    case "reorder": {
      const byId = new Map(products.map((p) => [p.id, p]));
      return change.ids.flatMap((id) => byId.get(id) ?? []);
    }
    case "active":
      return products.map((p) => (p.id === change.id ? { ...p, is_active: change.isActive } : p));
    case "delete":
      return products.filter((p) => p.id !== change.id);
  }
}

/**
 * The admin product list: drag to reorder, switch to show/hide, delete with confirmation.
 *
 * Every change appears instantly (useOptimistic), is saved by a Server Action, and
 * confirmed with a pop-up. If saving fails, the list goes back to what's really saved.
 */
export function ProductList({ products }: { products: Product[] }) {
  const [items, applyOptimistic] = useOptimistic(products, applyChange);
  const [, startTransition] = useTransition();
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);
  const notify = useNotify();

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function save(change: Change, action: () => Promise<ActionResult>, successMessage: string) {
    startTransition(async () => {
      applyOptimistic(change);
      const result = await action();
      if (result.ok) {
        notify.success(successMessage);
      } else {
        notify.error("Couldn't save", result.message);
      }
    });
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) {
      return;
    }
    const from = items.findIndex((p) => p.id === active.id);
    const to = items.findIndex((p) => p.id === over.id);
    const ids = arrayMove(items, from, to).map((p) => p.id);
    save({ type: "reorder", ids }, () => reorderProductsAction(ids), "New order saved");
  }

  function handleToggle(product: Product, isActive: boolean) {
    save(
      { type: "active", id: product.id, isActive },
      () => setProductActiveAction(product.id, isActive),
      isActive ? `${product.name} is now on the site` : `${product.name} is now hidden`,
    );
  }

  function handleConfirmDelete() {
    if (!pendingDelete) {
      return;
    }
    const product = pendingDelete;
    setPendingDelete(null);
    save(
      { type: "delete", id: product.id },
      () => deleteProductAction(product.id),
      `${product.name} deleted`,
    );
  }

  // Screen reader messages use product names instead of internal ids.
  const nameOf = (id: UniqueIdentifier) => items.find((p) => p.id === id)?.name ?? "Cheesecake";
  const positionOf = (id: UniqueIdentifier) => items.findIndex((p) => p.id === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} moved to position ${positionOf(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} dropped at position ${positionOf(over.id)}.`
        : `${nameOf(active.id)} dropped.`,
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  };

  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
        No cheesecakes yet. Press &quot;Add cheesecake&quot; to create the first one.
      </p>
    );
  }

  return (
    <>
      {/* A fixed id keeps dnd-kit's generated ids the same on the server and in the browser. */}
      <DndContext
        id="admin-product-list"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
        accessibility={{ announcements }}
      >
        <SortableContext items={items.map((p) => p.id)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-3">
            {items.map((product) => (
              <ProductRow
                key={product.id}
                product={product}
                onToggle={handleToggle}
                onDelete={setPendingDelete}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDelete(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {pendingDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the cheesecake, its sizes and its photo from the site. Past orders keep
              their details. It can&apos;t be undone. To hide it for a while, switch it off instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleConfirmDelete}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

type RowProps = {
  product: Product;
  onToggle: (product: Product, isActive: boolean) => void;
  onDelete: (product: Product) => void;
};

function ProductRow({ product, onToggle, onDelete }: RowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: product.id });

  const activeSizes = product.product_sizes.filter((s) => s.is_active);
  const fromPrice = Math.min(...activeSizes.map((s) => s.price_pence));
  const sizesSummary =
    activeSizes.length === 0
      ? "No sizes yet — customers can't order it"
      : `${activeSizes.length} ${activeSizes.length === 1 ? "size" : "sizes"} · from ${formatPrice(fromPrice)}`;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex items-center gap-3 rounded-xl border bg-card p-3",
        isDragging && "relative z-10 shadow-lg ring-2 ring-primary/30",
      )}
    >
      {/* Only the handle starts a drag, so scrolling the page on a phone still works. */}
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Drag to reorder ${product.name}`}
        className="-ml-1 cursor-grab touch-none rounded-lg p-2 text-muted-foreground hover:bg-muted active:cursor-grabbing"
      >
        <GripVertical aria-hidden="true" className="size-5" />
      </button>

      {/* Tapping the photo or name opens the editor. */}
      <Link
        href={`/admin/products/${product.id}`}
        className={cn(
          "group flex min-w-0 flex-1 items-center gap-3 rounded-lg",
          !product.is_active && "opacity-60",
        )}
      >
        <div className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary">
          {product.image_path ? (
            <Image
              src={productImageUrl(product.image_path)}
              alt=""
              fill
              sizes="48px"
              className="object-cover"
            />
          ) : (
            <CakeSlice aria-hidden="true" className="size-6 text-primary" />
          )}
        </div>

        <div className="min-w-0">
          <p className="truncate font-medium group-hover:underline">{product.name}</p>
          <p className="text-sm text-muted-foreground">{sizesSummary}</p>
          {product.allergens === null && (
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-destructive">
              <TriangleAlert aria-hidden="true" className="size-3.5" />
              Allergens not added
            </p>
          )}
        </div>
      </Link>

      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="hidden w-14 text-right text-sm sm:inline">
          {product.is_active ? "Shown" : "Hidden"}
        </span>
        <Switch
          size="lg"
          checked={product.is_active}
          onCheckedChange={(checked) => onToggle(product, checked)}
          aria-label={`Show ${product.name} on the site`}
        />
      </div>

      <Button
        variant="ghost"
        size="icon-lg"
        onClick={() => onDelete(product)}
        aria-label={`Delete ${product.name}`}
        className="text-muted-foreground hover:text-destructive"
      >
        <Trash2 aria-hidden="true" />
      </Button>
    </li>
  );
}
