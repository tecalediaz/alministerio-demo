"use client";

/**
 * Campos de edición de cada tipo de ítem del documento de una cuenta.
 * Son controlados: el estado (borrador) vive en el diálogo que los usa, así se
 * conserva aunque el diálogo se oculte para pedir una confirmación.
 */

import { useId } from "react";
import { Select } from "@/components/select";
import { PasswordRevealInput } from "@/components/password-input";
import { Field } from "@/components/ui/field";
import {
  inferSocialProfileUrl,
  sanitizeSocialHandle,
} from "@/lib/social-account-doc/infer-profile-url";
import type { ClientSocialNetwork } from "@/lib/social-account-doc/client-doc";
import { isSafeProfileUrl } from "@/lib/social-account-doc/profile-url";
import type {
  SocialAccountContact,
  SocialNetwork,
  TeamMember,
} from "@/lib/social-account-doc/schema";

// ── Red ────────────────────────────────────────────────────────────────────────
const PLATFORMS: { value: SocialNetwork["platform"]; label: string }[] = [
  { value: "INSTAGRAM", label: "Instagram" },
  { value: "FACEBOOK", label: "Facebook" },
  { value: "X", label: "X (Twitter)" },
  { value: "TIKTOK", label: "TikTok" },
];

export type NetworkDraft = {
  platform: SocialNetwork["platform"];
  username: string;
  /** Contraseña nueva. Vacía conserva la guardada (si hay). */
  password: string;
  /** Referencia a la contraseña guardada; el valor nunca llega al formulario. */
  passwordRef?: string;
  /** Quitar la contraseña guardada al guardar. */
  clearPassword: boolean;
  profileUrl: string;
  notes: string;
};

export function networkDraftFrom(network: ClientSocialNetwork): NetworkDraft {
  return {
    platform: network.platform,
    username: network.username ?? "",
    password: network.newPassword ?? "",
    passwordRef: network.passwordRef,
    clearPassword: false,
    profileUrl:
      network.profileUrl ??
      inferSocialProfileUrl(network.platform, network.username ?? "") ??
      "",
    notes: network.notes ?? "",
  };
}

export function networkFromDraft(draft: NetworkDraft): ClientSocialNetwork {
  const handle = sanitizeSocialHandle(draft.username);
  const trimmedProfile = draft.profileUrl.trim();
  const inferred = inferSocialProfileUrl(draft.platform, draft.username);
  const newPassword = draft.password.trim() || undefined;
  const passwordRef = !newPassword && !draft.clearPassword ? draft.passwordRef : undefined;
  return {
    platform: draft.platform,
    username: handle || undefined,
    newPassword,
    passwordRef,
    hasPassword: !!newPassword || !!passwordRef,
    profileUrl: trimmedProfile || inferred || undefined,
    notes: draft.notes.trim() || undefined,
  };
}

/** Mismo criterio que el servidor; el servidor vuelve a validar al guardar. */
export function networkDraftError(draft: NetworkDraft): string | null {
  const url = draft.profileUrl.trim();
  if (url && !isSafeProfileUrl(url)) return "Tiene que empezar con https:// o http://.";
  return null;
}

/**
 * Al cambiar plataforma o usuario, la URL del perfil se recalcula solo si estaba
 * vacía o era la que se había deducido antes (no pisa una URL escrita a mano).
 */
function withInferredProfile(prev: NetworkDraft, next: NetworkDraft): NetworkDraft {
  const oldInf = inferSocialProfileUrl(prev.platform, prev.username) ?? "";
  const newInf = inferSocialProfileUrl(next.platform, next.username) ?? "";
  const current = prev.profileUrl.trim();
  const wasInferred = !current || (oldInf !== "" && current === oldInf);
  if (!wasInferred) return next;
  return { ...next, profileUrl: newInf };
}

export function NetworkFields({
  draft,
  onChange,
  profileUrlError,
}: {
  draft: NetworkDraft;
  onChange: (next: NetworkDraft) => void;
  profileUrlError?: string | null;
}) {
  const id = useId();
  const hasStored = !!draft.passwordRef;
  const keepsStored = hasStored && !draft.clearPassword && !draft.password;
  return (
    <div className="grid gap-3">
      <Field label="Plataforma" htmlFor={`${id}-platform`}>
        <Select
          id={`${id}-platform`}
          value={draft.platform}
          onChange={(v) =>
            onChange(
              withInferredProfile(draft, { ...draft, platform: v as SocialNetwork["platform"] }),
            )
          }
          aria-label="Plataforma"
          options={PLATFORMS}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Usuario" htmlFor={`${id}-user`}>
          <input
            id={`${id}-user`}
            className="input"
            value={draft.username}
            onChange={(e) =>
              onChange(withInferredProfile(draft, { ...draft, username: e.target.value }))
            }
            placeholder="@ministerio.demo"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
          />
        </Field>
        <Field
          label="Contraseña"
          help={keepsStored ? "Dejala vacía para conservar la guardada." : undefined}
        >
          <PasswordRevealInput
            value={draft.password}
            onChange={(password) =>
              onChange({ ...draft, password, clearPassword: password ? false : draft.clearPassword })
            }
            placeholder={hasStored && !draft.clearPassword ? "Sin cambios" : "••••••••"}
            autoComplete="off"
            disabled={draft.clearPassword}
          />
          {hasStored ? (
            <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-[13px] text-[var(--muted)]">
              <input
                type="checkbox"
                checked={draft.clearPassword}
                onChange={(e) =>
                  onChange({ ...draft, clearPassword: e.target.checked, password: e.target.checked ? "" : draft.password })
                }
                className="size-4 accent-[var(--accent)]"
              />
              Quitar la contraseña guardada
            </label>
          ) : null}
        </Field>
      </div>
      <Field
        label="URL del perfil"
        htmlFor={`${id}-url`}
        help="Se completa sola a partir del usuario. Podés cambiarla."
        error={profileUrlError}
      >
        <input
          id={`${id}-url`}
          className="input"
          inputMode="url"
          aria-invalid={profileUrlError ? true : undefined}
          value={draft.profileUrl}
          onChange={(e) => onChange({ ...draft, profileUrl: e.target.value })}
          placeholder="https://www.instagram.com/…"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
      </Field>
      <Field label="Notas" htmlFor={`${id}-notes`} optional>
        <textarea
          id={`${id}-notes`}
          className="textarea"
          rows={3}
          value={draft.notes}
          onChange={(e) => onChange({ ...draft, notes: e.target.value })}
          placeholder="Cuenta verificada, solo contenido institucional…"
        />
      </Field>
    </div>
  );
}

