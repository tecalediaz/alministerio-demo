"use client";

import { useEffect, useId, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Select } from "@/components/select";
import { ConfirmDeleteDialog } from "@/components/confirm-delete-dialog";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import {
  saveSocialAccountStructuredAction,
  updateSocialAccountNameAction,
} from "@/app/actions/social-account-docs";
import {
  ContactFields,
  NetworkFields,
  TeamFields,
  contactDraftFrom,
  contactFromDraft,
  networkDraftError,
  networkDraftFrom,
  networkFromDraft,
  teamDraftFrom,
  teamFromDraft,
} from "@/app/(dashboard)/accounts/account-doc-inline-editors";
import { SocialPlatformLogo } from "@/app/(dashboard)/accounts/social-platform-logos";
import {
  networkHasPassword,
  type ClientAccountDoc,
  type ClientSocialNetwork,
} from "@/lib/social-account-doc/client-doc";
import type { SocialNetwork, TeamMember } from "@/lib/social-account-doc/schema";
import type { SerializedAccountTableRow } from "./accounts-tabla-types";

export type TablaEditTarget =
  | { kind: "cuenta"; row: SerializedAccountTableRow }
  | { kind: "networkAdd"; slug?: string }
  | { kind: "networkEdit"; row: SerializedAccountTableRow; netIndex: number }
  | { kind: "teamAdd"; slug?: string }
  | { kind: "teamEdit"; row: SerializedAccountTableRow; teamIndex: number }
  | { kind: "contactAdd"; slug?: string }
  | { kind: "contactEdit"; row: SerializedAccountTableRow; contactIndex: number }
  | { kind: "highlightAdd"; slug?: string }
  | { kind: "highlightBulk"; row: SerializedAccountTableRow };

export type TablaPersistRunResult =
  | { ok: true; saved?: { slug: string; doc: ClientAccountDoc; updatedAt: string } }
  | { error: string; resync?: boolean; conflict?: boolean };

/** Lo que el contenedor le da a cada guardado (los guardados corren de a uno). */
export type TablaPersistContext = {
  /** Última versión de la cuenta confirmada por el servidor. */
  versionOf: (slug: string) => string;
  /** Anota la versión nueva que devolvió el servidor. */
  setVersion: (slug: string, updatedAt: string) => void;
};

export type TablaPersistPayload = {
  apply: (prev: SerializedAccountTableRow[]) => SerializedAccountTableRow[];
  run: (ctx: TablaPersistContext) => Promise<TablaPersistRunResult>;
};

type DialogBaseProps = {
  rows: SerializedAccountTableRow[];
  onClose: () => void;
  onPersist: (payload: TablaPersistPayload) => void;
};

/** Copia editable. La validación la hace la server action (sin zod en el navegador). */
function cloneDoc(doc: ClientAccountDoc): ClientAccountDoc {
  return structuredClone(doc);
}

async function saveDoc(slug: string, doc: ClientAccountDoc, ctx: TablaPersistContext): Promise<TablaPersistRunResult> {
  const res = await saveSocialAccountStructuredAction({ slug, doc, expectedUpdatedAt: ctx.versionOf(slug) });
  if ("error" in res) return res;
  ctx.setVersion(slug, res.updatedAt);
  return { ok: true, saved: { slug, doc: res.doc, updatedAt: res.updatedAt } };
}

/** Guardado optimista del documento de una cuenta. */
function docPayload(row: SerializedAccountTableRow, doc: ClientAccountDoc): TablaPersistPayload {
  const ts = new Date().toISOString();
  return {
    apply: (all) => all.map((x) => (x.slug === row.slug ? { ...x, doc, updatedAt: ts } : x)),
    run: (ctx) => saveDoc(row.slug, doc, ctx),
  };
}

const PLATFORM_NAME: Record<SocialNetwork["platform"], string> = {
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  X: "X",
  TIKTOK: "TikTok",
};

const PLATFORM_TABLA_ORDER = ["INSTAGRAM", "FACEBOOK", "X", "TIKTOK"] as const satisfies readonly SocialNetwork["platform"][];

