// Obfuscated hostname allowlist to discourage naive static mirrors on third-party domains.
const d = (codes: number[]): string => String.fromCharCode(...codes);

const ALLOWED_EXACT = new Set([
  d([108, 111, 99, 97, 108, 104, 111, 115, 116]), // localhost
  d([49, 50, 55, 46, 48, 46, 48, 46, 49]), // 127.0.0.1
  d([112, 111, 116, 101, 98, 111, 46, 99, 111, 109]), // potebo.com
  d([97, 105, 45, 97, 108, 108, 45, 115, 116, 97, 114, 115, 46, 112, 97, 103, 101, 115, 46, 100, 101, 118]), // ai-all-stars.pages.dev
]);

const ALLOWED_SUFFIXES = [
  d([46, 112, 111, 116, 101, 98, 111, 46, 99, 111, 109]), // .potebo.com
  d([46, 97, 105, 45, 97, 108, 108, 45, 115, 116, 97, 114, 115, 46, 112, 97, 103, 101, 115, 46, 100, 101, 118]), // .ai-all-stars.pages.dev
];

export const OFFICIAL_URL =
  d([104, 116, 116, 112, 115, 58, 47, 47, 97, 105, 102, 105, 103, 104, 116, 46, 112, 111, 116, 101, 98, 111, 46, 99, 111, 109]);

export function isAuthorizedHost(): boolean {
  if (typeof window === "undefined") return true;
  const host = (window.location.hostname || "").toLowerCase();
  if (ALLOWED_EXACT.has(host)) return true;
  for (let i = 0; i < ALLOWED_SUFFIXES.length; i++) {
    if (host.endsWith(ALLOWED_SUFFIXES[i])) return true;
  }
  return false;
}
