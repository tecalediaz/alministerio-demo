"use client";

/**
 * Formularios de edición inline para cada tipo de ítem del documento.
 * Cada uno recibe los valores iniciales, llama onSave con los valores actualizados
 * y onCancel para descartar.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { PendingLabel } from "@/components/button-spinner";
import { Select } from "@/components/select";
import { PasswordRevealInput } from "@/components/password-input";
import {
  inferSocialProfileUrl,
  sanitizeSocialHandle,
} from "@/lib/social-account-doc/infer-profile-url";
import type {
  StructuredSocialAccountDoc,
  SocialNetwork,
  TeamMember,
  SocialAccountContact,
} from "@/lib/social-account-doc/schema";

// ── Shared primitives ──────────────────────────────────────────────────────────
function Label({ children }: { children: ReactNode }) {
  return (
    <label className="block text-[11px] font-bold uppercase tracking-wide text-[var(--muted)]">
      {children}
    </label>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

const inputCls =
  "mt-0.5 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus:ring-2 focus:ring-[var(--accent)]/40";

function Inp({
  value,
  onChange,
  placeholder,
  type = "text",
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      className={`${inputCls} disabled:opacity-50 disabled:cursor-not-allowed`}
    />
  );
}

function Txt({
  value,
  onChange,
  placeholder,
  rows = 4,
  mono,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
  mono?: boolean;
  disabled?: boolean;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      disabled={disabled}
      className={`${inputCls} ${mono ? "font-mono" : ""} resize-y disabled:cursor-not-allowed disabled:opacity-50`}
    />
  );
}

function EditActions({
  onSave,
  onCancel,
  pending,
  formLocked,
}: {
  onSave: () => void;
  onCancel: () => void;
  /** Guardando: spinner en Aplicar y todo deshabilitado */
  pending?: boolean;
  /** Otra operación (p. ej. eliminar): sin spinner en Aplicar, formulario igual bloqueado */
  formLocked?: boolean;
}) {
  const savePending = Boolean(pending);
  const locked = savePending || Boolean(formLocked);
  return (
    <div className="mt-4 flex gap-2">
      <button
        type="button"
        onClick={onSave}
        disabled={locked}
        className="inline-flex min-h-[36px] items-center justify-center rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] hover:opacity-90 transition disabled:opacity-60"
      >
        <PendingLabel pending={savePending} idle="Aplicar" busyLabel="Guardando…" variant="primary" />
      </button>
      <button
        type="button"
        onClick={onCancel}
        disabled={locked}
        className="rounded-lg border border-[var(--border)] px-4 py-2 text-xs font-medium text-[var(--muted)] hover:text-[var(--foreground)] transition disabled:opacity-50"
      >
        Cancelar
      </button>
    </div>
  );
}

// ── Section inline editor ──────────────────────────────────────────────────────
export type SectionValue = StructuredSocialAccountDoc["sections"][number];

export function InlineEditSection({
  section,
  onSave,
  onCancel,
  pending,
}: {
  section: SectionValue;
  onSave: (s: SectionValue) => void;
  onCancel: () => void;
  pending?: boolean;
}) {
  const [title, setTitle] = useState(section.title);
  const [body, setBody] = useState(section.bodyMarkdown);
  const [tags, setTags] = useState((section.tags ?? []).join(", "));

  return (
    <div className="space-y-3 rounded-xl border border-[var(--accent)]/30 bg-[var(--background)]/80 p-4">
      <Field label="Título de sección">
        <Inp value={title} onChange={setTitle} placeholder="Identidad y voz" />
      </Field>
      <Field label="Contenido (Markdown)">
        <Txt value={body} onChange={setBody} rows={7} mono placeholder="## Tono&#10;- Institucional pero cercano…" />
      </Field>
      <Field label="Etiquetas (separadas por coma)">
        <Inp value={tags} onChange={setTags} placeholder="tono, identidad" />
      </Field>
      <EditActions
        onSave={() =>
          onSave({
            id: section.id,
            title: title.trim() || section.title,
            bodyMarkdown: body,
            tags:
              tags.split(",").map((t) => t.trim()).filter(Boolean).length > 0
                ? tags.split(",").map((t) => t.trim()).filter(Boolean)
                : undefined,
          })
        }
        onCancel={onCancel}
        pending={pending}
      />
    </div>
  );
}

// ── Network inline editor ──────────────────────────────────────────────────────
const PLATFORMS: { value: SocialNetwork["platform"]; label: string }[] = [
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "FACEBOOK", label: "Facebook" },
  { value: "X", label: "X (Twitter)" },
  { value: "TIKTOK", label: "TikTok" },
];

