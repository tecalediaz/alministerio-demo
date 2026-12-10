"use client";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let capturedPrompt: BeforeInstallPromptEvent | null = null;
let listening = false;

export function preparePwaInstall(): void {
  if (typeof window === "undefined" || listening) return;
  listening = true;
  void navigator.serviceWorker?.register("/sw.js").catch(() => {});
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    capturedPrompt = e as BeforeInstallPromptEvent;
  });
  window.addEventListener("appinstalled", () => {
    capturedPrompt = null;
  });
}

export function isIosDevice(): boolean {
  const ua = navigator.userAgent;
  if (/iPhone|iPod/.test(ua)) return true;
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

export function isStandaloneDisplay(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

async function waitForNativePrompt(ms: number): Promise<boolean> {
  const start = Date.now();
  while (!capturedPrompt && Date.now() - start < ms) {
    await new Promise((r) => setTimeout(r, 120));
  }
  return Boolean(capturedPrompt);
}

/**
 * Tiene que llamarse desde un clic. En Android abre el instalador nativo;
 * en iOS abre Compartir (ahí está «Agregar a pantalla de inicio»).
 */
export async function installAppFromGesture(): Promise<"installed" | "shared" | "unavailable"> {
  preparePwaInstall();
  try {
    await navigator.serviceWorker?.ready;
  } catch {
    /* sin SW el prompt de Android puede no aparecer */
  }

  if (!capturedPrompt) {
    await waitForNativePrompt(1500);
  }

  if (capturedPrompt) {
    const prompt = capturedPrompt;
    capturedPrompt = null;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    return outcome === "accepted" ? "installed" : "unavailable";
  }

  if (typeof navigator.share === "function") {
    await navigator.share({
      title: "Alministerio",
      text: "Agregá Alministerio a la pantalla de inicio",
      url: window.location.origin,
    });
    return "shared";
  }

  return "unavailable";
}
