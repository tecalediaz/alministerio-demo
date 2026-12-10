"use client";

/** Imagen de ejemplo (Unsplash, libre): espacio de trabajo / institucional neutro. */
const DEMO_MEDIA_SRC =
  "https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=900&q=80";

function CharCount({ text, max }: { text: string; max: number }) {
  const n = text.length;
  const over = n > max;
  return (
    <span className={over ? "text-red-500" : "text-[var(--muted)]"}>
      {n}/{max}
    </span>
  );
}

function PreviewAvatarLight({ size = 40 }: { size?: number }) {
  const s = `${size}px`;
  return (
    <div
      className="shrink-0 overflow-hidden rounded-full bg-white shadow-sm ring-1 ring-black/10"
      style={{ width: s, height: s }}
    >
      <img
        src="/isotipo.svg"
        alt=""
        width={size}
        height={size}
        className="size-full object-contain p-1.5"
        decoding="async"
      />
    </div>
  );
}

function PreviewAvatarDark({ size = 40 }: { size?: number }) {
  const s = `${size}px`;
  return (
    <div
      className="shrink-0 overflow-hidden rounded-full bg-white/10 ring-1 ring-white/20"
      style={{ width: s, height: s }}
    >
      <img
        src="/isotipo-dark.svg"
        alt=""
        width={size}
        height={size}
        className="size-full object-contain p-1.5"
        decoding="async"
      />
    </div>
  );
}

function DemoMediaImage({ className }: { className?: string }) {
  return (
    <img
      src={DEMO_MEDIA_SRC}
      alt=""
      className={className}
      loading="lazy"
      decoding="async"
    />
  );
}

export function FacebookPreview({ copy }: { copy: string }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[#f0f2f5] p-4 text-[#050505] shadow-inner">
      <div className="mb-3 flex items-center gap-2">
        <PreviewAvatarLight size={40} />
        <div>
          <p className="text-sm font-semibold">AlMinisterio</p>
          <p className="text-xs text-gray-600">Facebook · Ahora</p>
        </div>
      </div>
      <p className="whitespace-pre-wrap text-[15px] leading-snug">{copy || "…"}</p>
      <DemoMediaImage className="mt-4 h-48 w-full rounded-lg object-cover" />
    </div>
  );
}

export function InstagramPreview({ copy }: { copy: string }) {
  return (
    <div className="mx-auto max-w-[320px] rounded-xl border border-[var(--border)] bg-black text-white shadow-lg">
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
        <PreviewAvatarDark size={32} />
        <span className="text-sm font-medium">AlMinisterio</span>
      </div>
      <div className="aspect-square w-full overflow-hidden bg-zinc-900">
        <DemoMediaImage className="size-full object-cover" />
      </div>
      <div className="space-y-2 p-3 text-sm">
        <p className="whitespace-pre-wrap leading-relaxed">{copy || "…"}</p>
      </div>
    </div>
  );
}

export function XPreview({ copy }: { copy: string }) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-black p-4 text-white">
      <div className="mb-3 flex gap-3">
        <PreviewAvatarDark size={40} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
            <span className="font-bold">AlMinisterio</span>
            <span className="text-zinc-500">@alministerio · ahora</span>
          </div>
          <p className="mt-1 whitespace-pre-wrap text-[15px] leading-snug">
            {copy || "…"}
          </p>
        </div>
      </div>
      <div className="flex justify-end text-xs">
        <CharCount text={copy} max={280} />
      </div>
    </div>
  );
}
