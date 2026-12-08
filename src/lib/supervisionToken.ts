import { randomBytes } from "crypto";
import { SUPERVISION_TTL_MS } from "@/lib/supervision";

const TOKEN_BYTES = 32;

export function generateSupervisionToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function supervisionExpiresAt(from: Date = new Date()): Date {
  return new Date(from.getTime() + SUPERVISION_TTL_MS);
}
