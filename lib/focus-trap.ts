export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return Boolean(target.closest("[role='textbox']"));
}

export function focusableIn(root: HTMLElement): HTMLElement[] {
  const sel = [
    "a[href]",
    "button:not([disabled])",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[role='combobox']:not([disabled])",
    "[tabindex]:not([tabindex='-1'])",
  ].join(",");
  return [...root.querySelectorAll<HTMLElement>(sel)].filter(
    (el) =>
      el.tabIndex !== -1 &&
      !el.hasAttribute("disabled") &&
      !el.closest("[inert]") &&
      el.getClientRects().length > 0,
  );
}

export function handleFocusTrap(
  e: KeyboardEvent,
  root: HTMLElement | null,
): void {
  if (e.key !== "Tab" || !root) return;
  const active = document.activeElement;
  if (active instanceof HTMLElement && active.closest("[data-al-menu]")) return;
  const nodes = focusableIn(root);
  if (nodes.length === 0) return;
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (e.shiftKey && (active === first || !root.contains(active))) {
    e.preventDefault();
    last.focus();
    return;
  }
  if (!e.shiftKey && (active === last || !root.contains(active))) {
    e.preventDefault();
    first.focus();
  }
}