/** Mantiene entradas existentes de plataformas activas; quita las demás; agrega stub si falta. */
function applyEnabledPlatforms(
  prev: ClientSocialNetwork[] | undefined,
  enabled: Set<SocialNetwork["platform"]>,
): { next: ClientSocialNetwork[]; willLoseData: boolean } {
  const list = [...(prev ?? [])];
  let willLoseData = false;
  const next: ClientSocialNetwork[] = [];
  for (const n of list) {
    if (enabled.has(n.platform)) {
      next.push(n);
    } else if (n.username || networkHasPassword(n) || n.profileUrl || n.notes) {
      willLoseData = true;
    }
  }
  for (const p of PLATFORM_TABLA_ORDER) {
    if (!enabled.has(p)) continue;
    if (!next.some((n) => n.platform === p)) {
      next.push({ platform: p });
    }
  }
  next.sort(
    (a, b) =>
      PLATFORM_TABLA_ORDER.indexOf(a.platform) - PLATFORM_TABLA_ORDER.indexOf(b.platform),
  );
  return { next, willLoseData };
}

function canonicalNetworksJson(list: ClientSocialNetwork[] | undefined): string {
  const x = [...(list ?? [])];
  x.sort(
    (a, b) =>
      PLATFORM_TABLA_ORDER.indexOf(a.platform) - PLATFORM_TABLA_ORDER.indexOf(b.platform),
  );
  return JSON.stringify(x);
}

// ── Piezas compartidas ─────────────────────────────────────────────────────────

function AccountField({
  rows,
  value,
  onChange,
  error,
}: {
  rows: SerializedAccountTableRow[];
  value: string;
  onChange: (slug: string) => void;
  error?: string | null;
}) {
  const id = useId();
  return (
    <Field label="Cuenta" htmlFor={id} error={error}>
      <Select
        id={id}
        value={value}
        onChange={onChange}
        placeholder="Elegí una cuenta…"
        aria-label="Cuenta"
        aria-invalid={error ? true : undefined}
        options={rows.map((r) => ({ value: r.slug, label: r.name }))}
      />
    </Field>
  );
}

/** Pie común: eliminar a la izquierda (si aplica), cancelar y guardar. */
function FormFooter({
  formId,
  onCancel,
  onDelete,
  deleteLabel,
  submitLabel = "Guardar",
}: {
  formId: string;
  onCancel: () => void;
  onDelete?: () => void;
  deleteLabel?: string;
  submitLabel?: string;
}) {
  return (
    <>
      {onDelete ? (
        <button type="button" onClick={onDelete} className="btn btn-danger-quiet sm:mr-auto">
          {deleteLabel ?? "Eliminar"}
        </button>
      ) : null}
      <button type="button" onClick={onCancel} className="btn btn-secondary">
        Cancelar
      </button>
      <button type="submit" form={formId} className="btn btn-primary">
        {submitLabel}
      </button>
    </>
  );
}

function FormBody({
  formId,
  onSubmit,
  children,
}: {
  formId: string;
  onSubmit: () => void;
  children: ReactNode;
}) {
  return (
    <form
      id={formId}
      noValidate
      className="grid gap-4"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      {children}
    </form>
  );
}

function CloseNow({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    onClose();
  }, [onClose]);
  return null;
}

// ── Cuenta ─────────────────────────────────────────────────────────────────────