export function InlineEditNetwork({
  network,
  onSave,
  onCancel,
  pending,
  formLocked,
  showNotesField = true,
}: {
  network: SocialNetwork;
  onSave: (n: SocialNetwork) => void;
  onCancel: () => void;
  pending?: boolean;
  formLocked?: boolean;
  /** Si es false, no se muestra el campo y al guardar se conservan las notas ya guardadas. */
  showNotesField?: boolean;
}) {
  const [platform, setPlatform] = useState<SocialNetwork["platform"]>(network.platform);
  const [username, setUsername] = useState(network.username ?? "");
  const [password, setPassword] = useState(network.password ?? "");
  const [profileUrl, setProfileUrl] = useState(
    () =>
      network.profileUrl ??
      inferSocialProfileUrl(network.platform, network.username ?? "") ??
      "",
  );
  const [notes, setNotes] = useState(network.notes ?? "");

  const prevPlatformRef = useRef(platform);
  const prevUsernameRef = useRef(username);

  useEffect(() => {
    const oldInf =
      inferSocialProfileUrl(prevPlatformRef.current, prevUsernameRef.current) ?? "";
    const newInf = inferSocialProfileUrl(platform, username) ?? "";

    setProfileUrl((prev) => {
      const pt = prev.trim();
      if (!newInf) {
        if (!pt || (oldInf !== "" && pt === oldInf)) return "";
        return prev;
      }
      if (!pt || (oldInf !== "" && pt === oldInf)) return newInf;
      return prev;
    });

    prevPlatformRef.current = platform;
    prevUsernameRef.current = username;
  }, [platform, username]);

  const fieldsDisabled = Boolean(pending) || Boolean(formLocked);

  return (
    <div className="space-y-3 rounded-xl border border-[var(--accent)]/30 bg-[var(--background)]/80 p-4">
      <Field label="Plataforma">
        <Select
          value={platform}
          onChange={(v) => setPlatform(v as SocialNetwork["platform"])}
          disabled={fieldsDisabled}
          aria-label="Plataforma"
          options={PLATFORMS.map((p) => ({
            value: p.value,
            label: p.label,
          }))}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Usuario">
          <Inp value={username} onChange={setUsername} placeholder="@ministerio.demo" disabled={fieldsDisabled} />
        </Field>
        <Field label="Contraseña">
          <PasswordRevealInput
            value={password}
            onChange={setPassword}
            placeholder="••••••••"
            disabled={fieldsDisabled}
            autoComplete="off"
          />
        </Field>
      </div>
      <Field label="URL del perfil">
        <Inp value={profileUrl} onChange={setProfileUrl} placeholder="https://www.instagram.com/…" disabled={fieldsDisabled} />
      </Field>
      {showNotesField ? (
        <Field label="Notas">
          <Inp value={notes} onChange={setNotes} placeholder="Cuenta verificada, solo contenido institucional…" disabled={fieldsDisabled} />
        </Field>
      ) : null}
      <EditActions
        onSave={() => {
          const handle = sanitizeSocialHandle(username);
          const trimmedProfile = profileUrl.trim();
          const inferred = inferSocialProfileUrl(platform, username);
          onSave({
            platform,
            username: handle || undefined,
            password: password.trim() || undefined,
            profileUrl: trimmedProfile || inferred || undefined,
            notes: showNotesField ? notes.trim() || undefined : network.notes,
          });
        }}
        onCancel={onCancel}
        pending={pending}
        formLocked={formLocked}
      />
    </div>
  );
}

// ── Team member inline editor ──────────────────────────────────────────────────
export function InlineEditTeam({
  member,
  onSave,
  onCancel,
  pending,
  formLocked,
}: {
  member: TeamMember;
  onSave: (m: TeamMember) => void;
  onCancel: () => void;
  pending?: boolean;
  formLocked?: boolean;
}) {
  const [role, setRole] = useState(member.role);
  const [name, setName] = useState(member.name);
  const [email, setEmail] = useState(member.email ?? "");
  const [phone, setPhone] = useState(member.phone ?? "");

  const fieldsDisabled = Boolean(pending) || Boolean(formLocked);

  return (
    <div className="space-y-3 rounded-xl border border-[var(--accent)]/30 bg-[var(--background)]/80 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Cargo / Rol">
          <Inp value={role} onChange={setRole} placeholder="Jefe de área" disabled={fieldsDisabled} />
        </Field>
        <Field label="Nombre y apellido">
          <Inp value={name} onChange={setName} placeholder="Juan Pérez" disabled={fieldsDisabled} />
        </Field>
        <Field label="Correo">
          <Inp type="email" value={email} onChange={setEmail} placeholder="jperez@demo.example" disabled={fieldsDisabled} />
        </Field>
        <Field label="Teléfono">
          <Inp value={phone} onChange={setPhone} placeholder="380-XXX-XXXX" disabled={fieldsDisabled} />
        </Field>
      </div>
      <EditActions
        onSave={() =>
          onSave({
            role: role.trim() || member.role,
            name: name.trim() || member.name,
            email: email.trim() || undefined,
            phone: phone.trim() || undefined,
          })
        }
        onCancel={onCancel}
        pending={pending}
        formLocked={formLocked}
      />
    </div>
  );
}

