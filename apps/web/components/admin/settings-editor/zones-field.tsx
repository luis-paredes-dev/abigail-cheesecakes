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

import { PriceField } from "@/components/admin/product-editor/number-fields";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import { emptyZone, MAX_ZONES, type ZoneDraft } from "./form-state";

type Props = {
  zones: ZoneDraft[];
  onChange: (zones: ZoneDraft[]) => void;
  /** Keyed "zone:<key>.<field>". */
  errors: Record<string, string>;
};

/** Delivery area cards: drag to reorder, switch on/off, add, delete unused ones. */
export function ZonesField({ zones, onChange, errors }: Props) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) {
      return;
    }
    const from = zones.findIndex((z) => z.key === active.id);
    const to = zones.findIndex((z) => z.key === over.id);
    onChange(arrayMove(zones, from, to));
  }

  function updateZone(key: string, patch: Partial<ZoneDraft>) {
    onChange(zones.map((z) => (z.key === key ? { ...z, ...patch } : z)));
  }

  const activeCount = zones.filter((z) => z.isActive).length;

  return (
    <div className="space-y-3">
      {activeCount === 0 && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
          No delivery areas are switched on, so customers can only choose pickup.
        </p>
      )}

      <DndContext
        id="admin-zone-list"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={zones.map((z) => z.key)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-3">
            {zones.map((zone, index) => (
              <ZoneCard
                key={zone.key}
                zone={zone}
                position={index + 1}
                errors={errors}
                canDrag={zones.length > 1}
                onUpdate={(patch) => updateZone(zone.key, patch)}
                onRemove={() => onChange(zones.filter((z) => z.key !== zone.key))}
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
        onClick={() => onChange([...zones, emptyZone()])}
        disabled={zones.length >= MAX_ZONES}
      >
        <Plus aria-hidden="true" />
        Add delivery area
      </Button>
    </div>
  );
}

type CardProps = {
  zone: ZoneDraft;
  position: number;
  errors: Record<string, string>;
  canDrag: boolean;
  onUpdate: (patch: Partial<ZoneDraft>) => void;
  onRemove: () => void;
};

function ZoneCard({ zone, position, errors, canDrag, onUpdate, onRemove }: CardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: zone.key });

  const id = (field: string) => `zone-${zone.key}-${field}`;
  const error = (field: string) => errors[`zone:${zone.key}.${field}`];
  const name = zone.name.trim() || `Area ${position}`;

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

        <div className={cn("min-w-0 flex-1 space-y-4", !zone.isActive && "opacity-60")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor={id("name")}>Area name</Label>
              <Input
                id={id("name")}
                value={zone.name}
                maxLength={60}
                placeholder="e.g. Local (up to 2 miles)"
                onChange={(event) => onUpdate({ name: event.target.value })}
                aria-invalid={error("name") ? true : undefined}
                className="mt-1.5 h-11 text-base"
              />
              {error("name") && <p className="mt-1 text-sm text-destructive">{error("name")}</p>}
            </div>
            <div>
              <Label htmlFor={id("description")}>
                Description <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id={id("description")}
                value={zone.description}
                maxLength={200}
                placeholder="e.g. Bike delivery within 2 miles"
                onChange={(event) => onUpdate({ description: event.target.value })}
                className="mt-1.5 h-11 text-base"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <PriceField
              id={id("fee")}
              label="Delivery fee"
              pence={zone.feePence}
              onChange={(feePence) => onUpdate({ feePence })}
              error={error("feePence")}
            />
            <div className="flex items-center gap-3 pb-2">
              <span id={id("active-label")} className="text-sm">
                {zone.isActive ? "Offered to customers" : "Switched off"}
              </span>
              <Switch
                size="lg"
                checked={zone.isActive}
                onCheckedChange={(isActive) => onUpdate({ isActive })}
                aria-labelledby={id("active-label")}
              />
            </div>
          </div>

          {zone.orderCount > 0 && (
            <p className="text-xs text-muted-foreground">
              Used by {zone.orderCount} {zone.orderCount === 1 ? "order" : "orders"}, so it can be
              switched off but not deleted.
            </p>
          )}
        </div>

        {zone.orderCount === 0 && (
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            onClick={onRemove}
            aria-label={`Delete ${name}`}
            className="mt-5 text-muted-foreground hover:text-destructive"
          >
            <Trash2 aria-hidden="true" />
          </Button>
        )}
      </div>
    </li>
  );
}
