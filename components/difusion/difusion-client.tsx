"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { summarizeDifusionTitleAction } from "@/app/actions/difusion";
import { ButtonSpinner } from "@/components/button-spinner";
import { Field } from "@/components/ui/field";
import { IconCopy, IconRefresh } from "@/components/ui/icons";
import { ShortLabel } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { detectSocialPlatform, SOCIAL_PLATFORM_LABELS } from "@/lib/difusion-links";

type LinkRow = { id: number; url: string; removing?: boolean };

const BRIEF_MIN = 10;
const MAX_LINKS = 4;
const TITLE_MAX = 150;

function assembleMessage(title: string, links: LinkRow[]): string {
  const titleLine = title.trim();
  const linkBlock = links.map((link) => {
    const platform = detectSocialPlatform(link.url);
    const url = link.url.trim();
    return platform && !link.removing ? ` ■ ${SOCIAL_PLATFORM_LABELS[platform]}: ${/^https?:\/\//i.test(url) ? url : `https://${url}`}` : "";
  })
    .filter(Boolean)
    .join("\n\n");

  if (titleLine && linkBlock) return `${titleLine}\n\n${linkBlock}`;
  if (titleLine) return titleLine;
  return linkBlock;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function WhatsAppPreview({ text, title }: { text: string; title: string }) {
  if (!text) {
    return (
      <p className="rounded-md border border-dashed border-[var(--border)] px-3 py-5 text-[13px] text-[var(--muted)]">
        El mensaje se arma acá. Escribí la descripción y pegá los enlaces.
      </p>
    );
  }

  return (
    <div className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] rounded-md bg-[var(--muted-bg)] px-3 py-2.5 text-sm leading-relaxed text-[var(--foreground)]">
      {title.split(/(\*[^*]+\*)/g).map((part, index) =>
        /^\*[^*]+\*$/.test(part)
          ? <strong key={index} className="font-semibold">{part.slice(1, -1)}</strong>
          : part,
      )}
      {text.slice(title.length)}
    </div>
  );
}