// ── Contact inline editor ──────────────────────────────────────────────────────
export function InlineEditContact({
  contact,
  onSave,
  onCancel,
  pending,
  formLocked,
}: {
  contact: SocialAccountContact;
  onSave: (c: SocialAccountContact) => void;
  onCancel: () => void;
  pending?: boolean;
  formLocked?: boolean;
}) {
  const [heading, setHeading] = useState(contact.heading ?? "");
  const termsInitial =
    contact.terms && contact.terms.length > 0
      ? contact.terms.join("\n")
      : (contact.name ?? "");
  const [termsText, setTermsText] = useState(termsInitial);
  const [guidelines, setGuidelines] = useState(contact.sensitiveGuidelines ?? "");

  const fieldsDisabled = Boolean(pending) || Boolean(formLocked);

  return (
    <div className="space-y-3 rounded-xl border border-[var(--accent)]/30 bg-[var(--background)]/80 p-4">
      <div className="space-y-3">
        <Field label="Título / ámbito">
          <Inp
            value={heading}
            onChange={setHeading}
            placeholder="Ej. Dirección General del Consejo de Discapacidad"
            disabled={fieldsDisabled}
          />
        </Field>
        <Field label="Términos (uno por línea)">
          <Txt
            value={termsText}
            onChange={setTermsText}
            rows={8}
            placeholder={
              "Persona con discapacidad\nPersona ciega\nPersona con discapacidad auditiva\n…"
            }
            disabled={fieldsDisabled}
          />
        </Field>
        <Field label="Temas sensibles / qué no publicar">
          <Txt
            value={guidelines}
            onChange={setGuidelines}
            rows={5}
            placeholder="Ej. no publicar entregas de baño adaptado, módulos alimentarios, electrodomésticos…"
            disabled={fieldsDisabled}
          />
        </Field>
      </div>

      <EditActions
        onSave={() => {
          const lines = termsText
            .split("\n")
            .map((l) => l.trim())
            .filter((l) => l.length > 0);
          onSave({
            heading: heading.trim() || undefined,
            terms: lines.length > 0 ? lines : undefined,
            sensitiveGuidelines: guidelines.trim() || undefined,
          });
        }}
        onCancel={onCancel}
        pending={pending}
        formLocked={formLocked}
      />
    </div>
  );
}

// ── Highlight inline editor ────────────────────────────────────────────────────
export type HighlightValue = StructuredSocialAccountDoc["highlights"][number];

export function InlineEditHighlight({
  highlight,
  onSave,
  onCancel,
  pending,
  formLocked,
}: {
  highlight: HighlightValue;
  onSave: (h: HighlightValue) => void;
  onCancel: () => void;
  pending?: boolean;
  formLocked?: boolean;
}) {
  const [label, setLabel] = useState(highlight.label);
  const [value, setValue] = useState(highlight.value);
  const [barPercent, setBarPercent] = useState(
    highlight.barPercent !== undefined ? String(highlight.barPercent) : "",
  );

  const fieldsDisabled = Boolean(pending) || Boolean(formLocked);

  return (
    <div className="space-y-3 rounded-xl border border-[var(--accent)]/30 bg-[var(--background)]/80 p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Etiqueta">
          <Inp value={label} onChange={setLabel} placeholder="Frecuencia" disabled={fieldsDisabled} />
        </Field>
        <Field label="Notas">
          <Inp value={value} onChange={setValue} placeholder="Notas o detalle" disabled={fieldsDisabled} />
        </Field>
        <Field label="Barra % (0-100)">
          <Inp type="number" value={barPercent} onChange={setBarPercent} placeholder="75" disabled={fieldsDisabled} />
        </Field>
      </div>
      <EditActions
        onSave={() => {
          const bp =
            barPercent !== "" && !isNaN(Number(barPercent))
              ? Math.min(100, Math.max(0, Number(barPercent)))
              : undefined;
          onSave({
            label: label.trim() || highlight.label,
            value: value.trim() || highlight.value,
            barPercent: bp,
          });
        }}
        onCancel={onCancel}
        pending={pending}
        formLocked={formLocked}
      />
    </div>
  );
}

// ── Admin action buttons (Edit + Delete) ───────────────────────────────────────
export function AdminItemActions({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <button
        type="button"
        onClick={onEdit}
        className="flex size-7 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--muted-bg)]/60 hover:text-[var(--foreground)] transition"
        aria-label="Editar"
      >
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M11.5 2.5a1.41 1.41 0 012 2L5 13H2.5v-2.5L11.5 2.5z" />
        </svg>
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="flex size-7 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-red-500/10 hover:text-red-500 transition"
        aria-label="Eliminar"
      >
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M2 4h12M5 4V3a1 1 0 011-1h4a1 1 0 011 1v1M10 8v4M6 8v4M3 4l.7 9a1 1 0 001 .9h6.6a1 1 0 001-.9L13 4" />
        </svg>
      </button>
    </div>
  );
}
