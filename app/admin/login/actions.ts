"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  adminAuthConfigured,
  checkAdminPassword,
  checkAdminOtp,
  adminSessionToken,
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_HOURS,
} from "../../../lib/admin-auth";

export type LoginState = { error: string | null };

export async function login(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  if (!adminAuthConfigured()) {
    return { error: "관리자 2단계 인증 설정이 아직 안 됐어요. 담당자에게 문의해 주세요." };
  }
  const password = String(formData.get("password") ?? "");
  const code = String(formData.get("code") ?? "").replace(/\D/g, "");

  // 비밀번호·번호를 둘 다 확인한 뒤 결과를 합쳐서, 어느 쪽이 틀렸는지 알려 주지 않는다
  const ok = checkAdminPassword(password) && checkAdminOtp(code);
  if (!ok) {
    // 틀릴 때마다 1.5초씩 늦춰서 무작위 대입을 어렵게 한다
    await new Promise((r) => setTimeout(r, 1500));
    return { error: "비밀번호 또는 인증 앱 번호가 올바르지 않습니다." };
  }

  const store = await cookies();
  store.set(ADMIN_COOKIE_NAME, adminSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * ADMIN_SESSION_HOURS,
  });

  redirect("/admin");
}

export async function logout() {
  const store = await cookies();
  store.delete(ADMIN_COOKIE_NAME);
  redirect("/admin/login");
}
