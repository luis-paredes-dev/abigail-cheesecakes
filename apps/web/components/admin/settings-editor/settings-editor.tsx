"use client";

import { MessageCircle, TriangleAlert } from "lucide-react";
import { useState, useTransition } from "react";

import type { AdminSettings } from "@abigail/database";
import { toInternationalDigits } from "@abigail/shared";
import { settingsSchema } from "@abigail/validation";

import { saveSettingsAction } from "@/app/admin/(panel)/settings/actions";
import { EditorSection, SaveBar, useUnsavedChangesWarning } from "@/components/admin/editor-parts";
import { PriceField } from "@/components/admin/product-editor/number-fields";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useNotify } from "@/components/ui/toast";
import { formatWhatsappNumber } from "@/lib/contact";

import { draftToInput, keyErrorsByZone, snapshot, toDraft, type SettingsDraft } from "./form-state";
import { ZonesField } from "./zones-field";

function FieldError({ message }: { message?: string }) {
  return message ? <p className="mt-1 text-sm text-destructive">{message}</p> : null;
}

/** A text box with a fixed "@" in front, for social media handles. */
function HandleInput({
  id,
  value,
  onChange,
  placeholder,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  invalid: boolean;
}) {
  return (
    <div className="relative mt-1.5">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
      >
        @
      </span>
      <Input
        id={id}
        value={value}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={invalid ? true : undefined}
        className="h-11 pl-7 text-base"
      />
    </div>
  );
}

/**
 * Shop details and delivery areas. Like the product editor, nothing changes on
 * the site until Save, then everything is saved together.
 */
export function SettingsEditor({ initial }: { initial: AdminSettings }) {
  const notify = useNotify();
  const [draft, setDraft] = useState<SettingsDraft>(() => toDraft(initial));
  const [savedSnapshot, setSavedSnapshot] = useState(() => snapshot(toDraft(initial)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, startSaving] = useTransition();

  const isDirty = snapshot(draft) !== savedSnapshot;
  useUnsavedChangesWarning(isDirty);

  function update(patch: Partial<SettingsDraft>) {
    setDraft((current) => ({ ...current, ...patch }));
  }

  function handleSave() {
    const { input, errors: inputErrors } = draftToInput(draft);
    const parsed = settingsSchema.safeParse(input);
    const found: Record<string, string> = { ...inputErrors };
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        found[issue.path.join(".")] ??= issue.message;
      }
    }
    if (Object.keys(found).length > 0) {
      setErrors(keyErrorsByZone(found, draft.zones));
      notify.error("Not saved yet", "Please check the highlighted fields.");
      return;
    }

    const zonesAtSave = draft.zones;
    startSaving(async () => {
      const result = await saveSettingsAction(input);
      if (!result.ok) {
        setErrors(keyErrorsByZone(result.fieldErrors, zonesAtSave));
        notify.error("Couldn't save", result.message);
        return;
      }
      // Reload from what was saved, so new areas get their real ids.
      const saved = toDraft(result.data);
      setDraft(saved);
      setSavedSnapshot(snapshot(saved));
      setErrors({});
      notify.success("Settings saved", "The website shows the new details now.");
    });
  }

  const whatsappDigits = draft.whatsappText.trim()
    ? toInternationalDigits(draft.whatsappText)
    : null;

  return (
    <>
      <h1 className="text-2xl font-semibold">Settings</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Your contact details, pickup discount and delivery areas, as customers see them.
      </p>

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          handleSave();
        }}
        className="mt-6 space-y-6 pb-28"
      >
        <EditorSection title="Ordering">
          <div className="space-y-5">
            <div>
              <Label htmlFor="whatsapp">WhatsApp number for orders</Label>
              <Input
                id="whatsapp"
                type="tel"
                inputMode="tel"
                autoComplete="off"
                value={draft.whatsappText}
                placeholder="e.g. 07700 900123"
                onChange={(event) => update({ whatsappText: event.target.value })}
                aria-invalid={errors.whatsappNumber ? true : undefined}
                className="mt-1.5 h-11 max-w-xs text-base"
              />
              <FieldError message={errors.whatsappNumber} />
              {whatsappDigits && !errors.whatsappNumber && (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MessageCircle aria-hidden="true" className="size-4" />
                  Customers send their orders to {formatWhatsappNumber(whatsappDigits)}
                </p>
              )}
              {/* ⚠️ Checkout refuses orders while there's no number (see checkout/actions.ts). */}
              {!draft.whatsappText.trim() && (
                <p className="mt-2 flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
                  <TriangleAlert
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-destructive"
                  />
                  Online ordering is paused while this is empty: customers can browse but can&apos;t
                  place orders.
                </p>
              )}
            </div>

            <div>
              <PriceField
                id="pickupDiscount"
                label="Pickup discount"
                pence={draft.pickupDiscountPence}
                onChange={(pickupDiscountPence) => update({ pickupDiscountPence })}
                error={errors.pickupDiscountPence}
              />
              <p className="mt-1 text-sm text-muted-foreground">
                Taken off every pickup order (never more than the order itself). £0.00 means no
                discount.
              </p>
            </div>
          </div>
        </EditorSection>

        <EditorSection
          title="Delivery areas"
          description="Customers pick one at checkout. Drag the handle to change the order."
        >
          <ZonesField zones={draft.zones} onChange={(zones) => update({ zones })} errors={errors} />
        </EditorSection>

        <EditorSection
          title="Contact and social media"
          description="Shown in the Contact section of the home page. Leave empty to show “Coming soon”."
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <Label htmlFor="instagram">Instagram</Label>
              <HandleInput
                id="instagram"
                value={draft.instagramHandle}
                onChange={(instagramHandle) => update({ instagramHandle })}
                placeholder="abigailscheesecakes"
                invalid={Boolean(errors.instagramHandle)}
              />
              <FieldError message={errors.instagramHandle} />
            </div>
            <div>
              <Label htmlFor="tiktok">TikTok</Label>
              <HandleInput
                id="tiktok"
                value={draft.tiktokHandle}
                onChange={(tiktokHandle) => update({ tiktokHandle })}
                placeholder="abigailscheesecakes"
                invalid={Boolean(errors.tiktokHandle)}
              />
              <FieldError message={errors.tiktokHandle} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="email">Contact email</Label>
              <Input
                id="email"
                type="email"
                inputMode="email"
                autoCapitalize="none"
                value={draft.contactEmail}
                placeholder="hello@example.com"
                onChange={(event) => update({ contactEmail: event.target.value })}
                aria-invalid={errors.contactEmail ? true : undefined}
                className="mt-1.5 h-11 max-w-md text-base"
              />
              <FieldError message={errors.contactEmail} />
            </div>
          </div>
        </EditorSection>

        <SaveBar
          status={isSaving ? "Saving…" : isDirty ? "Unsaved changes" : "All changes saved"}
          highlight={isDirty}
          disabled={!isDirty || isSaving}
          label={isSaving ? "Saving…" : "Save"}
        />
      </form>
    </>
  );
}
