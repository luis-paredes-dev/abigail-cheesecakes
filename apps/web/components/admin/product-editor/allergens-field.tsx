"use client";

import { TriangleAlert } from "lucide-react";

import { ALLERGEN_LABELS, ALLERGENS, type Allergen } from "@abigail/database";

import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Props = {
  noAllergens: boolean;
  allergens: Allergen[];
  note: string;
  onChange: (patch: {
    noAllergens?: boolean;
    allergens?: Allergen[];
    allergenNote?: string;
  }) => void;
  noteError?: string;
};

/**
 * ⚠️ Three states, matching the database:
 * - nothing ticked             → "not filled in yet" (customers see a warning)
 * - "None of the 14" ticked    → contains none of them
 * - some allergens ticked      → contains those
 * Unticking every allergen goes back to "not filled in yet", never to "none".
 */
export function AllergensField({ noAllergens, allergens, note, onChange, noteError }: Props) {
  const notFilledIn = !noAllergens && allergens.length === 0;

  function toggle(allergen: Allergen, checked: boolean) {
    const next = new Set(allergens);
    if (checked) {
      next.add(allergen);
    } else {
      next.delete(allergen);
    }
    onChange({ allergens: ALLERGENS.filter((a) => next.has(a)) });
  }

  return (
    <fieldset className="space-y-4">
      <legend className="sr-only">Allergens</legend>

      {notFilledIn && (
        <p className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
          <span>
            Not filled in yet. Until you tick the allergens below (or &quot;None of the 14&quot;),
            customers are asked to check with you before ordering.
          </span>
        </p>
      )}

      <label
        className={cn(
          "flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm font-medium",
          noAllergens && "border-primary bg-secondary/50",
        )}
      >
        <Checkbox
          checked={noAllergens}
          onCheckedChange={(checked) =>
            onChange({ noAllergens: checked, allergens: checked ? [] : allergens })
          }
        />
        Contains none of the 14 allergens
      </label>

      <div className="grid gap-2 sm:grid-cols-2">
        {ALLERGENS.map((allergen) => {
          const checked = allergens.includes(allergen);
          return (
            <label
              key={allergen}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm",
                checked && "border-primary bg-secondary/50 font-medium",
                noAllergens && "cursor-not-allowed opacity-50",
              )}
            >
              <Checkbox
                checked={checked}
                disabled={noAllergens}
                onCheckedChange={(value) => toggle(allergen, value)}
              />
              {ALLERGEN_LABELS[allergen]}
            </label>
          );
        })}
      </div>

      <div>
        <Label htmlFor="allergenNote">
          Allergen note <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Textarea
          id="allergenNote"
          value={note}
          maxLength={500}
          onChange={(event) => onChange({ allergenNote: event.target.value })}
          placeholder="e.g. Made in a kitchen that also handles nuts."
          aria-invalid={noteError ? true : undefined}
          className="mt-1.5 text-base"
        />
        {noteError && <p className="mt-1 text-sm text-destructive">{noteError}</p>}
      </div>
    </fieldset>
  );
}
