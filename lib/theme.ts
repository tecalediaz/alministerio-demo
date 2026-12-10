const THEME_STORAGE_KEY = "alministerio-theme";
const THEME_MIGRATION_KEY = "alministerio-theme-default-light";

export type ResolvedTheme = "light" | "dark";

const THEME_ANIM_MS = 380;
const THEME_ANIM_CLASS = "theme-animating";

export function getSystemTheme(): ResolvedTheme {
  if (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  ) {
    return "dark";
  }
  return "light";
}

const THEME_COLOR_LIGHT = "#e1e8f0";
const THEME_COLOR_DARK = "#111113";

function applyThemeColor(resolved: ResolvedTheme): void {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute(
      "content",
      resolved === "dark" ? THEME_COLOR_DARK : THEME_COLOR_LIGHT,
    );
  }
}

/** Aplica la clase `.dark` según el tema ya resuelto. */
export function applyResolvedTheme(resolved: ResolvedTheme): void {
  const root = document.documentElement;
  if (resolved === "dark") root.classList.add("dark");
  else root.classList.remove("dark");
  applyThemeColor(resolved);
}

export function applySystemTheme(): void {
  applyResolvedTheme(getSystemTheme());
}

function runThemeChange(apply: () => void): void {
  if (typeof document === "undefined") return;

  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduced) {
    apply();
    return;
  }

  const root = document.documentElement;
  const finish = () => {
    root.classList.remove(THEME_ANIM_CLASS);
  };

  const start = () => {
    root.classList.add(THEME_ANIM_CLASS);
    apply();
    window.setTimeout(finish, THEME_ANIM_MS);
  };

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { finished: Promise<void> };
  };

  if (typeof doc.startViewTransition === "function") {
    try {
      const transition = doc.startViewTransition(() => {
        apply();
      });
      void transition.finished.finally(finish);
      root.classList.add(THEME_ANIM_CLASS);
      return;
    } catch {
      /* fallback abajo */
    }
  }

  start();
}

/** Cambia el tema con animación (View Transition o fade CSS). */
export function applySystemThemeAnimated(): void {
  const next = getSystemTheme();
  const current = document.documentElement.classList.contains("dark")
    ? "dark"
    : "light";
  if (next === current) {
    applyResolvedTheme(next);
    return;
  }
  runThemeChange(() => applyResolvedTheme(next));
}

/** Contenido del script inline (beforeInteractive) para evitar parpadeo. */
export function themeInitScript(): string {
  const k = JSON.stringify(THEME_STORAGE_KEY);
  const mk = JSON.stringify(THEME_MIGRATION_KEY);
  return `(function(){try{localStorage.removeItem(${k});localStorage.removeItem(${mk});var d=document.documentElement;var dark=matchMedia("(prefers-color-scheme: dark)").matches;if(dark)d.classList.add("dark");else d.classList.remove("dark");var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",dark?"#111113":"#e1e8f0");}catch(e){}})();`;
}
