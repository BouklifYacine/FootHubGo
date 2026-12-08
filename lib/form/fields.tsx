"use client";

import { createFormHookContexts } from "@tanstack/react-form";
import { useId, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker, DateTimePicker } from "@/components/ui/date-picker";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useIsMobile } from "@/hooks/use-mobile";

export const { fieldContext, formContext, useFieldContext, useFormContext } =
  createFormHookContexts();

type BaseProps = { label: string; description?: ReactNode; className?: string };

/**
 * Accessibility of the current field: an id unique on the page (two forms can share a field name),
 * the errors once the field was touched or the form submitted (strings from field validators or
 * Standard Schema issues from zod form validators), and the props of the control: `aria-invalid`
 * only while an error shows, `aria-describedby` pointing at the description and the error.
 */
export function useFieldA11y(hasDescription = false) {
  const field = useFieldContext<unknown>();
  const id = useId();
  const { errors, isTouched } = field.state.meta;
  const showErrors = isTouched || field.form.state.submissionAttempts > 0;
  const normalized = showErrors
    ? errors.map((error) => ({
        message: typeof error === "string" ? error : (error as { message?: string })?.message,
      }))
    : [];
  const invalid = normalized.length > 0;
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const describedBy = [hasDescription && descriptionId, invalid && errorId].filter(Boolean).join(" ") || undefined;
  return {
    id,
    errors: normalized,
    invalid,
    descriptionId,
    errorId,
    /** Spread on the input / textarea / trigger. */
    controlProps: { id, "aria-invalid": invalid || undefined, "aria-describedby": describedBy },
  };
}

type FieldA11y = ReturnType<typeof useFieldA11y>;

function FieldShell({
  label,
  description,
  className,
  children,
  orientation = "vertical",
  a11y,
}: BaseProps & { children: ReactNode; orientation?: "vertical" | "horizontal"; a11y: FieldA11y }) {
  return (
    <Field data-invalid={a11y.invalid} orientation={orientation} className={className}>
      <FieldLabel htmlFor={a11y.id}>{label}</FieldLabel>
      {children}
      {description && <FieldDescription id={a11y.descriptionId}>{description}</FieldDescription>}
      <FieldError id={a11y.errorId} errors={a11y.errors} />
    </Field>
  );
}

export function TextField({
  type = "text",
  placeholder,
  inputMode,
  autoComplete,
  ...props
}: BaseProps & {
  type?: "text" | "email" | "password" | "url";
  placeholder?: string;
  inputMode?: "numeric" | "email" | "text";
  autoComplete?: string;
}) {
  const field = useFieldContext<string>();
  const a11y = useFieldA11y(Boolean(props.description));
  return (
    <FieldShell {...props} a11y={a11y}>
      <Input
        {...a11y.controlProps}
        name={field.name}
        type={type}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete}
        value={field.state.value ?? ""}
        onBlur={field.handleBlur}
        onChange={(e) => field.handleChange(e.target.value)}
      />
    </FieldShell>
  );
}

/** Empty input => `undefined` (so optional numbers can be cleared). */
export function NumberField({
  min,
  max,
  step,
  placeholder,
  ...props
}: BaseProps & { min?: number; max?: number; step?: number; placeholder?: string }) {
  const field = useFieldContext<number | undefined>();
  const a11y = useFieldA11y(Boolean(props.description));
  return (
    <FieldShell {...props} a11y={a11y}>
      <Input
        {...a11y.controlProps}
        name={field.name}
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        value={field.state.value ?? ""}
        onBlur={field.handleBlur}
        onChange={(e) =>
          field.handleChange(e.target.value === "" ? undefined : e.target.valueAsNumber)
        }
      />
    </FieldShell>
  );
}

export function TextareaField({
  placeholder,
  rows = 4,
  ...props
}: BaseProps & { placeholder?: string; rows?: number }) {
  const field = useFieldContext<string | undefined>();
  const a11y = useFieldA11y(Boolean(props.description));
  return (
    <FieldShell {...props} a11y={a11y}>
      <Textarea
        {...a11y.controlProps}
        name={field.name}
        rows={rows}
        placeholder={placeholder}
        value={field.state.value ?? ""}
        onBlur={field.handleBlur}
        onChange={(e) => field.handleChange(e.target.value)}
      />
    </FieldShell>
  );
}

