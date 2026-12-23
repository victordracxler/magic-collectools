import { useId, type ComponentProps, type ReactNode } from "react";

const controlClass =
  "block min-h-11 w-full rounded-control border border-muted bg-sheet px-3 text-base aria-invalid:border-2 aria-invalid:border-danger disabled:opacity-60";

type FieldProps = { label: string; hint?: string; error?: string };

export function TextField({
  label,
  hint,
  error,
  ...input
}: FieldProps & Omit<ComponentProps<"input">, "id" | "className">) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");

  return (
    <Labelled id={id} label={label}>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy || undefined}
        className={controlClass}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </Labelled>
  );
}

export type Option = { value: string; label: string };

type SelectProps = Omit<ComponentProps<"select">, "id" | "className" | "onChange"> & {
  label: string;
  options: Option[];
  onValue: (value: string) => void;
};

export function SelectField({ label, options, onValue, ...select }: SelectProps) {
  const id = useId();
  return (
    <Labelled id={id} label={label}>
      <select
        id={id}
        onChange={(event) => onValue(event.target.value)}
        className={controlClass}
        {...select}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Labelled>
  );
}

function Labelled({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}
