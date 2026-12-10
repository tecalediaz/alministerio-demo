"use client";

import { useId, useState } from "react";
import { IconEye, IconEyeOff } from "@/components/ui/icons";

const passwordRevealInputCls = "input pr-10";

function RevealButton({
  visible,
  onToggle,
  disabled,
}: {
  visible: boolean;
  onToggle: () => void;
  disabled?: boolean;
}) {
  const label = visible ? "Ocultar contraseña" : "Mostrar contraseña";
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      aria-label={label}
      aria-pressed={visible}
      title={label}
      className="btn btn-ghost btn-icon btn-sm absolute right-1 top-1/2 -translate-y-1/2 text-[var(--muted)]"
    >
      {visible ? <IconEyeOff /> : <IconEye />}
    </button>
  );
}

/** Input controlado con botón ojo (p. ej. modales de edición). */
export function PasswordRevealInput({
  value,
  onChange,
  disabled,
  placeholder,
  className,
  autoComplete = "new-password",
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        type={visible ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        autoComplete={autoComplete}
        spellCheck={false}
        className={className ?? passwordRevealInputCls}
      />
      <RevealButton
        visible={visible}
        onToggle={() => setVisible((v) => !v)}
        disabled={disabled}
      />
    </div>
  );
}

export function PasswordInput({
  name,
  id,
  required,
  minLength,
  autoComplete,
  className,
  label,
  autoFocus,
}: {
  name: string;
  id?: string;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
  className?: string;
  label: string;
  autoFocus?: boolean;
}) {
  const genId = useId();
  const inputId = id ?? genId;
  const [visible, setVisible] = useState(false);

  return (
    <div className="min-w-0">
      <label htmlFor={inputId} className="field-label">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          name={name}
          type={visible ? "text" : "password"}
          required={required}
          minLength={minLength}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          spellCheck={false}
          className={className ?? passwordRevealInputCls}
        />
        <RevealButton visible={visible} onToggle={() => setVisible((v) => !v)} />
      </div>
    </div>
  );
}