function CuentaDialog({
  row,
  onClose,
  onPersist,
}: Omit<DialogBaseProps, "rows"> & { row: SerializedAccountTableRow }) {
  const formId = useId();
  const [name, setName] = useState(row.name);
  const [email, setEmail] = useState(row.doc.email ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [confirmDrop, setConfirmDrop] = useState(false);
  const [platformOn, setPlatformOn] = useState<Record<SocialNetwork["platform"], boolean>>(() => {
    const s = new Set((row.doc.socialNetworks ?? []).map((n) => n.platform));
    return {
      INSTAGRAM: s.has("INSTAGRAM"),
      FACEBOOK: s.has("FACEBOOK"),
      X: s.has("X"),
      TIKTOK: s.has("TIKTOK"),
    };
  });

  const save = (dropConfirmed: boolean) => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError("El nombre es obligatorio.");
      return;
    }
    setNameError(null);

    const nextEmail = email.trim() || undefined;
    const emailChanged = nextEmail !== (row.doc.email ?? undefined);
    const enabledSet = new Set(PLATFORM_TABLA_ORDER.filter((p) => platformOn[p]));
    const { next: nextNets, willLoseData } = applyEnabledPlatforms(row.doc.socialNetworks, enabledSet);
    if (willLoseData && !dropConfirmed) {
      setConfirmDrop(true);
      return;
    }

    const networksChanged =
      canonicalNetworksJson(row.doc.socialNetworks) !== canonicalNetworksJson(nextNets);
    const nameChanged = trimmedName !== row.name;

    const docPatch =
      emailChanged || networksChanged
        ? (() => {
            const d = cloneDoc(row.doc);
            d.email = nextEmail;
            d.socialNetworks = nextNets.length > 0 ? nextNets : undefined;
            return d;
          })()
        : null;

    if (!nameChanged && !docPatch) {
      onClose();
      return;
    }

    const ts = new Date().toISOString();
    onPersist({
      apply: (all) =>
        all.map((r) =>
          r.slug === row.slug
            ? {
                ...r,
                name: trimmedName,
                ...(docPatch ? { doc: docPatch, updatedAt: ts } : { updatedAt: ts }),
              }
            : r,
        ),
      run: async (ctx) => {
        let nameUpdated = false;
        if (nameChanged) {
          const n = await updateSocialAccountNameAction({
            slug: row.slug,
            name: trimmedName,
            expectedUpdatedAt: ctx.versionOf(row.slug),
          });
          if ("error" in n) return n;
          ctx.setVersion(row.slug, n.updatedAt);
          nameUpdated = true;
        }
        if (docPatch) {
          const res = await saveDoc(row.slug, docPatch, ctx);
          if ("error" in res) {
            return nameUpdated ? { ...res, resync: true } : res;
          }
          return res;
        }
        return { ok: true };
      },
    });
  };

  return (
    <>
      <Dialog
        open={!confirmDrop}
        onClose={onClose}
        title="Editar cuenta"
        variant="panel"
        footer={<FormFooter formId={formId} onCancel={onClose} />}
      >
        <FormBody formId={formId} onSubmit={() => save(false)}>
          <Field label="Nombre" htmlFor={`${formId}-name`} error={nameError}>
            <input
              id={`${formId}-name`}
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={nameError ? true : undefined}
              autoComplete="off"
            />
          </Field>
          <Field label="Correo" htmlFor={`${formId}-email`} optional>
            <input
              id={`${formId}-email`}
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="contacto@…"
              autoComplete="off"
            />
          </Field>
          <fieldset className="min-w-0">
            <legend className="field-label">Plataformas</legend>
            <div className="card row-list">
              {PLATFORM_TABLA_ORDER.map((p) => (
                <label key={p} className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={platformOn[p]}
                    onChange={() => setPlatformOn((prev) => ({ ...prev, [p]: !prev[p] }))}
                    className="size-4 accent-[var(--accent)]"
                  />
                  <SocialPlatformLogo platform={p} className="size-5 shrink-0" />
                  {PLATFORM_NAME[p]}
                </label>
              ))}
            </div>
            <p className="field-help">
              Marcá en qué plataformas está la cuenta. Las credenciales se cargan después con «Agregar red».
            </p>
          </fieldset>
        </FormBody>
      </Dialog>
      <ConfirmDeleteDialog
        open={confirmDrop}
        onClose={() => setConfirmDrop(false)}
        onConfirm={() => save(true)}
        title="Quitar plataformas con datos"
        description="Al desmarcar una plataforma se eliminan sus filas y las credenciales guardadas. No se puede deshacer."
        confirmButtonText="Quitar y guardar"
      />
    </>
  );
}

// ── Red ────────────────────────────────────────────────────────────────────────

const EMPTY_NETWORK: ClientSocialNetwork = { platform: "INSTAGRAM" };

