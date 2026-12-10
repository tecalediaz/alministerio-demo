import type { SocialNetwork, StructuredSocialAccountDoc } from "./schema";

/**
 * Red tal como la recibe el navegador: sin la contraseña.
 * Solo se sabe si hay una guardada y una referencia opaca para pedirla o conservarla.
 */
export type ClientSocialNetwork = Omit<SocialNetwork, "password"> & {
  hasPassword?: boolean;
  passwordRef?: string;
  /** Contraseña nueva escrita en el formulario; solo viaja del navegador al servidor. */
  newPassword?: string;
};

export type ClientAccountDoc = Omit<StructuredSocialAccountDoc, "socialNetworks"> & {
  socialNetworks?: ClientSocialNetwork[];
};

export function networkHasPassword(network: ClientSocialNetwork): boolean {
  return !!network.newPassword || !!network.hasPassword;
}

/** Clave para pedir/recordar una contraseña concreta de una cuenta. */
export function passwordVaultKey(accountId: string, passwordRef: string): string {
  return `${accountId}:${passwordRef}`;
}