// ── Contacto (fila `team`) ─────────────────────────────────────────────────────
export type TeamDraft = { role: string; name: string; email: string; phone: string };

export function teamDraftFrom(member: TeamMember): TeamDraft {
  return {
    role: member.role,
    name: member.name,
    email: member.email ?? "",
    phone: member.phone ?? "",
  };
}

/** Rol y nombre vacíos conservan el valor anterior (mismo criterio de siempre). */
export function teamFromDraft(draft: TeamDraft, previous: TeamMember): TeamMember {
  return {
    role: draft.role.trim() || previous.role,
    name: draft.name.trim() || previous.name,
    email: draft.email.trim() || undefined,
    phone: draft.phone.trim() || undefined,
  };
}

export function TeamFields({
  draft,
  onChange,
}: {
  draft: TeamDraft;
  onChange: (next: TeamDraft) => void;
}) {
  const id = useId();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Nombre y apellido" htmlFor={`${id}-name`}>
        <input
          id={`${id}-name`}
          className="input"
          value={draft.name}
          onChange={(e) => onChange({ ...draft, name: e.target.value })}
          placeholder="Juan Pérez"
          autoComplete="off"
        />
      </Field>
      <Field label="Cargo o rol" htmlFor={`${id}-role`}>
        <input
          id={`${id}-role`}
          className="input"
          value={draft.role}
          onChange={(e) => onChange({ ...draft, role: e.target.value })}
          placeholder="Jefe de área"
          autoComplete="off"
        />
      </Field>
      <Field label="Correo" htmlFor={`${id}-email`} optional>
        <input
          id={`${id}-email`}
          className="input"
          type="email"
          value={draft.email}
          onChange={(e) => onChange({ ...draft, email: e.target.value })}
          placeholder="jperez@demo.example"
          autoComplete="off"
        />
      </Field>
      <Field label="Teléfono" htmlFor={`${id}-phone`} optional>
        <input
          id={`${id}-phone`}
          className="input"
          type="tel"
          value={draft.phone}
          onChange={(e) => onChange({ ...draft, phone: e.target.value })}
          placeholder="380-XXX-XXXX"
          autoComplete="off"
        />
      </Field>
    </div>
  );
}

// ── Terminología (fila `contacts`) ─────────────────────────────────────────────
export type ContactDraft = { heading: string; termsText: string; guidelines: string };

export function contactDraftFrom(contact: SocialAccountContact): ContactDraft {
  return {
    heading: contact.heading ?? "",
    termsText:
      contact.terms && contact.terms.length > 0
        ? contact.terms.join("\n")
        : (contact.name ?? ""),
    guidelines: contact.sensitiveGuidelines ?? "",
  };
}

export function contactFromDraft(draft: ContactDraft): SocialAccountContact {
  const lines = draft.termsText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  return {
    heading: draft.heading.trim() || undefined,
    terms: lines.length > 0 ? lines : undefined,
    sensitiveGuidelines: draft.guidelines.trim() || undefined,
  };
}

export function ContactFields({
  draft,
  onChange,
}: {
  draft: ContactDraft;
  onChange: (next: ContactDraft) => void;
}) {
  const id = useId();
  return (
    <div className="grid gap-3">
      <Field label="Título o ámbito" htmlFor={`${id}-heading`} optional>
        <input
          id={`${id}-heading`}
          className="input"
          value={draft.heading}
          onChange={(e) => onChange({ ...draft, heading: e.target.value })}
          placeholder="Ej. Dirección General del Consejo de Discapacidad"
        />
      </Field>
      <Field label="Términos" htmlFor={`${id}-terms`} help="Uno por línea.">
        <textarea
          id={`${id}-terms`}
          className="textarea"
          rows={8}
          value={draft.termsText}
          onChange={(e) => onChange({ ...draft, termsText: e.target.value })}
          placeholder={"Persona con discapacidad\nPersona ciega\nPersona con discapacidad auditiva"}
        />
      </Field>
      <Field label="Temas sensibles o qué no publicar" htmlFor={`${id}-guidelines`} optional>
        <textarea
          id={`${id}-guidelines`}
          className="textarea"
          rows={5}
          value={draft.guidelines}
          onChange={(e) => onChange({ ...draft, guidelines: e.target.value })}
          placeholder="Ej. no publicar entregas de baño adaptado, módulos alimentarios, electrodomésticos…"
        />
      </Field>
    </div>
  );
}
