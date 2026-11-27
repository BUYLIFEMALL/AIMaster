import type { Metadata } from "next";
import Link from "next/link";
import { getStaffStore } from "@/lib/store";
import { AdminShell, NoPermission } from "../admin-shell";

export const metadata: Metadata = {
  title: "쇼핑몰 사용 가이드",
  robots: { index: false, follow: false },
};

const STEPS = [
  {
    id: "store",
    title: "몰 기본 정보 설정",
    summary: "사업자 정보와 주문 안내를 확인합니다.",
    tasks: [
      "쇼핑몰 정보에서 몰 이름과 사업자 연락처를 확인합니다.",
      "무통장 입금을 받는 몰은 입금 계좌와 안내 문구가 맞는지 확인합니다.",
    ],
    href: "/settings",
    link: "쇼핑몰 정보 열기",
  },
  {
    id: "products",
    title: "상품 등록",
    summary: "상품의 판매가, 재고와 배송 조건을 준비합니다.",
    tasks: [
      "상품 이름, 사진, 판매가와 판매할 재고를 입력합니다.",
      "필요한 옵션과 카테고리를 지정하고 배송비 메뉴에서 적용할 조건을 확인합니다.",
    ],
    href: "/products",
    link: "상품 관리 열기",
  },
  {
    id: "design",
    title: "첫 화면 꾸미기",
    summary: "템플릿과 상품 배치를 미리 봅니다.",
    tasks: [
      "디자인 편집에서 템플릿을 미리 보고 머리글과 첫 화면에 필요한 섹션을 배치합니다.",
      "초안 저장 뒤 미리보기에서 모바일 배치와 상품 링크를 확인합니다.",
    ],
    href: "/design",
    link: "디자인 편집 열기",
  },
  {
    id: "launch",
    title: "게시하고 주문 확인",
    summary: "유저 화면을 확인하고 주문을 관리합니다.",
    tasks: [
      "초안을 확인했다면 디자인 편집에서 ‘유저 화면에 게시’를 누릅니다.",
      "유저 화면에서 상품 표시를 확인한 뒤 주문 메뉴에서 주문과 배송 상태를 확인합니다.",
    ],
    href: "/orders",
    link: "주문 관리 열기",
  },
] as const;

const FAQ = [
  {
    question: "초안 저장과 게시는 어떻게 다른가요?",
    answer: "초안 저장은 편집 중인 내용을 보관합니다. 유저 화면을 바꾸려면 디자인 편집에서 ‘유저 화면에 게시’를 눌러야 합니다.",
  },
  {
    question: "분양몰 상품을 어디에서 관리하나요?",
    answer: "본사 상품을 연결한 분양몰은 본사 몰의 판매가를 사용합니다. 연결된 상품의 정보나 판매가를 바꾸려면 본사 몰에서 확인하세요.",
  },
  {
    question: "직원에게 메뉴가 보이지 않으면 어떻게 하나요?",
    answer: "몰 대표가 직원 메뉴에서 업무에 필요한 권한을 확인합니다. 직원 계정에는 부여된 업무 메뉴만 표시됩니다.",
  },
] as const;

const ACTION_LINK = "inline-flex min-h-11 max-w-full items-center rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2";

export default async function AdminGuidePage({ params }: { params: Promise<{ store: string }> }) {
  const { store: slug } = await params;
  const adminPath = `/s/${slug}/admin`;
  const { store, staff } = await getStaffStore(slug, `${adminPath}/guide`);
  if (!staff) return <NoPermission />;

  return (
    <AdminShell slug={store.slug} storeName={store.name} active="/guide">
      <article className="min-w-0 space-y-8">
        <header className="space-y-3 rounded-2xl border border-blue-100 bg-blue-50 p-5 sm:p-6">
          <p className="text-sm font-semibold text-blue-800">몰 운영</p>
          <h1 className="break-keep text-2xl font-bold text-slate-950">쇼핑몰 사용 가이드</h1>
          <p className="max-w-prose text-sm leading-relaxed text-slate-700">
            몰 설정부터 상품 등록, 첫 화면 편집, 주문 관리까지 필요한 단계로 바로 이동할 수 있습니다.
          </p>
          <Link href={adminPath} className={`${ACTION_LINK} bg-blue-700 text-white hover:bg-blue-800`}>
            몰 관리 대시보드
          </Link>
        </header>

        <nav aria-label="가이드 단계" className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-950">한눈에 보는 운영 순서</h2>
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {STEPS.map((step, index) => (
              <li key={step.id} className="min-w-0">
                <a href={`#${step.id}`} className="block h-full rounded-xl border border-slate-200 bg-white p-4 hover:border-blue-300 focus-visible:outline-2 focus-visible:outline-offset-2">
                  <p className="text-sm font-semibold text-blue-800">{index + 1}. {step.title}</p>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.summary}</p>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <section aria-labelledby="guide-details" className="space-y-4">
          <h2 id="guide-details" className="text-lg font-semibold text-slate-950">단계별로 진행하기</h2>
          {STEPS.map((step, index) => (
            <section key={step.id} id={step.id} aria-labelledby={`${step.id}-title`} className="scroll-mt-6 space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
              <h3 id={`${step.id}-title`} className="font-semibold text-slate-900">{index + 1}. {step.title}</h3>
              <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-slate-700">
                {step.tasks.map((task) => <li key={task}>{task}</li>)}
              </ul>
              <Link href={`${adminPath}${step.href}`} className={`${ACTION_LINK} bg-blue-50 text-blue-800 hover:bg-blue-100`}>
                {step.link}
              </Link>
            </section>
          ))}
        </section>

        <aside className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-relaxed text-emerald-950">
          <h2 className="font-semibold">운영 팁</h2>
          <p>대표 상품 한 개로 사진·가격·배송비 표시를 먼저 확인하면 나머지 상품을 등록할 때 기준을 세우기 쉽습니다.</p>
        </aside>

        <aside className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-950">
          <h2 className="font-semibold">게시 전 확인</h2>
          <p>게시하면 유저 화면에 반영됩니다. 모바일 미리보기에서 메뉴가 열리고 상품 링크가 연결되는지 먼저 확인하세요.</p>
        </aside>

        <section aria-labelledby="guide-faq" className="space-y-3">
          <h2 id="guide-faq" className="text-lg font-semibold text-slate-950">자주 묻는 질문</h2>
          {FAQ.map(({ question, answer }) => (
            <details key={question} className="rounded-lg border border-slate-200 bg-white px-4">
              <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2">
                {question}
              </summary>
              <p className="pb-4 text-sm leading-relaxed text-slate-700">{answer}</p>
            </details>
          ))}
        </section>
      </article>
    </AdminShell>
  );
}
