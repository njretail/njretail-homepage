// 빌드가 끝난 뒤 "손님 브라우저로 내려가는 파일"에 비밀 키가 섞였는지 검사한다.
// 하나라도 나오면 빌드를 실패시켜서 배포 자체가 안 되게 한다. (package.json의 postbuild)
// 키 값은 화면에 찍지 않고, 어떤 변수가 어느 파일에서 나왔는지만 알려 준다.
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

// 1) 비밀 값 모으기: 환경변수 + .env 파일들 (NEXT_PUBLIC_ 로 시작하는 공개용은 제외)
const SECRET_NAME = /(SECRET|SERVICE_ROLE|PASSWORD|PRIVATE|TOKEN|API_KEY|_KEY$)/i;
const secrets = new Map();
function addSecret(name, value) {
  if (!name || name.startsWith("NEXT_PUBLIC_") || !SECRET_NAME.test(name)) return;
  const v = String(value ?? "").trim().replace(/^["']|["']$/g, "");
  if (v.length >= 8) secrets.set(v, name);
}
for (const [k, v] of Object.entries(process.env)) addSecret(k, v);
for (const f of [".env", ".env.local", ".env.production", ".env.production.local"]) {
  const p = path.join(root, f);
  if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
    if (m) addSecret(m[1], m[2]);
  }
}

// 2) 값을 몰라도 모양만으로 잡는 비밀 키 패턴
const PATTERNS = [
  ["Supabase secret 키", /sb_secret_[A-Za-z0-9_-]{8,}/],
  ["토스 시크릿 키", /\b(live|test)_g?sk_[A-Za-z0-9]{8,}/],
];
function hasServiceRoleJwt(text) {
  for (const m of text.matchAll(/eyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g)) {
    try {
      if (JSON.parse(Buffer.from(m[1], "base64url").toString()).role === "service_role") return true;
    } catch {}
  }
  return false;
}

// 3) 브라우저로 내려가는 파일: 정적 JS/CSS + 미리 만들어 둔 HTML/RSC
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(js|mjs|css|html|rsc|json|txt)$/.test(e.name)) out.push(p);
  }
  return out;
}
const files = [...walk(path.join(root, ".next", "static")), ...walk(path.join(root, ".next", "server", "app")).filter((f) => /\.(html|rsc)$/.test(f)), ...walk(path.join(root, "public"))];
if (!fs.existsSync(path.join(root, ".next", "static"))) {
  console.error("✗ 비밀 키 검사: .next/static 이 없어요. 빌드 후에 실행해 주세요.");
  process.exit(1);
}

const problems = [];
for (const f of files) {
  const text = fs.readFileSync(f, "utf8");
  const rel = path.relative(root, f);
  for (const [value, name] of secrets) if (text.includes(value)) problems.push(`${name} 값이 ${rel} 에 들어 있어요`);
  for (const [label, re] of PATTERNS) if (re.test(text)) problems.push(`${label} 모양의 문자열이 ${rel} 에 들어 있어요`);
  if (hasServiceRoleJwt(text)) problems.push(`Supabase service_role 키가 ${rel} 에 들어 있어요`);
}

if (problems.length) {
  console.error("\n✗ 비밀 키가 브라우저용 파일에 섞였어요. 배포를 막습니다.\n");
  for (const p of [...new Set(problems)]) console.error("  - " + p);
  console.error("\n  → 해당 값을 쓰는 코드를 서버 전용 파일로 옮기고, 이미 배포됐다면 그 키를 즉시 교체하세요.\n");
  process.exit(1);
}
console.log(`✓ 비밀 키 검사 통과 (브라우저용 파일 ${files.length}개, 비밀 값 ${secrets.size}개 대조)`);