function NetworkDialog({
  rows,
  onClose,
  onPersist,
  editing,
  initialSlug,
}: DialogBaseProps & {
  editing?: { row: SerializedAccountTableRow; netIndex: number; current: ClientSocialNetwork };
  initialSlug: string;
}) {
  const formId = useId();
  const [slug, setSlug] = useState(editing?.row.slug ?? initialSlug);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [draft, setDraft] = useState(() => networkDraftFrom(editing?.current ?? EMPTY_NETWORK));
  const [profileUrlError, setProfileUrlError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const submit = () => {
    const draftError = networkDraftError(draft);
    setProfileUrlError(draftError);
    if (draftError) return;
    const net = networkFromDraft(draft);
    if (editing) {
      const doc = cloneDoc(editing.row.doc);
      const list = [...(doc.socialNetworks ?? [])];
      list[editing.netIndex] = net;
      doc.socialNetworks = list;
      onPersist(docPayload(editing.row, doc));
      return;
    }
    const r = rows.find((x) => x.slug === slug);
    if (!r) {
      setSlugError("Elegí una cuenta.");
      return;
    }
    const doc = cloneDoc(r.doc);
    doc.socialNetworks = [...(doc.socialNetworks ?? []), net];
    onPersist(docPayload(r, doc));
  };

  const remove = () => {
    if (!editing) return;
    const doc = cloneDoc(editing.row.doc);
    const list = [...(doc.socialNetworks ?? [])];
    list.splice(editing.netIndex, 1);
    doc.socialNetworks = list.length ? list : undefined;
    onPersist(docPayload(editing.row, doc));
  };

  return (
    <>
      <Dialog
        open={!confirmDelete}
        onClose={onClose}
        title={editing ? "Editar red" : "Agregar red"}
        description={editing ? editing.row.name : undefined}
        variant="panel"
        footer={
          <FormFooter
            formId={formId}
            onCancel={onClose}
            onDelete={editing ? () => setConfirmDelete(true) : undefined}
            deleteLabel="Eliminar red"
            submitLabel={editing ? "Guardar" : "Agregar"}
          />
        }
      >
        <FormBody formId={formId} onSubmit={submit}>
          {!editing ? (
            <AccountField
              rows={rows}
              value={slug}
              onChange={(v) => {
                setSlug(v);
                setSlugError(null);
              }}
              error={slugError}
            />
          ) : null}
          <NetworkFields
            draft={draft}
            onChange={(next) => {
              setDraft(next);
              if (profileUrlError) setProfileUrlError(null);
            }}
            profileUrlError={profileUrlError}
          />
        </FormBody>
      </Dialog>
      {editing ? (
        <ConfirmDeleteDialog
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          onConfirm={remove}
          title="Eliminar red"
          description={`Se elimina ${PLATFORM_NAME[editing.current.platform]} de ${editing.row.name} con su usuario y contraseña.`}
        />
      ) : null}
    </>
  );
}

// ── Contacto ───────────────────────────────────────────────────────────────────

const EMPTY_MEMBER: TeamMember = { role: "", name: "" };

function TeamDialog({
  rows,
  onClose,
  onPersist,
  editing,
  initialSlug,
}: DialogBaseProps & {
  editing?: { row: SerializedAccountTableRow; teamIndex: number; current: TeamMember };
  initialSlug: string;
}) {
  const formId = useId();
  const previous = editing?.current ?? EMPTY_MEMBER;
  const [slug, setSlug] = useState(editing?.row.slug ?? initialSlug);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [draft, setDraft] = useState(() => teamDraftFrom(previous));
  const [confirmDelete, setConfirmDelete] = useState(false);

  const submit = () => {
    const member = teamFromDraft(draft, previous);
    if (editing) {
      const doc = cloneDoc(editing.row.doc);
      const next = [...(doc.team ?? [])];
      next[editing.teamIndex] = member;
      doc.team = next;
      onPersist(docPayload(editing.row, doc));
      return;
    }
    const r = rows.find((x) => x.slug === slug);
    if (!r) {
      setSlugError("Elegí una cuenta.");
      return;
    }
    const doc = cloneDoc(r.doc);
    doc.team = [...(doc.team ?? []), member];
    onPersist(docPayload(r, doc));
  };

  const remove = () => {
    if (!editing) return;
    const doc = cloneDoc(editing.row.doc);
    const next = [...(doc.team ?? [])];
    next.splice(editing.teamIndex, 1);
    doc.team = next.length ? next : undefined;
    onPersist(docPayload(editing.row, doc));
  };

  return (
    <>
      <Dialog
        open={!confirmDelete}
        onClose={onClose}
        title={editing ? "Editar contacto" : "Agregar contacto"}
        description={editing ? editing.row.name : undefined}
        variant="panel"
        footer={
          <FormFooter
            formId={formId}
            onCancel={onClose}
            onDelete={editing ? () => setConfirmDelete(true) : undefined}
            deleteLabel="Eliminar contacto"
            submitLabel={editing ? "Guardar" : "Agregar"}
          />
        }
      >
        <FormBody formId={formId} onSubmit={submit}>
          {!editing ? (
            <AccountField
              rows={rows}
              value={slug}
              onChange={(v) => {
                setSlug(v);
                setSlugError(null);
              }}
              error={slugError}
            />
          ) : null}
          <TeamFields draft={draft} onChange={setDraft} />
        </FormBody>
      </Dialog>
      {editing ? (
        <ConfirmDeleteDialog
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          onConfirm={remove}
          title="Eliminar contacto"
          description={`Se elimina ${editing.current.name || "este contacto"} de ${editing.row.name}.`}
        />
      ) : null}
    </>
  );
}

// ── Terminología ───────────────────────────────────────────────────────────────

type ContactItem = NonNullable<ClientAccountDoc["contacts"]>[number];

function ContactDialog({
  rows,
  onClose,
  onPersist,
  editing,
  initialSlug,
}: DialogBaseProps & {
  editing?: { row: SerializedAccountTableRow; contactIndex: number; current: ContactItem };
  initialSlug: string;
}) {
  const formId = useId();
  const [slug, setSlug] = useState(editing?.row.slug ?? initialSlug);
  const [slugError, setSlugError] = useState<string | null>(null);
  const [draft, setDraft] = useState(() => contactDraftFrom(editing?.current ?? {}));
  const [confirmDelete, setConfirmDelete] = useState(false);

  const submit = () => {
    const contact = contactFromDraft(draft);
    if (editing) {
      const doc = cloneDoc(editing.row.doc);
      const next = [...(doc.contacts ?? [])];
      next[editing.contactIndex] = contact;
      doc.contacts = next;
      onPersist(docPayload(editing.row, doc));
      return;
    }
    const r = rows.find((x) => x.slug === slug);
    if (!r) {
      setSlugError("Elegí una cuenta.");
      return;
    }
    const doc = cloneDoc(r.doc);
    doc.contacts = [...(doc.contacts ?? []), contact];
    onPersist(docPayload(r, doc));
  };

  const remove = () => {
    if (!editing) return;
    const doc = cloneDoc(editing.row.doc);
    const next = [...(doc.contacts ?? [])];
    next.splice(editing.contactIndex, 1);
    doc.contacts = next.length ? next : undefined;
    onPersist(docPayload(editing.row, doc));
  };

  return (
    <>
      <Dialog
        open={!confirmDelete}
        onClose={onClose}
        title={editing ? "Editar terminología" : "Agregar bloque de terminología"}
        description={editing ? editing.row.name : undefined}
        variant="panel"
        footer={
          <FormFooter
            formId={formId}
            onCancel={onClose}
            onDelete={editing ? () => setConfirmDelete(true) : undefined}
            deleteLabel="Eliminar bloque"
            submitLabel={editing ? "Guardar" : "Agregar"}
          />
        }
      >
        <FormBody formId={formId} onSubmit={submit}>
          {!editing ? (
            <AccountField
              rows={rows}
              value={slug}
              onChange={(v) => {
                setSlug(v);
                setSlugError(null);
              }}
              error={slugError}
            />
          ) : null}
          <ContactFields draft={draft} onChange={setDraft} />
        </FormBody>
      </Dialog>
      {editing ? (
        <ConfirmDeleteDialog
          open={confirmDelete}
          onClose={() => setConfirmDelete(false)}
          onConfirm={remove}
          title="Eliminar bloque de terminología"
          description={`Se elimina el bloque ${editing.current.heading ? `«${editing.current.heading}» ` : ""}de ${editing.row.name}.`}
        />
      ) : null}
    </>
  );
}

// ── Datos clave (etiquetas) ────────────────────────────────────────────────────

function collectKnownLabelsFromRows(rows: SerializedAccountTableRow[]): string[] {
  const s = new Set<string>();
  for (const r of rows) {
    for (const h of r.doc.highlights ?? []) {
      const t = h.label.trim();
      if (t) s.add(t);
    }
  }
  return [...s].sort((a, b) => a.localeCompare(b, "es"));
}

function highlightsFromLabelsText(
  labelsText: string,
  previous: ClientAccountDoc["highlights"],
): ClientAccountDoc["highlights"] {
  const lines = labelsText
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  return lines.map((label, i) => ({
    label,
    value: previous[i]?.value ?? "",
    barPercent: previous[i]?.barPercent,
  }));
}

function labelsTextOf(row: SerializedAccountTableRow | undefined): string {
  return (row?.doc.highlights ?? []).map((h) => h.label).join("\n");
}

function HighlightsDialog({
  rows,
  onClose,
  onPersist,
  fixedRow,
  initialSlug,
}: DialogBaseProps & { fixedRow: SerializedAccountTableRow | null; initialSlug: string }) {
  const formId = useId();
  const [slug, setSlug] = useState(fixedRow?.slug ?? initialSlug);
  const [slugError, setSlugError] = useState<string | null>(null);
  const known = useMemo(() => collectKnownLabelsFromRows(rows), [rows]);
  const [labelsText, setLabelsText] = useState(() =>
    labelsTextOf(fixedRow ?? rows.find((x) => x.slug === initialSlug)),
  );

  const submit = () => {
    const r = fixedRow ?? rows.find((x) => x.slug === slug);
    if (!r) {
      setSlugError("Elegí una cuenta.");
      return;
    }
    const doc = cloneDoc(r.doc);
    doc.highlights = highlightsFromLabelsText(labelsText, r.doc.highlights ?? []);
    onPersist(docPayload(r, doc));
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={fixedRow ? "Editar etiquetas" : "Agregar etiquetas"}
      description={fixedRow ? fixedRow.name : undefined}
      variant="panel"
      footer={<FormFooter formId={formId} onCancel={onClose} />}
    >
      <FormBody formId={formId} onSubmit={submit}>
        {!fixedRow ? (
          <AccountField
            rows={rows}
            value={slug}
            onChange={(v) => {
              setSlug(v);
              setSlugError(null);
              /* Al cambiar de cuenta se cargan sus etiquetas actuales. */
              setLabelsText(labelsTextOf(rows.find((x) => x.slug === v)));
            }}
            error={slugError}
          />
        ) : null}
        <Field label="Etiquetas" htmlFor={`${formId}-labels`} help="Una por línea.">
          <textarea
            id={`${formId}-labels`}
            className="textarea font-mono"
            value={labelsText}
            onChange={(e) => setLabelsText(e.target.value)}
            rows={Math.min(14, Math.max(5, labelsText.split("\n").length + 2))}
            placeholder={"@cuenta1\n@cuenta2"}
            spellCheck={false}
          />
        </Field>
        {known.length > 0 ? (
          <div className="min-w-0">
            <p className="field-label">Etiquetas ya usadas</p>
            <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
              {known.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() =>
                    setLabelsText((prev) => {
                      const p = prev.trim();
                      return p ? `${p}\n${k}` : k;
                    })
                  }
                  className="btn btn-secondary btn-sm max-w-full truncate"
                >
                  {k}
                </button>
              ))}
            </div>
            <p className="field-help">Tocá una para sumarla a la lista.</p>
          </div>
        ) : null}
      </FormBody>
    </Dialog>
  );
}

