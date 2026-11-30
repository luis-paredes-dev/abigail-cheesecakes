import { TriangleAlert } from "lucide-react";

import { ALLERGEN_LABELS, ALLERGENS, type Allergen } from "@abigail/database";

type Props = {
  /** null = not filled in yet; empty list = none of the 14. */
  allergens: Allergen[] | null;
  note: string | null;
};

/**
 * Allergen information on the product page.
 * ⚠️ A product with no allergen information (null) must never look allergen-free.
 */
export function ProductAllergens({ allergens, note }: Props) {
  // Canonical order, and no duplicates even if the database had any.
  const contained = allergens ? ALLERGENS.filter((a) => allergens.includes(a)) : null;

  return (
    <section aria-labelledby="allergens-heading" className="rounded-xl border bg-card p-4">
      <h2 id="allergens-heading" className="font-semibold">
        Allergens
      </h2>

      {contained === null ? (
        <p className="mt-2 flex gap-2 text-sm">
          <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>
            Allergen information for this cheesecake hasn&apos;t been added yet. If you have an
            allergy, please ask Abigail on WhatsApp before ordering.
          </span>
        </p>
      ) : contained.length === 0 ? (
        <p className="mt-2 text-sm">Contains none of the 14 major allergens.</p>
      ) : (
        <>
          <p className="mt-2 text-sm">Contains:</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {contained.map((allergen) => (
              <li
                key={allergen}
                className="rounded-full bg-secondary px-3 py-1 text-sm font-medium text-secondary-foreground"
              >
                {ALLERGEN_LABELS[allergen]}
              </li>
            ))}
          </ul>
        </>
      )}

      {note && <p className="mt-3 text-sm text-muted-foreground">{note}</p>}
    </section>
  );
}
