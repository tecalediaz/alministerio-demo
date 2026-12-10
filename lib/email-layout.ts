import type { EmailContent } from "./email";

export function escapeEmailHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

type Block = { kind: "p"; text: string } | { kind: "button"; label: string; url: string } | { kind: "note"; text: string };

/** Arma un correo simple: los textos se escapan; el botón lleva su enlace también en texto plano. */
export function buildEmail(subject: string, blocks: Block[]): EmailContent {
  const html = blocks
    .map((block) => {
      if (block.kind === "button") {
        const url = escapeEmailHtml(block.url);
        return `<p style="margin:24px 0"><a href="${url}" style="display:inline-block;background:#1f3fbf;color:#ffffff;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:6px">${escapeEmailHtml(block.label)}</a></p><p style="margin:0 0 16px;font-size:13px;color:#5b6270">Si el botón no funciona, copiá este enlace: <a href="${url}" style="color:#1f3fbf;word-break:break-all">${url}</a></p>`;
      }
      if (block.kind === "note") return `<p style="margin:16px 0 0;font-size:13px;color:#5b6270">${escapeEmailHtml(block.text)}</p>`;
      return `<p style="margin:0 0 12px">${escapeEmailHtml(block.text)}</p>`;
    })
    .join("");
  const text = blocks
    .map((block) => (block.kind === "button" ? `${block.label}: ${block.url}` : block.text))
    .join("\n\n");
  return {
    subject,
    html: `<!doctype html><html lang="es"><body style="margin:0;background:#f4f5f7;padding:24px"><div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e3e5ea;border-radius:8px;padding:24px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1b1f27"><p style="margin:0 0 16px;font-weight:700">AlMinisterio</p>${html}</div></body></html>`,
    text: `AlMinisterio\n\n${text}\n`,
  };
}
