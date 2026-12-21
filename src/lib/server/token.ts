import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { ParsedProfile } from "@/lib/types";

/** Limit counters for one session. Signed so the client cannot change them; holds no names or preferences. */
export interface SessionClaims {
  sid: string;
  iat: number;
  /** Sonnet calls: round picks and the summary's pick reason. */
  calls: number;
  /** Haiku calls that read the free text and vote notes. Missing on tokens issued before it was split out. */
  parses?: number;
  flags: number;
  reports: number[];
}

/**
 * A search (one pass) makes at most 4 Sonnet calls (3 rounds + the summary's pick) and 4 Haiku calls
 * (the preferences screen + the notes after each round, all of a round's notes in one call). The two
 * counters are separate, so rounds never use up the free-text budget: 20 Sonnet calls = 5 full searches,
 * 40 Haiku calls = 10 searches with notes after every round, at under $0.001 each.
 */
export const LIMITS = {
  callsPerSession: 20,
  parsesPerSession: 40,
  flagsBeforeFreeTextOff: 2,
  reportsPerHour: 5,
  sessionTtlMs: 24 * 60 * 60 * 1000,
};

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (value) return value;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET is not set");
  return "dev-only-session-secret";
}

const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("base64url");

export function newSession(now = Date.now()): SessionClaims {
  return { sid: randomUUID(), iat: now, calls: 0, parses: 0, flags: 0, reports: [] };
}

export function encodeToken(claims: SessionClaims): string {
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function decodeToken(token: string | null, now = Date.now()): SessionClaims | null {
  const [payload, signature] = token?.split(".") ?? [];
  if (!payload || !signature) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const claims = JSON.parse(Buffer.from(payload, "base64url").toString()) as SessionClaims;
  return now - claims.iat > LIMITS.sessionTtlMs ? null : claims;
}

/** Field by field, so the signature does not depend on key order after a JSON round trip. */
const canonicalProfile = (p: ParsedProfile) =>
  JSON.stringify([
    p.summary,
    p.requirements.map((r) => [r.id, r.label, r.kind, r.facet, r.values, ...(r.level ? [r.level] : []), ...(r.fromNotes ? [r.fromNotes] : [])]),
    ...(p.notesSummary ? [p.notesSummary] : []),
    ...(p.notesRead ? [p.notesRead] : []),
    ...(p.wishesRead ? [{ wishesRead: p.wishesRead }] : []),
  ]);

export const signProfile = (profile: ParsedProfile): ParsedProfile => ({
  ...profile,
  sig: sign(`profile:${canonicalProfile(profile)}`),
});

/** The profile as the server parsed it, or null if it is unsigned or was changed on the client. */
export function verifiedProfile(profile: ParsedProfile | null): ParsedProfile | null {
  if (!profile?.sig) return null;
  const expected = Buffer.from(sign(`profile:${canonicalProfile(profile)}`));
  const given = Buffer.from(profile.sig);
  return expected.length === given.length && timingSafeEqual(expected, given) ? profile : null;
}

export const canCallModel = (c: SessionClaims) => c.calls < LIMITS.callsPerSession;
export const canParseText = (c: SessionClaims) => (c.parses ?? 0) < LIMITS.parsesPerSession;
export const freeTextAllowed = (c: SessionClaims) => c.flags < LIMITS.flagsBeforeFreeTextOff;
