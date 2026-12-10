/** Primitivos visuales alineados a Linea: pastillas, glass, títulos en caja alta. */

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]";

export const labelClass =
  "block text-xs font-medium text-[var(--muted)]";

export const inputClass =
  `flex h-10 w-full rounded-full border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm text-[var(--foreground)] ${focusRing} placeholder:text-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-50`;

export const textareaClass =
  `flex min-h-[6.5rem] w-full resize-y rounded-2xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--foreground)] ${focusRing} placeholder:text-[var(--muted)] disabled:cursor-not-allowed disabled:opacity-50`;

export const cardClass =
  "rounded-2xl border border-[var(--border)] bg-[var(--card)]";

export const panelClass =
  "glass rounded-2xl p-5";

export const sectionClass =
  "overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)]";

export const sectionHeadClass =
  "flex items-center justify-between gap-3 border-b border-[var(--border)]/60 px-4 py-3";

export const sectionTitleClass =
  "text-sm font-semibold uppercase tracking-wide text-[var(--foreground)]";

export const btnPrimary =
  "ui-btn inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-fg)] outline-none transition-colors hover:opacity-90 disabled:pointer-events-none disabled:opacity-50";

export const btnSecondary =
  "ui-btn inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-[var(--border)] bg-[var(--card)] px-4 text-sm font-medium text-[var(--foreground)] outline-none transition-colors hover:bg-[var(--muted-bg)] disabled:opacity-50";

export const btnGhost =
  "ui-btn inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3 text-sm font-medium text-[var(--foreground)] outline-none transition-colors hover:bg-[var(--muted-bg)] disabled:opacity-50";

export const btnDanger =
  "ui-btn inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--destructive)] px-4 text-sm font-medium text-white outline-none transition-colors hover:opacity-90 disabled:pointer-events-none disabled:opacity-50";

/** Put an @container on the card/row. Labels fit from 36rem; icons keep 44px targets. */
const responsiveActionSize = ' action-tooltip compact-pending w-11 shrink-0 @min-[36rem]:w-auto @min-[36rem]:px-3';
export const responsiveActionSecondaryClass = btnSecondary.replace('h-10','h-11').replace('px-4','px-0') + responsiveActionSize;
export const responsiveActionGhostClass = btnGhost.replace('h-10','h-11').replace('px-3','px-0') + responsiveActionSize;

export const badgeClass =
  "inline-flex items-center whitespace-nowrap rounded-full border border-transparent bg-[var(--muted-bg)] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[var(--foreground)]";

export const overlayClass =
  "liquid-glass-overlay fixed inset-0 z-[100] flex items-center justify-center p-4";

export const dialogPanelClass =
  "liquid-glass relative flex max-h-[min(90dvh,42rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl p-6";

/** Use inside an @container wrapper: columns follow the available form width. */
export const formGridClass =
  "grid min-w-0 grid-cols-1 items-start gap-4 @min-[28rem]:grid-cols-2 @min-[48rem]:grid-cols-3 @min-[64rem]:grid-cols-4";

export const formWideFieldClass = "min-w-0 @min-[48rem]:col-span-2";
export const formFullWidthClass = "col-span-full min-w-0";
