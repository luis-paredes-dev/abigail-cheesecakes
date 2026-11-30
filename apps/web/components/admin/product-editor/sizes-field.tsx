"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Trash2 } from "lucide-react";

import type { LengthUnit } from "@abigail/shared";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

import { emptySize, MAX_SIZES, type SizeDraft } from "./form-state";
import { LengthField, PriceField, WholeNumberField } from "./number-fields";

type Props = {
  sizes: SizeDraft[];
  unit: LengthUnit;
  onChange: (sizes: SizeDraft[]) => void;
  /** Keyed "size:<key>.<field>". */
  errors: Record<string, string>;
};

/** Size cards: drag to reorder, add, remove. The order here is the order on the site. */
export function SizesField({ sizes, unit, onChange, errors }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) {
      return;
    }
    const from = sizes.findIndex((s) => s.key === active.id);
    const to = sizes.findIndex((s) => s.key === over.id);
    onChange(arrayMove(sizes, from, to));
  }

  function updateSize(key: string, patch: Partial<SizeDraft>) {
    onChange(sizes.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  }

  return (
    <div className="space-y-3">
      {sizes.length === 0 && (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
          No sizes yet. Add one so customers can order this cheesecake.
        </p>
      )}

      <DndContext
        id="admin-size-list"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={sizes.map((s) => s.key)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-3">
            {sizes.map((size, index) => (
              <SizeCard
                key={size.key}
                size={size}
                position={index + 1}
                unit={unit}
                errors={errors}
                canDrag={sizes.length > 1}
                onUpdate={(patch) => updateSize(size.key, patch)}
                onRemove={() => onChange(sizes.filter((s) => s.key !== size.key))}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>

      <Button
        type="button"
        variant="outline"
        size="lg"
        className="w-full border-dashed"
        onClick={() => onChange([...sizes, emptySize()])}
        disabled={sizes.length >= MAX_SIZES}
      >
        <Plus aria-hidden="true" />
        Add size
      </Button>
    </div>
  );
}

type CardProps = {
  size: SizeDraft;
  position: number;
  unit: LengthUnit;
  errors: Record<string, string>;
  canDrag: boolean;
  onUpdate: (patch: Partial<SizeDraft>) => void;
  onRemove: () => void;
};

function SizeCard({ size, position, unit, errors, canDrag, onUpdate, onRemove }: CardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: size.key });

  const id = (field: string) => `size-${size.key}-${field}`;
  const error = (field: string) => errors[`size:${size.key}.${field}`];
  const name = size.label.trim() || `Size ${position}`;
  const hasMeasurements =
    size.diameterMm !== null || size.heightMm !== null || size.weightG !== null;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "rounded-xl border bg-background p-3 sm:p-4",
        isDragging && "relative z-10 shadow-lg ring-2 ring-primary/30",
      )}
    >
      <div className="flex items-start gap-2">
        {canDrag && (
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={`Drag to reorder ${name}`}
            className="-ml-1 mt-6 cursor-grab touch-none rounded-lg p-2 text-muted-foreground hover:bg-muted active:cursor-grabbing"
          >
            <GripVertical aria-hidden="true" className="size-5" />
          </button>
        )}

        <div className="min-w-0 flex-1 space-y-4">
          <div>
            <Label htmlFor={id("label")}>Size name</Label>
            <Input
              id={id("label")}
              value={size.label}
              maxLength={50}
              placeholder="e.g. 6-inch, Small, Family"
              onChange={(event) => onUpdate({ label: event.target.value })}
              aria-invalid={error("label") ? true : undefined}
              aria-describedby={error("label") ? `${id("label")}-error` : undefined}
              className="mt-1.5 h-11 text-base"
            />
            {error("label") && (
              <p id={`${id("label")}-error`} className="mt-1 text-sm text-destructive">
                {error("label")}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-4">
            <PriceField
              id={id("price")}
              label="Price"
              pence={size.pricePence}
              onChange={(pricePence) => onUpdate({ pricePence })}
              error={error("pricePence")}
            />
            <WholeNumberField
              id={id("serves")}
              label="Serves"
              value={size.serves}
              onChange={(serves) => onUpdate({ serves })}
              error={error("serves")}
              stepper
            />
          </div>

          <details open={hasMeasurements} className="group">
            <summary className="cursor-pointer text-sm font-medium text-primary select-none">
              More details: size and weight
            </summary>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-4">
              <LengthField
                key={`diameter-${unit}`}
                id={id("diameter")}
                label="Diameter"
                mm={size.diameterMm}
                unit={unit}
                onChange={(diameterMm) => onUpdate({ diameterMm })}
                error={error("diameterMm")}
              />
              <LengthField
                key={`height-${unit}`}
                id={id("height")}
                label="Height"
                mm={size.heightMm}
                unit={unit}
                onChange={(heightMm) => onUpdate({ heightMm })}
                error={error("heightMm")}
              />
              <WholeNumberField
                id={id("weight")}
                label="Weight"
                value={size.weightG}
                onChange={(weightG) => onUpdate({ weightG })}
                error={error("weightG")}
                suffix="g"
              />
            </div>
          </details>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          onClick={onRemove}
          aria-label={`Remove ${name}`}
          className="mt-5 text-muted-foreground hover:text-destructive"
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}