// ── Selector de diálogo según el objetivo ──────────────────────────────────────

export function AccountsTablaModals({
  target,
  rows,
  onClose,
  onPersist,
}: DialogBaseProps & { target: TablaEditTarget | null }) {
  if (!target) return null;
  const base = { rows, onClose, onPersist };

  switch (target.kind) {
    case "cuenta":
      return <CuentaDialog key={`cuenta-${target.row.id}`} row={target.row} onClose={onClose} onPersist={onPersist} />;
    case "networkAdd":
      return <NetworkDialog key="net-add" {...base} initialSlug={target.slug ?? ""} />;
    case "networkEdit": {
      const current = (target.row.doc.socialNetworks ?? [])[target.netIndex];
      if (!current) return <CloseNow onClose={onClose} />;
      return (
        <NetworkDialog
          key={`net-${target.row.id}-${target.netIndex}`}
          {...base}
          initialSlug={target.row.slug}
          editing={{ row: target.row, netIndex: target.netIndex, current }}
        />
      );
    }
    case "teamAdd":
      return <TeamDialog key="team-add" {...base} initialSlug={target.slug ?? ""} />;
    case "teamEdit": {
      const current = (target.row.doc.team ?? [])[target.teamIndex];
      if (!current) return <CloseNow onClose={onClose} />;
      return (
        <TeamDialog
          key={`team-${target.row.id}-${target.teamIndex}`}
          {...base}
          initialSlug={target.row.slug}
          editing={{ row: target.row, teamIndex: target.teamIndex, current }}
        />
      );
    }
    case "contactAdd":
      return <ContactDialog key="contact-add" {...base} initialSlug={target.slug ?? ""} />;
    case "contactEdit": {
      const current = (target.row.doc.contacts ?? [])[target.contactIndex];
      if (!current) return <CloseNow onClose={onClose} />;
      return (
        <ContactDialog
          key={`contact-${target.row.id}-${target.contactIndex}`}
          {...base}
          initialSlug={target.row.slug}
          editing={{ row: target.row, contactIndex: target.contactIndex, current }}
        />
      );
    }
    case "highlightAdd":
      return <HighlightsDialog key={`hl-add-${target.slug ?? "all"}`} {...base} fixedRow={null} initialSlug={target.slug ?? ""} />;
    case "highlightBulk":
      return <HighlightsDialog key={`hl-${target.row.id}`} {...base} fixedRow={target.row} initialSlug={target.row.slug} />;
    default:
      return null;
  }
}
