"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { summarizeDifusionTitleAction } from "@/app/actions/difusion";
import { ButtonSpinner } from "@/components/button-spinner";
import { MessageErrorDialog } from "@/app/(dashboard)/mensajes/message-error-dialog";
import { MessageCopyButton } from "@/app/(dashboard)/mensajes/message-copy-button";
import { detectSocialPlatform, SOCIAL_PLATFORM_LABELS } from "@/lib/difusion-links";
import {
  btnSecondary,
  inputClass,
  sectionClass,
  sectionHeadClass,
  sectionTitleClass,
} from "@/lib/ui/styles";

type LinkRow = { id: number; url: string; removing?: boolean };

const BRIEF_MIN = 10;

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

const TEXTAREA_CLASS =
  "flex h-28 min-h-28 w-full resize-y overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-2xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-sm leading-relaxed text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] placeholder:text-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-50";

function WhatsAppPreview({ text, title }: { text: string; title: string }) {
  if (!text) {
    return (
      <p className="rounded-2xl border border-dashed border-[var(--border)] px-4 py-6 text-sm text-[var(--muted)]">
        El mensaje se arma acá. Escribí qué contar y pegá los links.
      </p>
    );
  }

  return (
    <div className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere] rounded-2xl bg-[var(--muted-bg)] px-4 py-3 text-[15px] leading-relaxed text-[var(--foreground)]">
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
  const [brief, setBrief] = useState("");
  const [links, setLinks] = useState<LinkRow[]>([{ id: 0, url: "" }]);
  const nextLinkId = useRef(1);
  const removalTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [summaryFailed, setSummaryFailed] = useState(false);
  const [retry, setRetry] = useState(0);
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
          if (remaining.filter(link => !link.removing).length < 4 && !remaining.some(link => !link.removing && !link.url)) {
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
      if (detectSocialPlatform(url) && active.length < 4 && !active.some(link => !link.url)) {
        updated.push({ id: nextLinkId.current++, url: "" });
      }
      return updated;
    });
  };

  useEffect(() => {
    const trimmed = brief.trim();
    if (trimmed.length < BRIEF_MIN) {
      requestIdRef.current += 1;
      setSummarizing(false);
      setTitle("");
      setError(null);
      setSummaryFailed(false);
      return;
    }

    const id = ++requestIdRef.current;
    setTitle("");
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
        setError("No pudimos generar el título con IA. Intentá nuevamente. Tu descripción y enlaces se conservaron.");
      });
    }, 500);

    return () => {
      window.clearTimeout(t);
      requestIdRef.current += 1;
    };
  }, [brief, retry]);

  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-2 lg:items-start">
      <div className="min-w-0 space-y-4">
        <section className={sectionClass}>
          <div className={sectionHeadClass}>
            <h2 className={sectionTitleClass}>Mensaje</h2>
          </div>
          <div className="p-4">
            <label htmlFor={`${formId}-brief`} className="sr-only">
              Descripción para resumir
            </label>
            <textarea
              id={`${formId}-brief`}
              rows={3}
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="Pegá la descripción completa. La IA la resume en un título breve."
              className={TEXTAREA_CLASS}
            />
          </div>
          <div className="px-4 pb-4">
            {links.map((link, index) => {
              const platform = detectSocialPlatform(link.url);
              return (
                <div key={link.id} className={`difusion-link-row ${link.removing ? "difusion-link-row-out" : ""}`}>
                  <div className="-mx-1 min-h-0 overflow-hidden px-1">
                    <div className="space-y-1.5 pb-3">
                      <label htmlFor={`${formId}-link-${link.id}`} className="sr-only">
                        {platform ? SOCIAL_PLATFORM_LABELS[platform] : `Enlace ${index + 1}`}
                      </label>
                      <input
                        id={`${formId}-link-${link.id}`}
                        type="url"
                        inputMode="url"
                        autoComplete="off"
                        placeholder={`Enlace ${index + 1}`}
                        value={link.url}
                        disabled={link.removing}
                        onChange={e => updateLink(link.id, e.target.value)}
                        className={inputClass}
                        aria-describedby={link.url && !platform ? `${formId}-link-${link.id}-hint` : undefined}
                      />
                      {link.url && !platform && <p id={`${formId}-link-${link.id}-hint`} className="text-xs text-[var(--muted)]">Ingresá un enlace de Facebook, Instagram, TikTok o X.</p>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className={`${sectionClass} min-w-0`}>
        <div className={sectionHeadClass}>
          <h2 className={sectionTitleClass}>Tu mensaje</h2>
          <div className="flex items-center gap-2">
            {summarizing ? (
              <span className="inline-flex items-center gap-1.5 text-[0.65rem] font-semibold uppercase tracking-wide text-[var(--muted)]">
                <ButtonSpinner variant="muted" />
                Resumiendo
              </span>
            ) : null}
            <MessageCopyButton text={message} label="Copiar" primary disabled={!message || summarizing} />
          </div>
        </div>
        <div className="space-y-4 p-4">
          {error && <MessageErrorDialog error={error} onClose={() => setError(null)} />}
          {summaryFailed && <div className="flex justify-end"><button type="button" className={btnSecondary} onClick={() => setRetry(value => value + 1)}>Reintentar resumen</button></div>}
          <WhatsAppPreview text={message} title={title} />
        </div>
      </section>
    </div>
  );
}