export type Option<T extends string = string> = { value: T; label: string };

export function SelectField({
  options,
  placeholder = "Choisir",
  ...props
}: BaseProps & { options: readonly Option[]; placeholder?: string }) {
  const field = useFieldContext<string | undefined>();
  const a11y = useFieldA11y(Boolean(props.description));
  return (
    <FieldShell {...props} a11y={a11y}>
      <Select
        name={field.name}
        value={field.state.value ?? ""}
        onValueChange={(value) => field.handleChange(value)}
      >
        <SelectTrigger {...a11y.controlProps} onBlur={field.handleBlur} className="w-full">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FieldShell>
  );
}

export function CheckboxField(props: BaseProps) {
  const field = useFieldContext<boolean>();
  const a11y = useFieldA11y(Boolean(props.description));
  return (
    <FieldShell {...props} a11y={a11y} orientation="horizontal">
      <Checkbox
        {...a11y.controlProps}
        name={field.name}
        checked={field.state.value}
        onCheckedChange={(checked) => field.handleChange(checked === true)}
        onBlur={field.handleBlur}
      />
    </FieldShell>
  );
}

const pad = (value: number) => String(value).padStart(2, "0");
const toDateInput = (date?: Date) => (date ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` : "");
const toTimeInput = (date?: Date) => (date ? `${pad(date.getHours())}:${pad(date.getMinutes())}` : "");

/** "2026-10-12" + "15:00" (local time) -> Date, or undefined while incomplete. */
function fromInputs(day: string, time: string) {
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month || !date) return undefined;
  const [hours = 0, minutes = 0] = time ? time.split(":").map(Number) : [];
  return new Date(year, month - 1, date, hours, minutes);
}

/**
 * Date (and time) field. Phones get the native date / time inputs (the system wheel, no popover
 * inside a sheet); desktops keep the calendar popover. Past dates are allowed on both (editing an
 * old event, an injury that started last week): the zod schema decides what is valid.
 */
export function DateField({ withTime = false, ...props }: BaseProps & { withTime?: boolean }) {
  const field = useFieldContext<Date | undefined>();
  const a11y = useFieldA11y(Boolean(props.description));
  const isMobile = useIsMobile();
  const value = field.state.value;

  if (isMobile) {
    return (
      <FieldShell {...props} a11y={a11y}>
        <div className={withTime ? "grid grid-cols-[1fr_auto] gap-2" : undefined}>
          <Input
            {...a11y.controlProps}
            name={field.name}
            type="date"
            value={toDateInput(value)}
            onBlur={field.handleBlur}
            onChange={(e) => field.handleChange(fromInputs(e.target.value, withTime ? toTimeInput(value) || "18:00" : ""))}
          />
          {withTime && (
            <Input
              aria-label={`${props.label} : heure`}
              aria-invalid={a11y.controlProps["aria-invalid"]}
              type="time"
              value={toTimeInput(value)}
              onChange={(e) => field.handleChange(fromInputs(toDateInput(value ?? new Date()), e.target.value))}
            />
          )}
        </div>
      </FieldShell>
    );
  }

  return (
    <FieldShell {...props} a11y={a11y}>
      {withTime ? (
        <DateTimePicker
          {...a11y.controlProps}
          value={value}
          onChange={(date) => field.handleChange(date)}
          onBlur={field.handleBlur}
        />
      ) : (
        <DatePicker
          {...a11y.controlProps}
          date={value}
          onSelect={(date) => field.handleChange(date)}
          onBlur={field.handleBlur}
        />
      )}
    </FieldShell>
  );
}

export function SubmitButton({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const form = useFormContext();
  return (
    <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting] as const}>
      {([canSubmit, isSubmitting]) => (
        <Button type="submit" disabled={!canSubmit || isSubmitting} className={className}>
          {isSubmitting && <Loader2 className="size-4 animate-spin" />}
          {children}
        </Button>
      )}
    </form.Subscribe>
  );
}
