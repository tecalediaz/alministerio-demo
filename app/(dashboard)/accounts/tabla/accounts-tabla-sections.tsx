"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/empty-state";
import { IconExternal } from "@/components/ui/icons";
import { networkHasPassword } from "@/lib/social-account-doc/client-doc";
import { isSafeProfileUrl } from "@/lib/social-account-doc/profile-url";
import type { SocialAccountContact } from "@/lib/social-account-doc/schema";
import {
  AreaName,
  CopyButton,
  Dash,
  PasswordCell,
  type PasswordVault,
  PlatformLogos,
  PlatformName,
  RowEditButton,
} from "./accounts-tabla-cells";
import type { TablaEditTarget } from "./accounts-tabla-edit-modals";
import type { TablaTableId } from "./accounts-tabla-prefs";
import type { SerializedAccountTableRow } from "./accounts-tabla-types";

export type SectionProps = {
  rows: SerializedAccountTableRow[];
  /** Ficha de una sola cuenta: no hace falta la columna Área. */
  single: boolean;
  areaIndexBySlug: Map<string, number>;
  isVisible: (t: TablaTableId, id: string) => boolean;
  showEdit: boolean;
  onEdit: (target: TablaEditTarget) => void;
  /** Acción del estado vacío (solo quien puede editar). */
  emptyAction?: ReactNode;
};

const linkClass = "text-[var(--accent-text)] hover:underline";
/** En celular, una celda sin dato no ocupa renglón. */
const hideEmptySm = "max-sm:hidden";

function Empty({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="card">
      <EmptyState title={title} description={description} action={action} />
    </div>
  );
}

function AreaCell({
  row,
  single,
  areaIndexBySlug,
}: {
  row: SerializedAccountTableRow;
  single: boolean;
  areaIndexBySlug: Map<string, number>;
}) {
  if (single) return null;
  return (
    <td className="align-top">
      <AreaName name={row.name} colorIndex={areaIndexBySlug.get(row.slug) ?? 0} />
    </td>
  );
}

function ActionsHead({ show }: { show: boolean }) {
  return show ? (
    <th className="w-px">
      <span className="sr-only">Acciones</span>
    </th>
  ) : null;
}

