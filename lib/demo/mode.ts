/**
 * Modo demo: el panel corre con datos ficticios en memoria, sin base real ni servicios externos.
 * Solo se activa con `DEMO_MODE=1`. Sin esa variable nada de `lib/demo` ni `db/demo` se ejecuta.
 */
export function isDemoMode(): boolean {
  return process.env.DEMO_MODE === "1";
}
