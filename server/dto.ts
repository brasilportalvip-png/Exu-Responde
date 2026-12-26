// ======================================================
// PUBLIC USER DTO & DATA SANITIZATION
// Previne vazamento de IP, deviceId, fraudReasons e dados internos
// ======================================================

export interface PublicUserDTO {
  id: string;
  email: string;
  name: string;
  birthName?: string;
  birthDate?: string;
  birthTime?: string;
  birthPlace?: string;
  level: string;
  xp: number;
  credits: number;
  role: "admin" | "user";
  avatarSeed: string;
  createdAt: string;
  emailVerified: boolean;

  // Contas de nascimento, refeitas a cada resposta (ver contaPublica)
  signoSolar?: string;
  elementoSigno?: string;
  planetaRegente?: string;

  luaNatal?: string;
  faseLua?: string;
  planetasNatais?: Array<{ astro: string; signo: string }>;
  elementoDominante?: string;
  mapaVibracional?: { Fogo: number; Terra: number; Ar: number; Agua: number };

  destinyNumber?: number;
  soulNumber?: number;
  expressionNumber?: number;
  personalYear?: number;
}

export function toPublicUserDTO(docId: string, rawData: Record<string, any>): PublicUserDTO {
  return {
    id: docId,
    email: String(rawData.email || "").trim(),
    name: String(rawData.name || "").trim(),
    birthName: rawData.birthName ? String(rawData.birthName).trim() : undefined,
    birthDate: rawData.birthDate ? String(rawData.birthDate).trim() : undefined,
    birthTime: rawData.birthTime !== undefined ? String(rawData.birthTime).trim() : undefined,
    birthPlace: rawData.birthPlace ? String(rawData.birthPlace).trim() : undefined,
    level: rawData.level || "Buscador",
    xp: Number(rawData.xp || 0),
    credits: Number(rawData.credits || 0),
    role: rawData.role === "admin" ? "admin" : "user",
    avatarSeed: rawData.avatarSeed || "eleg_seed_1",
    createdAt: rawData.createdAt || new Date().toISOString(),
    emailVerified: Boolean(rawData.emailVerified),

    destinyNumber: rawData.destinyNumber !== undefined ? Number(rawData.destinyNumber) : undefined,
    soulNumber: rawData.soulNumber !== undefined ? Number(rawData.soulNumber) : undefined,
    expressionNumber: rawData.expressionNumber !== undefined ? Number(rawData.expressionNumber) : undefined,
    personalYear: rawData.personalYear !== undefined ? Number(rawData.personalYear) : undefined,
  };
}
