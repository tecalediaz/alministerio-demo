/** Datos de Meta de un caso que llegó por Instagram o Facebook. */
export type MetaCaseInfo = {
  conversationId: string;
  platform: "INSTAGRAM" | "FACEBOOK";
  pageId: string;
  lastInboundAt: string | null;
  sendError: string | null;
};

/** Un caso de la bandeja tal como llega al navegador (fechas en ISO). */
export type BoardRow = {
  id: string;
  caseNumber: number;
  accountId: string;
  platform: string;
  socialUsername: string;
  originalMessage: string;
  whatsappText: string | null;
  replyText: string | null;
  createdAt: string;
  createdByName: string | null;
  createdByEmail: string | null;
  hasScreenshot: boolean;
  status: string;
  assignedToUserId: string | null;
  /** Cuándo se copió para derivar al área (solo si sigue derivada). */
  derivedAt: string | null;
  /** Los casos de Meta traen su conversación; los cargados a mano, `null`. */
  meta: MetaCaseInfo | null;
};

export type MessageUser = { id: string; name: string };
