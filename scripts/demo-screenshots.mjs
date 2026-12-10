// Regenera las capturas de la demo en docs/demo/capturas.
//
//   1. En una terminal:  npm run dev:demo
//   2. En otra:          node scripts/demo-screenshots.mjs
//
// No usa dependencias: maneja Google Chrome sin ventana por su puerto de depuración.
// Variables opcionales: DEMO_URL (por defecto http://localhost:3000) y CHROME_PATH.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = (process.env.DEMO_URL ?? "http://localhost:3000").replace(/\/$/, "");
const OUT = join(import.meta.dirname, "..", "docs", "demo", "capturas");
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };
const id = (n) => `d0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** Qué se captura. `user` es un perfil de lib/demo/users.ts; `cuentas` escribe antes el código de Cuentas. */
const SHOTS_ALL = [
  { name: "01-ingreso", path: "/login" },
  { name: "02-inicio", path: "/", user: "admin" },
  { name: "03-calendario", path: "/al-calendario", user: "admin" },
  { name: "04-mensajes", path: "/mensajes", user: "admin" },
  { name: "05-tramites", path: "/pagina/tramites?area=todas", user: "admin" },
  { name: "06-tramite-inscripciones", path: `/tramites/${id(401)}`, user: "admin" },
  { name: "07-destacados", path: "/pagina/destacados?area=todas", user: "admin" },
  { name: "08-programa-pagos", path: `/acreditacion/${id(501)}`, user: "admin" },
  { name: "09-areas", path: "/organizacion", user: "admin" },
  { name: "10-cuentas", path: "/accounts/tabla", user: "admin", cuentas: true },
  { name: "11-usuarios", path: "/users", user: "admin" },
  { name: "12-inicio-perfil-area", path: "/", user: "area" },
  { name: "13-inicio-celular", path: "/", user: "admin", viewport: MOBILE },
];
const SHOTS = process.env.ONLY ? SHOTS_ALL.filter((shot) => process.env.ONLY.split(",").includes(shot.name)) : SHOTS_ALL;

const CHROME = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].find((path) => path && existsSync(path));
if (!CHROME) throw new Error("No encontré Google Chrome. Indicá su ruta con CHROME_PATH.");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  const response = await fetch(`${BASE}/login`);
  if (!(await response.text()).includes("perfil de prueba")) throw new Error("no es la demo");
} catch {
  throw new Error(`No hay una demo corriendo en ${BASE}. Levantala con "npm run dev:demo" (o indicá DEMO_URL).`);
}

const profile = await mkdtemp(join(tmpdir(), "demo-capturas-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--hide-scrollbars", "--no-first-run", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });

try {
  const port = await new Promise((resolve, reject) => {
    let log = "";
    chrome.stderr.on("data", (chunk) => {
      log += chunk;
      const match = log.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//);
      if (match) resolve(match[1]);
    });
    chrome.on("exit", () => reject(new Error("Chrome se cerró antes de empezar.")));
    setTimeout(() => reject(new Error("Chrome no respondió.")), 20_000);
  });
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const socket = new WebSocket(targets.find((target) => target.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });

  let nextId = 0;
  const waiting = new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    const entry = waiting.get(message.id);
    if (!entry) return;
    waiting.delete(message.id);
    if (message.error) entry.reject(new Error(message.error.message)); else entry.resolve(message.result);
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    waiting.set(++nextId, { resolve, reject });
    socket.send(JSON.stringify({ id: nextId, method, params }));
  });
  const evaluate = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;
  const until = async (expression, what) => {
    for (let i = 0; i < 150; i++) {
      if (await evaluate(expression).catch(() => false)) return;
      await sleep(200);
    }
    const where = await evaluate("location.pathname").catch(() => "?");
    throw new Error(`Se agotó la espera: ${what} (estaba en ${where})`);
  };
  const go = async (path) => {
    await send("Page.navigate", { url: BASE + path });
    await sleep(300);
    await until("document.readyState === 'complete'", `cargar ${path}`);
  };
  /** La página terminó de dibujarse: sin esqueletos de carga y con las tipografías listas. */
  const settle = async () => {
    await until("!document.querySelector('[aria-busy=\"true\"], .animate-pulse')", "que termine de cargar");
    await evaluate("document.fonts.ready.then(() => true)");
    await sleep(700);
  };

  await send("Page.enable");
  let currentUser = null;
  await mkdir(OUT, { recursive: true });

  for (const shot of SHOTS) {
    const viewport = shot.viewport ?? DESKTOP;
    await send("Emulation.setDeviceMetricsOverride", { ...viewport, deviceScaleFactor: 2, mobile: viewport === MOBILE });

    if ((shot.user ?? null) !== currentUser) {
      await send("Network.clearBrowserCookies");
      if (shot.user) {
        await go("/login");
        await evaluate(`document.querySelector('button[name="user"][value="${shot.user}"]').click()`);
        await until("location.pathname !== '/login'", `entrar como ${shot.user}`);
      }
      currentUser = shot.user ?? null;
    }
    if (shot.cuentas) {
      // Cuentas pide el código en cada carga completa: se desbloquea yendo directo a la pantalla buscada.
      await go(shot.path);
      await until("!!document.querySelector('input[name=\"code\"]')", "el código de Cuentas");
      await evaluate("document.querySelector('input[name=\"code\"]').focus()");
      await send("Input.insertText", { text: "demo" });
      await evaluate("document.querySelector('input[name=\"code\"]').form.requestSubmit()");
      await until(`location.pathname === ${JSON.stringify(shot.path.split("?")[0])} && !document.querySelector('input[name="code"]')`, "abrir Cuentas");
    } else {
      await go(shot.path);
    }
    await settle();
    // El indicador de desarrollo de Next no es parte del panel.
    await evaluate("document.querySelectorAll('nextjs-portal').forEach((node) => node.remove())");
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    await writeFile(join(OUT, `${shot.name}.png`), Buffer.from(data, "base64"));
    console.log(`✓ ${shot.name}.png`);
  }
  socket.close();
} finally {
  chrome.kill();
  await sleep(300);
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
