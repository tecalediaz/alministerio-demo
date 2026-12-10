import type { ClientAccountDoc, ClientSocialNetwork } from "./client-doc";
import {
  accountPasswordRef,
  encryptAccountPassword,
  isEncryptedAccountPassword,
  sealAccountPassword,
} from "./password-crypto";
import type {
  SocialNetwork,
  StructuredSocialAccountDoc,
  StructuredSocialAccountDocInput,
} from "./schema";

/** Saca las contraseñas del documento antes de mandarlo al navegador. */
export function toClientDoc(accountId: string, doc: StructuredSocialAccountDoc): ClientAccountDoc {
  const { socialNetworks, ...rest } = doc;
  if (!socialNetworks) return rest;
  return {
    ...rest,
    socialNetworks: socialNetworks.map((network): ClientSocialNetwork => {
      const { password, ...visible } = network;
      return password
        ? { ...visible, hasPassword: true, passwordRef: accountPasswordRef(accountId, password) }
        : { ...visible, hasPassword: false };
    }),
  };
}

/** Contraseña guardada (cifrada o vieja en plano) que corresponde a una referencia. */
export function findStoredPassword(
  accountId: string,
  doc: StructuredSocialAccountDoc | null,
  passwordRef: string,
): { platform: SocialNetwork["platform"]; stored: string } | null {
  for (const network of doc?.socialNetworks ?? []) {
    if (network.password && accountPasswordRef(accountId, network.password) === passwordRef) {
      return { platform: network.platform, stored: network.password };
    }
  }
  return null;
}

/**
 * Arma el documento a guardar a partir de lo que mandó el navegador y lo guardado:
 * contraseña nueva → se cifra; referencia → se conserva el valor guardado tal cual;
 * nada → la red queda sin contraseña. Si una referencia no aparece, lo guardado cambió.
 */
export function mergeDocForStorage(
  accountId: string,
  input: StructuredSocialAccountDocInput,
  stored: StructuredSocialAccountDoc | null,
  key: Buffer | null,
  warn?: (message: string) => void,
): { ok: true; doc: StructuredSocialAccountDoc } | { ok: false; reason: "stale" } {
  const { socialNetworks, ...rest } = input;
  if (!socialNetworks) return { ok: true, doc: rest };
  const networks: SocialNetwork[] = [];
  for (const network of socialNetworks) {
    let password: string | undefined;
    if (network.newPassword) {
      password = sealAccountPassword(network.newPassword, key, warn);
    } else if (network.passwordRef) {
      const found = findStoredPassword(accountId, stored, network.passwordRef);
      if (!found) return { ok: false, reason: "stale" };
      password = found.stored;
    }
    const next: SocialNetwork = { platform: network.platform };
    if (network.username !== undefined) next.username = network.username;
    if (password !== undefined) next.password = password;
    const profileUrl = network.profileUrl?.trim();
    if (profileUrl) next.profileUrl = profileUrl;
    if (network.notes !== undefined) next.notes = network.notes;
    networks.push(next);
  }
  return { ok: true, doc: { ...rest, socialNetworks: networks } };
}

/**
 * Para el script de migración: cifra las contraseñas que siguen en texto plano dentro del
 * JSON crudo guardado (sin pasar por zod, así no se altera nada más). Con `key` en `null`
 * solo cuenta. Las ya cifradas no se tocan, así que correrlo dos veces no cambia nada.
 */
export function sealPlainPasswordsInRawDoc(
  raw: unknown,
  key: Buffer | null,
): { doc: unknown; plain: number } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { doc: raw, plain: 0 };
  const networks = (raw as { socialNetworks?: unknown }).socialNetworks;
  if (!Array.isArray(networks)) return { doc: raw, plain: 0 };
  let plain = 0;
  const next = networks.map((network: unknown) => {
    if (!network || typeof network !== "object") return network;
    const password = (network as { password?: unknown }).password;
    if (typeof password !== "string" || !password || isEncryptedAccountPassword(password)) return network;
    plain++;
    return key ? { ...network, password: encryptAccountPassword(password, key) } : network;
  });
  return { doc: key && plain > 0 ? { ...raw, socialNetworks: next } : raw, plain };
}
