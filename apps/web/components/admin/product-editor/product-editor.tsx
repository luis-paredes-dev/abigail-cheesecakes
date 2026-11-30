"use client";

import { ArrowLeft, ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import type { ProductForEdit } from "@abigail/database";
import type { LengthUnit } from "@abigail/shared";
import { productSchema } from "@abigail/validation";

import { saveProductAction } from "@/app/admin/(panel)/products/actions";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useNotify } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

import { AllergensField } from "./allergens-field";
import { draftToInput, keyErrorsBySize, snapshot, toDraft, type ProductDraft } from "./form-state";
import { PhotoField } from "./photo-field";
import { SizesField } from "./sizes-field";

/** 🔧 Units the measurement boxes start in. */
const DEFAULT_LENGTH_UNIT: LengthUnit = "cm";

function Section({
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
 * Add or edit a cheesecake. Nothing changes on the site until Save is pressed;
 * then the product and all its sizes are saved together.
 */
export function ProductEditor({ product }: { product: ProductForEdit | null }) {
  const router = useRouter();
  const notify = useNotify();
  const [draft, setDraft] = useState<ProductDraft>(() => toDraft(product));
  const [savedSnapshot, setSavedSnapshot] = useState(() => snapshot(toDraft(product)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [unit, setUnit] = useState<LengthUnit>(DEFAULT_LENGTH_UNIT);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, startSaving] = useTransition();
  const [confirmLeave, setConfirmLeave] = useState(false);

  const isNew = !draft.id;
  const isDirty = snapshot(draft) !== savedSnapshot;

  // Warn before closing or reloading the tab with unsaved changes.
  useEffect(() => {
    if (!isDirty) {
      return;
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  function update(patch: Partial<ProductDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function handleSave() {
    // 1. Check in the browser first with the same Zod schema the server uses.
    const { input, errors: inputErrors } = draftToInput(draft);
    const parsed = productSchema.safeParse(input);
    const found: Record<string, string> = { ...inputErrors };
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        found[issue.path.join(".")] ??= issue.message;
      }
    }
    if (Object.keys(found).length > 0) {
      setErrors(keyErrorsBySize(found, draft.sizes));
      notify.error("Not saved yet", "Please check the highlighted fields.");
      return;
    }

    // 2. Save. The server checks everything again.
    const sizesAtSave = draft.sizes;
    startSaving(async () => {
      const result = await saveProductAction(input);
      if (!result.ok) {
        setErrors(keyErrorsBySize(result.fieldErrors, sizesAtSave));
        notify.error("Couldn't save", result.message);
        return;
      }
      // Reload from what was saved, so new sizes get their real ids.
      const saved = toDraft(result.product);
      setDraft(saved);
      setSavedSnapshot(snapshot(saved));
      setErrors({});
      notify.success(isNew ? `${result.product.name} created` : "Changes saved");
      if (isNew) {
        router.replace(`/admin/products/${result.product.id}`);
      }
    });
  }

  function goBack() {
    if (isDirty) {
      setConfirmLeave(true);
    } else {
      router.push("/admin/products");
    }
  }

  const status = isSaving
    ? "Saving…"
    : isUploading
      ? "Uploading photo…"
      : isDirty
        ? "Unsaved changes"
        : isNew
          ? "Not saved yet"
          : "All changes saved";

  return (
    <>
      <button
        type="button"
        onClick={goBack}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        Products
      </button>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">
          {isNew ? "New cheesecake" : draft.name.trim() || "Untitled cheesecake"}
        </h1>
        {!isNew && draft.slug && product?.is_active && (
          <a
            href={`/cheesecakes/${draft.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
          >
            View on site
            <ExternalLink aria-hidden="true" className="size-4" />
          </a>
        )}
      </div>

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          handleSave();
        }}
        className="mt-6 space-y-6 pb-28"
      >
        <Section title="Photo">
          <PhotoField
            imagePath={draft.imagePath}
            onChange={(imagePath) => update({ imagePath })}
            onUploadingChange={setIsUploading}
          />
          {errors.imagePath && <p className="mt-2 text-sm text-destructive">{errors.imagePath}</p>}
        </Section>

        <Section title="Details">
          <div className="space-y-5">
            <div>
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                value={draft.name}
                maxLength={100}
                placeholder="e.g. Lemon Ricotta"
                onChange={(event) => update({ name: event.target.value })}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? "name-error" : undefined}
                className="mt-1.5 h-11 text-base"
              />
              {errors.name && (
                <p id="name-error" className="mt-1 text-sm text-destructive">
                  {errors.name}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <Label htmlFor="description">Description</Label>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {draft.description.length}/1000
                </span>
              </div>
              <Textarea
                id="description"
                value={draft.description}
                maxLength={1000}
                placeholder="What makes it special? Base, texture, toppings…"
                onChange={(event) => update({ description: event.target.value })}
                aria-invalid={errors.description ? true : undefined}
                className="mt-1.5 min-h-24 text-base"
              />
              {errors.description && (
                <p className="mt-1 text-sm text-destructive">{errors.description}</p>
              )}
            </div>

            <div
              className={cn(
                "flex items-center justify-between gap-4 rounded-lg border p-3",
                errors.isActive && "border-destructive",
              )}
            >
              <div>
                <p id="isActive-label" className="text-sm font-medium">
                  Show on the site
                </p>
                <p className="text-sm text-muted-foreground">
                  {draft.isActive
                    ? "Customers can see and order it."
                    : "Hidden. Turn it on when it's ready."}
                </p>
                {errors.isActive && (
                  <p className="mt-1 text-sm text-destructive">{errors.isActive}</p>
                )}
              </div>
              <Switch
                size="lg"
                checked={draft.isActive}
                onCheckedChange={(isActive) => update({ isActive })}
                aria-labelledby="isActive-label"
              />
            </div>
          </div>
        </Section>

        <Section
          title="Sizes and prices"
          description="Drag the handle to change the order customers see."
          action={
            <div
              role="group"
              aria-label="Measurement units"
              className="inline-flex rounded-lg border p-0.5 text-sm"
            >
              {(["cm", "in"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={unit === option}
                  onClick={() => setUnit(option)}
                  className={cn(
                    "h-9 rounded-md px-3 font-medium",
                    unit === option ? "bg-primary text-primary-foreground" : "hover:bg-muted",
                  )}
                >
                  {option}
                </button>
              ))}
            </div>
          }
        >
          <SizesField
            sizes={draft.sizes}
            unit={unit}
            onChange={(sizes) => update({ sizes })}
            errors={errors}
          />
          {errors.sizes && <p className="mt-2 text-sm text-destructive">{errors.sizes}</p>}
        </Section>

        <Section title="Allergens" description="Shown on the cheesecake's page.">
          <AllergensField
            noAllergens={draft.noAllergens}
            allergens={draft.allergens}
            note={draft.allergenNote}
            onChange={update}
            noteError={errors.allergenNote}
          />
        </Section>

        {/* Save bar: always visible at the bottom of the screen. */}
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
            <p
              aria-live="polite"
              className={cn(
                "text-sm",
                isDirty ? "font-medium text-foreground" : "text-muted-foreground",
              )}
            >
              {status}
            </p>
            <Button
              type="submit"
              size="lg"
              className="h-11 min-w-28 px-6 text-base"
              disabled={!isDirty || isSaving || isUploading}
            >
              {isSaving ? "Saving…" : isNew ? "Create" : "Save"}
            </Button>
          </div>
        </div>
      </form>

      <AlertDialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
            <AlertDialogDescription>
              Your changes to this cheesecake haven&apos;t been saved and will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => router.push("/admin/products")}>
              Discard changes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
