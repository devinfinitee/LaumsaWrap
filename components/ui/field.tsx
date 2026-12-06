"use client";

import {
  forwardRef,
  useId,
  type ComponentProps,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils/text";

const control =
  "w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 text-[14px] text-on-surface transition-colors placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60";

function describedBy(id: string, error?: string, hint?: string) {
  if (error) return `${id}-error`;
  if (hint) return `${id}-hint`;
  return undefined;
}

function FieldShell({
  id,
  label,
  error,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label
        htmlFor={id}
        className="block text-[13px] font-medium text-on-surface"
      >
        {label}
      </label>
      {children}
      {hint && !error ? (
        <p
          id={`${id}-hint`}
          className="text-[11.5px] leading-relaxed text-on-surface-variant"
        >
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-[11.5px] font-medium leading-relaxed text-on-error-container"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

type BaseProps = {
  label: string;
  error?: string;
  hint?: string;
  containerClassName?: string;
};

export const TextField = forwardRef<
  HTMLInputElement,
  BaseProps & ComponentProps<"input">
>(function TextField(
  { label, error, hint, containerClassName, id, className, ...props },
  ref,
) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <FieldShell
      id={fieldId}
      label={label}
      error={error}
      hint={hint}
      className={containerClassName}
    >
      <input
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(fieldId, error, hint)}
        className={cn(control, error && "border-error", className)}
        {...props}
      />
    </FieldShell>
  );
});

export const TextAreaField = forwardRef<
  HTMLTextAreaElement,
  BaseProps & ComponentProps<"textarea">
>(function TextAreaField(
  { label, error, hint, containerClassName, id, className, ...props },
  ref,
) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <FieldShell
      id={fieldId}
      label={label}
      error={error}
      hint={hint}
      className={containerClassName}
    >
      <textarea
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(fieldId, error, hint)}
        className={cn(
          control,
          "min-h-28 resize-y",
          error && "border-error",
          className,
        )}
        {...props}
      />
    </FieldShell>
  );
});

export const SelectField = forwardRef<
  HTMLSelectElement,
  BaseProps & ComponentProps<"select">
>(function SelectField(
  { label, error, hint, containerClassName, id, className, children, ...props },
  ref,
) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <FieldShell
      id={fieldId}
      label={label}
      error={error}
      hint={hint}
      className={containerClassName}
    >
      <select
        ref={ref}
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy(fieldId, error, hint)}
        className={cn(
          control,
          "appearance-none pr-9",
          error && "border-error",
          className,
        )}
        {...props}
      >
        {children}
      </select>
    </FieldShell>
  );
});

type CheckboxFieldProps = {
  label: ReactNode;
  description?: string;
  error?: string;
  containerClassName?: string;
} & ComponentProps<"input">;

export const CheckboxField = forwardRef<HTMLInputElement, CheckboxFieldProps>(
  function CheckboxField(
    { label, description, error, containerClassName, id, className, ...props },
    ref,
  ) {
    const generated = useId();
    const fieldId = id ?? generated;
    return (
      <div className={cn("space-y-1", containerClassName)}>
        <div className="flex items-start gap-3">
          <input
            ref={ref}
            id={fieldId}
            type="checkbox"
            aria-invalid={Boolean(error)}
            aria-describedby={describedBy(fieldId, error, description)}
            className={cn(
              "mt-0.5 size-4 shrink-0 rounded border-outline text-primary",
              className,
            )}
            {...props}
          />
          <label
            htmlFor={fieldId}
            className="text-[13px] leading-relaxed text-on-surface"
          >
            {label}
            {description ? (
              <span className="mt-0.5 block text-[11.5px] leading-relaxed text-on-surface-variant">
                {description}
              </span>
            ) : null}
          </label>
        </div>
        {error ? (
          <p
            role="alert"
            className="pl-7 text-[11.5px] font-medium text-on-error-container"
          >
            {error}
          </p>
        ) : null}
      </div>
    );
  },
);

export function InlineError({ message }: { message: string }) {
  return (
    <p role="alert" className="text-[13px] font-medium text-on-error-container">
      {message}
    </p>
  );
}
