"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";

import {
  lengthUnitToMm,
  mmToLengthUnit,
  parsePriceToPence,
  penceToPriceText,
  type LengthUnit,
} from "@abigail/shared";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/*
 * Number inputs for the product editor. Each one keeps the text Abigail is typing
 * ("48." on the way to "48.50") and reports a clean number — or null when the box
 * is empty or not a number — to the editor.
 */

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="mt-1 text-sm text-destructive">
      {message}
    </p>
  ) : null;
}

type PriceFieldProps = {
  id: string;
  label: string;
  pence: number | null;
  onChange: (pence: number | null) => void;
  error?: string;
};

/** £ amount with − / + buttons in £1 steps. */
export function PriceField({ id, label, pence, onChange, error }: PriceFieldProps) {
  const [text, setText] = useState(pence === null ? "" : penceToPriceText(pence));

  function setFromText(value: string) {
    setText(value);
    onChange(parsePriceToPence(value));
  }

  function step(deltaPence: number) {
    const next = Math.max(0, (parsePriceToPence(text) ?? 0) + deltaPence);
    setText(penceToPriceText(next));
    onChange(next);
  }

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="mt-1.5 flex items-center gap-1.5">
        <Button type="button" variant="outline" size="icon-lg" onClick={() => step(-100)}>
          <Minus aria-hidden="true" />
          <span className="sr-only">£1 less</span>
        </Button>
        <div className="relative w-28">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
          >
            £
          </span>
          <Input
            id={id}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={text}
            onChange={(event) => setFromText(event.target.value)}
            onBlur={() => {
              const parsed = parsePriceToPence(text);
              if (parsed !== null) {
                setText(penceToPriceText(parsed));
              }
            }}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className="h-11 pl-7 text-center text-base tabular-nums"
          />
        </div>
        <Button type="button" variant="outline" size="icon-lg" onClick={() => step(100)}>
          <Plus aria-hidden="true" />
          <span className="sr-only">£1 more</span>
        </Button>
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

type WholeNumberFieldProps = {
  id: string;
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  error?: string;
  /** Shows − / + buttons. */
  stepper?: boolean;
  suffix?: string;
  placeholder?: string;
};

/** A whole number such as "serves 8" or "950 g". Empty means "not given". */
export function WholeNumberField({
  id,
  label,
  value,
  onChange,
  error,
  stepper = false,
  suffix,
  placeholder,
}: WholeNumberFieldProps) {
  const [text, setText] = useState(value === null ? "" : String(value));

  function setFromText(next: string) {
    setText(next);
    const parsed = Number(next);
    onChange(next.trim() === "" || !Number.isInteger(parsed) ? null : parsed);
  }

  function step(delta: number) {
    const next = Math.max(1, (value ?? 0) + delta);
    setText(String(next));
    onChange(next);
  }

  const input = (
    <div className="relative w-24">
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        step={1}
        placeholder={placeholder}
        value={text}
        onChange={(event) => setFromText(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={`h-11 text-center text-base tabular-nums ${suffix ? "pr-7" : ""}`}
      />
      {suffix && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground"
        >
          {suffix}
        </span>
      )}
    </div>
  );

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="mt-1.5 flex items-center gap-1.5">
        {stepper && (
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            onClick={() => step(-1)}
            disabled={value === null || value <= 1}
          >
            <Minus aria-hidden="true" />
            <span className="sr-only">One less</span>
          </Button>
        )}
        {input}
        {stepper && (
          <Button type="button" variant="outline" size="icon-lg" onClick={() => step(1)}>
            <Plus aria-hidden="true" />
            <span className="sr-only">One more</span>
          </Button>
        )}
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

type LengthFieldProps = {
  id: string;
  label: string;
  mm: number | null;
  unit: LengthUnit;
  onChange: (mm: number | null) => void;
  error?: string;
};

/**
 * A length typed in cm or inches and stored in millimetres.
 * ⚠️ Give it key={unit} where it's used, so switching units redraws the box from
 * the stored millimetres (switching back and forth never changes the saved value).
 */
export function LengthField({ id, label, mm, unit, onChange, error }: LengthFieldProps) {
  const [text, setText] = useState(mm === null ? "" : String(mmToLengthUnit(mm, unit)));

  function setFromText(next: string) {
    setText(next);
    const parsed = Number(next);
    onChange(next.trim() === "" || !(parsed > 0) ? null : lengthUnitToMm(parsed, unit));
  }

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <div className="relative mt-1.5 w-28">
        <Input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          step={unit === "cm" ? 0.1 : 0.25}
          value={text}
          onChange={(event) => setFromText(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-11 pr-9 text-center text-base tabular-nums"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground"
        >
          {unit}
        </span>
      </div>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}