export function DifusionClient() {
  const formId = useId();
  const toast = useToast();
  const [brief, setBrief] = useState("");
  const [links, setLinks] = useState<LinkRow[]>([{ id: 0, url: "" }]);
  const nextLinkId = useRef(1);
  const removalTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [title, setTitle] = useState("");
  /** La persona escribió el título: la IA ya no lo cambia hasta que pida "Sugerir de nuevo". */
  const [titleEdited, setTitleEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [summaryFailed, setSummaryFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [copying, setCopying] = useState(false);
  const requestIdRef = useRef(0);

  const message = useMemo(() => assembleMessage(title, links), [title, links]);

  useEffect(() => () => removalTimers.current.forEach(clearTimeout), []);

  const updateLink = (id: number, url: string) => {
    const previous = links.find(link => link.id === id);
    if (previous?.url && !url.trim()) {
      setLinks(current => current.map(link => link.id === id ? { ...link, url: "", removing: true } : link));
      const timer = setTimeout(() => {
        setLinks(current => {
          const remaining = current.filter(link => link.id !== id);
          if (remaining.filter(link => !link.removing).length < MAX_LINKS && !remaining.some(link => !link.removing && !link.url)) {
            remaining.push({ id: nextLinkId.current++, url: "" });
          }
          return remaining;
        });
        removalTimers.current = removalTimers.current.filter(item => item !== timer);
      }, 180);
      removalTimers.current.push(timer);
      return;
    }
    setLinks(current => {
      const updated = current.map(link => link.id === id ? { ...link, url } : link);
      const active = updated.filter(link => !link.removing);
      if (detectSocialPlatform(url) && active.length < MAX_LINKS && !active.some(link => !link.url)) {
        updated.push({ id: nextLinkId.current++, url: "" });
      }
      return updated;
    });
  };

  useEffect(() => {
    if (titleEdited) {
      requestIdRef.current += 1;
      setSummarizing(false);
      setError(null);
      setSummaryFailed(false);
      return;
    }
    const trimmed = brief.trim();
    if (trimmed.length < BRIEF_MIN) {
      requestIdRef.current += 1;
      setSummarizing(false);
      setTitle("");
      setError(null);
      setSummaryFailed(false);
      return;
    }

    // El título anterior queda a la vista hasta que llegue la nueva sugerencia.
    const id = ++requestIdRef.current;
    setError(null);
    setSummaryFailed(false);
    setSummarizing(true);
    const t = window.setTimeout(() => {
      void summarizeDifusionTitleAction(trimmed).then((result) => {
        if (id !== requestIdRef.current) return;
        setSummarizing(false);
        if (result.error) {
          setSummaryFailed(true);
          setError(result.error);
          return;
        }
        setError(null);
        setTitle(result.title ?? "");
      }).catch(() => {
        if (id !== requestIdRef.current) return;
        setSummarizing(false);
        setSummaryFailed(true);
        setError("No pudimos sugerir el título con IA. Podés escribirlo a mano o probar de nuevo.");
      });
    }, 500);

    return () => {
      window.clearTimeout(t);
      requestIdRef.current += 1;
    };
  }, [brief, retry, titleEdited]);

  function editTitle(value: string) {
    setTitle(value);
    // Vaciarlo devuelve el título a la IA.
    setTitleEdited(value.trim() !== "");
  }

  function suggestAgain() {
    setTitleEdited(false);
    setRetry((value) => value + 1);
  }

  const canSuggest = brief.trim().length >= BRIEF_MIN;
  const copyDisabled = !message || (summarizing && !titleEdited) || copying;

  async function copyMessage() {
    if (!message) return;
    setCopying(true);
    const ok = await copyText(message);
    setCopying(false);
    if (ok) toast.success("Mensaje copiado");
    else toast.error("No se pudo copiar. Seleccioná el texto de la vista previa y copialo a mano.");
  }

  const visibleLinks = links.filter(link => !link.removing);

  return (
    <div>
      <div className="grid gap-3 lg:grid-cols-2 lg:items-start lg:gap-4">
        <section className="card min-w-0" aria-labelledby={`${formId}-content-title`}>
          <div className="card-head">
            <h2 id={`${formId}-content-title`} className="section-title">Contenido</h2>
          </div>
          <div className="card-body space-y-4">
            <Field
              label="Descripción"
              htmlFor={`${formId}-brief`}
              help={`Pegá la descripción completa: la IA sugiere un título breve. Mínimo ${BRIEF_MIN} caracteres.`}
            >
              <textarea
                id={`${formId}-brief`}
                rows={4}
                value={brief}
                onChange={(e) => setBrief(e.target.value)}
                className="textarea"
              />
            </Field>

            <Field
              label="Título"
              htmlFor={`${formId}-title`}
              error={error ?? undefined}
              help={
                titleEdited
                  ? "Lo escribiste vos: la IA no lo cambia. Usá *asteriscos* para negrita."
                  : summarizing
                    ? "Sugiriendo título…"
                    : "La IA lo sugiere a partir de la descripción. Podés editarlo."
              }
            >
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id={`${formId}-title`}
                  type="text"
                  value={title}
                  maxLength={TITLE_MAX}
                  autoComplete="off"
                  placeholder={summarizing && !titleEdited ? "Sugiriendo…" : "Título del mensaje"}
                  onChange={(e) => editTitle(e.target.value)}
                  className="input min-w-0 flex-1 basis-56"
                />
                {(titleEdited || summaryFailed) && canSuggest ? (
                  <button
                    type="button"
                    className="btn btn-secondary shrink-0"
                    onClick={suggestAgain}
                    disabled={summarizing}
                  >
                    <IconRefresh size={14} />
                    <ShortLabel long="Sugerir de nuevo" short="Sugerir" />
                  </button>
                ) : null}
              </div>
            </Field>

            <div>
              <p className="text-[13px] font-medium text-[var(--foreground)]">Enlaces</p>
              <p className="field-help !mt-0.5 mb-2">
                Hasta {MAX_LINKS} enlaces de Facebook, Instagram, TikTok o X. Al pegar uno válido aparece el campo siguiente.
              </p>
              {links.map((link) => {
                const platform = detectSocialPlatform(link.url);
                const position = visibleLinks.findIndex(item => item.id === link.id) + 1;
                const invalid = Boolean(link.url) && !platform;
                return (
                  <div key={link.id} className={`difusion-link-row ${link.removing ? "difusion-link-row-out" : ""}`}>
                    <div className="-mx-1 min-h-0 overflow-hidden px-1">
                      <Field
                        className="pb-3"
                        label={platform ? SOCIAL_PLATFORM_LABELS[platform] : `Enlace ${position || ""}`.trim()}
                        htmlFor={`${formId}-link-${link.id}`}
                        error={invalid ? "No reconocemos este enlace. Pegá uno de Facebook, Instagram, TikTok o X." : undefined}
                      >
                        <input
                          id={`${formId}-link-${link.id}`}
                          type="url"
                          inputMode="url"
                          autoComplete="off"
                          placeholder="https://…"
                          value={link.url}
                          disabled={link.removing}
                          aria-invalid={invalid || undefined}
                          onChange={e => updateLink(link.id, e.target.value)}
                          className="input"
                        />
                      </Field>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="card min-w-0" aria-labelledby={`${formId}-preview-title`}>
          <div className="card-head">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              <h2 id={`${formId}-preview-title`} className="section-title">Mensaje para WhatsApp</h2>
              <span role="status" className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]">
                {summarizing && !titleEdited ? (
                  <>
                    <ButtonSpinner variant="muted" />
                    Sugiriendo título…
                  </>
                ) : null}
              </span>
            </div>
            <button type="button" className="btn btn-primary max-lg:hidden" onClick={copyMessage} disabled={copyDisabled}>
              <IconCopy />
              Copiar mensaje
            </button>
          </div>
          <div className="card-body space-y-3">
            <WhatsAppPreview text={message} title={title.trim()} />
            {message ? (
              <p className="field-help">Así se ve en WhatsApp: el título va en negrita y cada enlace en su línea.</p>
            ) : null}
          </div>
        </section>
      </div>

      <div className="savebar mt-3 lg:hidden">
        <p className="min-w-0 flex-1 text-xs text-[var(--muted)]">
          {summarizing && !titleEdited ? "Sugiriendo título…" : message ? "Mensaje listo" : "Todavía no hay mensaje"}
        </p>
        <button type="button" className="btn btn-primary" onClick={copyMessage} disabled={copyDisabled}>
          <IconCopy />
          <ShortLabel long="Copiar mensaje" short="Copiar" />
        </button>
      </div>
    </div>
  );
}
