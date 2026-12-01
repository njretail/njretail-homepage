import { redirect } from "next/navigation";
import { CTAButton, Footer, Header } from "../components/site-shell";

// 공동구매몰(다모아마켓, 별도 저장소 njretail/damoa-market)로 보내는 입구.
// Vercel 환경변수 MARKET_URL에 몰 주소를 넣으면 바로 이동하고, 없으면 오픈 준비 안내를 보여준다.
export const dynamic = "force-dynamic";

export const metadata = { title: "공동구매 | 엔제이리테일" };

export default function GroupBuyPage() {
  const url = process.env.MARKET_URL;
  // 운영은 https만, 로컬 개발에서는 http://localhost 몰도 허용
  const allowed = /^https:\/\//.test(url ?? "") || (process.env.NODE_ENV !== "production" && /^http:\/\/localhost(:\d+)?/.test(url ?? ""));
  if (url && allowed) redirect(url);

  return (
    <>
      <Header />
      <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <section className="text-center">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.22em] text-[#C8075F]">Group Buying</p>
          <h1 className="text-4xl font-bold leading-[1.25] tracking-tight text-slate-900 sm:text-5xl lg:text-[3.4rem]">다모아마켓 공동구매</h1>
          <p className="mx-auto mt-5 max-w-3xl text-lg leading-8 text-slate-600">
            우리 동네 다모아 무인매장에서 받아 가는 공동구매몰을 준비하고 있습니다.
            <br className="hidden sm:block" />
            오픈하면 이 메뉴에서 바로 이용하실 수 있어요.
          </p>
        </section>

        <section className="mx-auto mt-12 grid max-w-4xl gap-4 sm:grid-cols-3">
          {[
            ["공구 고르기", "마감 전 공동구매 상품을 골라 미리 결제해요."],
            ["마감 후 입고", "모인 수량만큼 주문해 가까운 매장으로 보내요."],
            ["매장에서 받기", "픽업일부터 매장에서 픽업번호로 받아 가요."],
          ].map(([title, body]) => (
            <div key={title} className="rounded-[24px] border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900">{title}</h2>
              <p className="mt-2 text-base leading-7 text-slate-600">{body}</p>
            </div>
          ))}
        </section>

        <div className="mt-12 flex justify-center">
          <CTAButton href="/contact" text="오픈 소식 문의하기" variant="brand" />
        </div>
      </main>
      <Footer />
    </>
  );
}