// ── Redes y credenciales ───────────────────────────────────────────────────────
export function RedesSection({
  rows,
  single,
  areaIndexBySlug,
  isVisible,
  showEdit,
  onEdit,
  emptyAction,
  showPasswords,
  passwords,
}: SectionProps & { showPasswords: boolean; passwords: PasswordVault }) {
  const v = (id: string) => isVisible("redes", id);
  const items = rows.flatMap((row) =>
    (row.doc.socialNetworks ?? []).map((net, netIndex) => ({ row, net, netIndex })),
  );
  if (items.length === 0) {
    return (
      <Empty
        title="No hay redes cargadas"
        description="Acá van el usuario, la contraseña y el perfil de cada red de la cuenta."
        action={emptyAction}
      />
    );
  }
  return (
    <div className="table-wrap">
      <table className="data-table stack-sm">
        <thead>
          <tr>
            {single ? null : <th>Área</th>}
            {v("platform") ? <th>Plataforma</th> : null}
            {v("username") ? <th>Usuario</th> : null}
            {v("password") ? <th>Contraseña</th> : null}
            {v("profile") ? <th>Perfil</th> : null}
            {v("notes") ? <th>Notas</th> : null}
            <ActionsHead show={showEdit} />
          </tr>
        </thead>
        <tbody>
          {items.map(({ row, net, netIndex }) => (
            <tr key={`${row.id}-${netIndex}`}>
              <AreaCell row={row} single={single} areaIndexBySlug={areaIndexBySlug} />
              {v("platform") ? (
                <td className="align-top font-medium max-sm:mr-3 max-sm:inline-block max-sm:align-middle">
                  <PlatformName platform={net.platform} />
                </td>
              ) : null}
              {v("username") ? (
                <td
                  className={`align-top max-sm:inline-block max-sm:align-middle ${net.username ? "" : hideEmptySm}`}
                >
                  {net.username ? (
                    <span className="inline-flex max-w-full items-center gap-0.5">
                      <span className="min-w-0 break-all font-mono text-[13px]">{net.username}</span>
                      <CopyButton text={net.username} label="Copiar usuario" />
                    </span>
                  ) : (
                    <Dash />
                  )}
                </td>
              ) : null}
              {v("password") ? (
                <td data-label="Contraseña" className={`align-top ${networkHasPassword(net) ? "" : hideEmptySm}`}>
                  <PasswordCell accountId={row.id} network={net} showAll={showPasswords} vault={passwords} />
                </td>
              ) : null}
              {v("profile") ? (
                <td data-label="Perfil" className={`align-top ${net.profileUrl ? "" : hideEmptySm}`}>
                  {net.profileUrl && isSafeProfileUrl(net.profileUrl) ? (
                    <a
                      href={net.profileUrl.trim()}
                      target="_blank"
                      rel="noreferrer"
                      className={`inline-flex items-center gap-1 ${linkClass}`}
                    >
                      Abrir
                      <IconExternal size={14} />
                    </a>
                  ) : net.profileUrl ? (
                    /* Valor viejo que no es un enlace seguro: se muestra como texto. */
                    <span className="break-all text-[13px] text-[var(--muted)]">{net.profileUrl}</span>
                  ) : (
                    <Dash />
                  )}
                </td>
              ) : null}
              {v("notes") ? (
                <td
                  data-label="Notas"
                  className={`max-w-xs whitespace-pre-wrap break-words align-top text-[13px] text-[var(--muted)] ${net.notes ? "" : hideEmptySm}`}
                >
                  {net.notes || "—"}
                </td>
              ) : null}
              {showEdit ? (
                <td className="cell-actions align-top">
                  <RowEditButton
                    label={`Editar red de ${row.name}`}
                    onClick={() => onEdit({ kind: "networkEdit", row, netIndex })}
                  />
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Contactos (filas `team`) ───────────────────────────────────────────────────
export function ContactosSection({
  rows,
  single,
  areaIndexBySlug,
  isVisible,
  showEdit,
  onEdit,
  emptyAction,
}: SectionProps) {
  const v = (id: string) => isVisible("equipo", id);
  const items = rows.flatMap((row) =>
    (row.doc.team ?? []).map((member, teamIndex) => ({ row, member, teamIndex })),
  );
  if (items.length === 0) {
    return (
      <Empty
        title="No hay contactos cargados"
        description="Acá van las personas responsables de cada cuenta, con su correo y teléfono."
        action={emptyAction}
      />
    );
  }
  return (
    <div className="table-wrap">
      <table className="data-table stack-sm">
        <thead>
          <tr>
            {single ? null : <th>Área</th>}
            {v("name") ? <th>Nombre</th> : null}
            {v("role") ? <th>Rol</th> : null}
            {v("email") ? <th>Correo</th> : null}
            {v("phone") ? <th>Teléfono</th> : null}
            <ActionsHead show={showEdit} />
          </tr>
        </thead>
        <tbody>
          {items.map(({ row, member, teamIndex }) => (
            <tr key={`${row.id}-tm-${teamIndex}`}>
              <AreaCell row={row} single={single} areaIndexBySlug={areaIndexBySlug} />
              {v("name") ? (
                <td className={`align-top font-medium ${member.name ? "" : hideEmptySm}`}>
                  {member.name || <Dash />}
                </td>
              ) : null}
              {v("role") ? (
                <td data-label="Rol" className={`align-top ${member.role ? "" : hideEmptySm}`}>
                  {member.role || <Dash />}
                </td>
              ) : null}
              {v("email") ? (
                <td data-label="Correo" className={`align-top ${member.email ? "" : hideEmptySm}`}>
                  {member.email ? (
                    <span className="inline-flex max-w-full items-center gap-0.5 align-middle">
                      <a href={`mailto:${member.email}`} className={`min-w-0 break-all ${linkClass}`}>
                        {member.email}
                      </a>
                      <CopyButton text={member.email} label="Copiar correo" />
                    </span>
                  ) : (
                    <Dash />
                  )}
                </td>
              ) : null}
              {v("phone") ? (
                <td data-label="Teléfono" className={`align-top ${member.phone ? "" : hideEmptySm}`}>
                  {member.phone ? (
                    <span className="inline-flex max-w-full items-center gap-0.5 align-middle">
                      <a href={`tel:${member.phone}`} className={`whitespace-nowrap ${linkClass}`}>
                        {member.phone}
                      </a>
                      <CopyButton text={member.phone} label="Copiar teléfono" />
                    </span>
                  ) : (
                    <Dash />
                  )}
                </td>
              ) : null}
              {showEdit ? (
                <td className="cell-actions align-top">
                  <RowEditButton
                    label={`Editar contacto ${member.name}`.trim()}
                    onClick={() => onEdit({ kind: "teamEdit", row, teamIndex })}
                  />
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Datos clave (etiquetas) ────────────────────────────────────────────────────
export function DatosSection({
  rows,
  single,
  areaIndexBySlug,
  isVisible,
  showEdit,
  onEdit,
  emptyAction,
}: SectionProps) {
  const hasAny = rows.some((r) =>
    (r.doc.highlights ?? []).some((h) => String(h.label ?? "").trim().length > 0),
  );
  if (rows.length === 0 || (!hasAny && !showEdit)) {
    return (
      <Empty
        title="No hay datos clave cargados"
        description="Acá van las etiquetas de cada cuenta: menciones, hashtags y otros datos para tener a mano."
        action={emptyAction}
      />
    );
  }
  return (
    <div className="table-wrap">
      <table className="data-table stack-sm">
        <thead>
          <tr>
            {single ? null : <th>Área</th>}
            {isVisible("datos", "label") ? <th>Etiquetas</th> : null}
            <ActionsHead show={showEdit} />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const labels = (r.doc.highlights ?? [])
              .map((h) => String(h.label ?? "").trim())
              .filter(Boolean);
            return (
              <tr key={r.id}>
                <AreaCell row={r} single={single} areaIndexBySlug={areaIndexBySlug} />
                {isVisible("datos", "label") ? (
                  <td className="align-top">
                    {labels.length ? (
                      <div className="flex min-w-0 flex-wrap gap-1 max-sm:mt-1">
                        {labels.map((t, i) => (
                          <span key={`${r.id}-lb-${i}`} className="badge max-w-full break-all">
                            {t}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[13px] text-[var(--muted)]">Sin etiquetas</span>
                    )}
                  </td>
                ) : null}
                {showEdit ? (
                  <td className="cell-actions align-top">
                    <RowEditButton
                      label={`Editar etiquetas de ${r.name}`}
                      onClick={() => onEdit({ kind: "highlightBulk", row: r })}
                    />
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── Terminologías (filas `contacts`) ───────────────────────────────────────────
function terminologyTermsLines(c: SocialAccountContact): string[] {
  const fromTerms = (c.terms ?? []).map((t) => t.trim()).filter(Boolean);
  if (fromTerms.length > 0) return fromTerms;
  const legacy = (c.name ?? "").trim();
  return legacy ? [legacy] : [];
}

export function TerminologiasSection({
  rows,
  single,
  areaIndexBySlug,
  isVisible,
  showEdit,
  onEdit,
  emptyAction,
}: SectionProps) {
  const v = (id: string) => isVisible("contactos", id);
  const items = rows.flatMap((row) =>
    (row.doc.contacts ?? []).map((contact, contactIndex) => ({ row, contact, contactIndex })),
  );
  if (items.length === 0) {
    return (
      <Empty
        title="No hay terminologías cargadas"
        description="Acá van los términos aprobados de cada área y los temas que no se publican."
        action={emptyAction}
      />
    );
  }
  return (
    <div className="table-wrap">
      <table className="data-table stack-sm">
        <thead>
          <tr>
            {single ? null : <th>Área</th>}
            {v("heading") ? <th>Título o ámbito</th> : null}
            {v("terms") ? <th>Términos</th> : null}
            {v("sensitiveGuidelines") ? <th>Temas sensibles o no publicar</th> : null}
            <ActionsHead show={showEdit} />
          </tr>
        </thead>
        <tbody>
          {items.map(({ row, contact, contactIndex }) => {
            const heading = (contact.heading ?? "").trim();
            const terms = terminologyTermsLines(contact);
            const guidelines = (contact.sensitiveGuidelines ?? "").trim();
            return (
              <tr key={`${row.id}-c-${contactIndex}`}>
                <AreaCell row={row} single={single} areaIndexBySlug={areaIndexBySlug} />
                {v("heading") ? (
                  <td className={`align-top font-medium sm:max-w-xs ${heading ? "" : hideEmptySm}`}>
                    {heading || <Dash />}
                  </td>
                ) : null}
                {v("terms") ? (
                  <td data-label="Términos" className={`align-top ${terms.length ? "" : hideEmptySm}`}>
                    {terms.length ? (
                      <ul className="list-disc space-y-0.5 pl-4 sm:max-w-md">
                        {terms.map((t, i) => (
                          <li key={i} className="break-words">
                            {t}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <Dash />
                    )}
                  </td>
                ) : null}
                {v("sensitiveGuidelines") ? (
                  <td
                    data-label="Temas sensibles"
                    className={`align-top text-[13px] text-[var(--muted)] ${guidelines ? "" : hideEmptySm}`}
                  >
                    {guidelines ? (
                      <p className="whitespace-pre-wrap break-words sm:max-w-xl">{guidelines}</p>
                    ) : (
                      "—"
                    )}
                  </td>
                ) : null}
                {showEdit ? (
                  <td className="cell-actions align-top">
                    <RowEditButton
                      label={`Editar terminología de ${row.name}`}
                      onClick={() => onEdit({ kind: "contactEdit", row, contactIndex })}
                    />
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── Áreas (cuentas) ────────────────────────────────────────────────────────────
export function AreasSection({ rows, single, areaIndexBySlug, isVisible, showEdit, onEdit }: SectionProps) {
  const v = (id: string) => isVisible("cuentas", id);
  if (rows.length === 0) {
    return (
      <Empty
        title="No hay cuentas cargadas"
        description="Las cuentas se crean desde la pantalla Cuentas."
      />
    );
  }
  return (
    <div className="table-wrap">
      <table className="data-table stack-sm">
        <thead>
          <tr>
            <th>Área</th>
            {v("email") ? <th>Correo</th> : null}
            {v("networks") ? <th>Plataformas</th> : null}
            {v("updated") ? <th>Actualizado</th> : null}
            <ActionsHead show={showEdit} />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                {single ? (
                  <span className="font-medium">{r.name}</span>
                ) : (
                  <Link href={`/accounts/tabla/${r.id}`} className="hover:underline">
                    <AreaName name={r.name} colorIndex={areaIndexBySlug.get(r.slug) ?? 0} />
                  </Link>
                )}
              </td>
              {v("email") ? (
                <td data-label="Correo" className={r.doc.email ? "" : hideEmptySm}>
                  {r.doc.email ? (
                    <span className="inline-flex max-w-full items-center gap-0.5 align-middle">
                      <a href={`mailto:${r.doc.email}`} className={`min-w-0 break-all ${linkClass}`}>
                        {r.doc.email}
                      </a>
                      <CopyButton text={r.doc.email} label="Copiar correo" />
                    </span>
                  ) : (
                    <Dash />
                  )}
                </td>
              ) : null}
              {v("networks") ? (
                <td data-label="Plataformas">
                  <PlatformLogos platforms={(r.doc.socialNetworks ?? []).map((n) => n.platform)} />
                </td>
              ) : null}
              {v("updated") ? (
                <td data-label="Actualizado" className="whitespace-nowrap text-[13px] text-[var(--muted)]">
                  {new Date(r.updatedAt).toLocaleDateString("es-AR", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </td>
              ) : null}
              {showEdit ? (
                <td className="cell-actions">
                  <RowEditButton
                    label={`Editar cuenta ${r.name}`}
                    onClick={() => onEdit({ kind: "cuenta", row: r })}
                  />
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
