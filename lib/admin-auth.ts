import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "admin_auth";
const SESSION_HOURS = 12;

// 회원 시스템이 없는 내부용 관리자 화면이라 공유 비밀번호 + 휴대폰 인증 앱(OTP) 6자리로 보호한다.
// 비밀번호가 새도 인증 앱이 없으면 못 들어온다.
// - ADMIN_PASSWORD: 공유 비밀번호 (16자 이상 권장)
// - ADMIN_TOTP_SECRET: 인증 앱 등록용 비밀값(base32). 없으면 로그인 자체가 막힌다(설정 누락 시 열리지 않게).

function safeEqual(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function adminAuthConfigured() {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_TOTP_SECRET);
}

export function checkAdminPassword(input: string): boolean {
  const password = process.env.ADMIN_PASSWORD ?? "";
  return password.length > 0 && safeEqual(input, password);
}

function base32Decode(s: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const c of s.replace(/[\s=]/g, "").toUpperCase()) {
    const v = alphabet.indexOf(c);
    if (v < 0) throw new Error("bad base32");
    bits += v.toString(2).padStart(5, "0");
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

function totpAt(key: Buffer, step: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", key).update(msg).digest();
  const o = h[h.length - 1] & 0xf;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1_000_000).padStart(6, "0");
}

/** 인증 앱 6자리 확인 (휴대폰 시계 오차를 감안해 앞뒤 30초까지 허용) */
export function checkAdminOtp(code: string): boolean {
  const secret = process.env.ADMIN_TOTP_SECRET ?? "";
  if (!secret || !/^\d{6}$/.test(code)) return false;
  const key = base32Decode(secret);
  const step = Math.floor(Date.now() / 30_000);
  return [-1, 0, 1].some((d) => safeEqual(totpAt(key, step + d), code));
}

// 쿠키 = "만료시각.서명". 서명 키는 비밀번호+OTP 비밀값에서 만들어서, 둘 중 하나를 바꾸면 기존 로그인이 모두 풀린다.
function signingKey() {
  return createHash("sha256")
    .update(`njretail-admin-session:${process.env.ADMIN_PASSWORD ?? ""}:${process.env.ADMIN_TOTP_SECRET ?? ""}`)
    .digest();
}

export { COOKIE_NAME as ADMIN_COOKIE_NAME, SESSION_HOURS as ADMIN_SESSION_HOURS };

export function adminSessionToken(): string {
  const exp = String(Date.now() + SESSION_HOURS * 3600_000);
  return `${exp}.${createHmac("sha256", signingKey()).update(exp).digest("hex")}`;
}

export function isValidAdminToken(token: string | undefined): boolean {
  if (!token || !adminAuthConfigured()) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return safeEqual(sig, createHmac("sha256", signingKey()).update(exp).digest("hex"));
}
