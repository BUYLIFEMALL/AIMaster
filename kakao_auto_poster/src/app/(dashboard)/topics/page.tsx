import { requireProgramAccess } from "@/lib/access";
import { TopicForm } from "@/components/topics/TopicForm";
import { TopicsScreen } from "@/components/topics/TopicsScreen";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { memberSchedulerState } from "@/lib/schedulerMember/memberScheduler";
import { SchedulePublishingControl } from "@/components/topics/SchedulePublishingControl";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export default async function TopicsPage() {
  const user = await requireProgramAccess();

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-2 text-2xl font-semibold text-neutral-900">관심 주제 등록</h1>
      <p className="mb-4 text-sm text-neutral-600">
        정보를 받아볼 주제와 관련 키워드를 등록해두면, 이 주제로 최신 뉴스/정보/정책/트렌드
        콘텐츠를 AI가 만들어줍니다.
      </p>

      {/* 2026-09-15: "지금 생성" 버튼이 알림 채널 설정과 별개로 동작한다고 오해해서, 카카오톡
          채널이 켜진 주제를 테스트 삼아 "지금 생성"했다가 검토 없이 374명에게 즉시
          발송돼버린 사고가 있었다. 재발 방지를 위해 이 페이지에 들어오자마자 규칙을
          한눈에 파악할 수 있도록 안내 박스를 추가했다(사용자 요청). */}
      <div className="mb-6 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4">
        <p className="mb-2 text-sm font-bold text-amber-900">📖 알림 채널, 이렇게 동작해요</p>
        <ul className="mb-3 space-y-1.5 text-xs leading-relaxed text-amber-900">
          <li>
            <strong>이 설정은 &ldquo;지금 생성&rdquo;(수동)과 &ldquo;예약 자동 생성&rdquo; 둘
            다에 똑같이 적용돼요.</strong> 예약을 꺼둔 상태에서 &ldquo;지금 생성&rdquo;만
            눌러도, 아래 켜둔 채널로 바로 발송됩니다.
          </li>
          <li>
            <strong>💬 카카오톡</strong> — 검토 절차 없이 <strong>즉시 발송</strong>됩니다.
            본인 카카오뿐 아니라, 카카오 채널이 연동돼 있으면{" "}
            <strong>수신자 목록(아래 &ldquo;발송 대상&rdquo;에서 전체 또는 특정 그룹 선택)</strong>
            에도 자동으로 함께 나갑니다.
          </li>
          <li>
            <strong>📨 텔레그램</strong> — 발송 전 &ldquo;✅ 발행 / ❌ 발행 안 함&rdquo; 승인
            요청만 보냅니다. 실제 발행은 사람이 직접 눌러야 이뤄집니다.
          </li>
          <li>
            <strong>📧 이메일</strong> — 예약(자동) 생성일 때만 알림 메일이 갑니다. 수동
            &ldquo;지금 생성&rdquo;에는 오지 않습니다.
          </li>
        </ul>
        <p className="rounded-lg bg-amber-100 p-2 text-xs font-semibold text-amber-800">
          ⚠️ 카카오톡과 텔레그램을 같이 켜두면, 텔레그램 승인 요청보다 카카오 발송이 먼저
          실행돼서 검토 기능이 의미 없어져요.
          <br />
          <strong>결과를 먼저 확인하고 보내고 싶다면 텔레그램만 켜두고</strong>, 리포트
          화면에서 확인 후 직접 발송해주세요.
        </p>
      </div>

      <div className="mb-6 rounded-2xl border-2 border-neutral-300 bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold text-neutral-900">📌 새 주제 등록</h2>
        <TopicForm />
      </div>

      {/* 아래 주제 카드마다 ON/OFF 스위치가 두 개(카드 자체 ON/OFF + 예약 리포트 알림
          ON/OFF)라 헷갈리기 쉽다는 사용자 피드백으로, 주제 목록을 보기 전에 먼저 차이를
          짚어주는 안내 박스를 추가했다(2026-09-15 사용자 요청). */}
      <div className="mb-6 rounded-2xl border-2 border-blue-200 bg-blue-50 p-4">
        <p className="mb-2 text-sm font-bold text-blue-900">🔀 ON/OFF 스위치, 두 종류예요</p>
        <p className="mb-3 text-xs leading-relaxed text-blue-900">
          아래 주제 카드마다 ON/OFF 버튼이 두 곳에 있어요. 서로 다른 걸 켜고 끄는 별개의
          스위치이니 헷갈리지 마세요.
        </p>
        <div className="space-y-2.5">
          <div className="rounded-lg bg-white p-2.5">
            <p className="text-xs font-bold text-neutral-900">① 카드 우측 상단 ON/OFF — 등록된 주제 사용여부</p>
            <p className="mt-1 text-[11px] leading-relaxed text-neutral-600">
              OFF — <strong>&ldquo;지금 생성&rdquo; 버튼은 정상 작동</strong>, 예약
              자동생성 대상에서만 제외.
              <br />
              등록된 주제를 삭제하지 않고 유지하고 싶을 때 꺼두세요.
            </p>
          </div>
          <div className="rounded-lg bg-white p-2.5">
            <p className="text-xs font-bold text-neutral-900">
              ② &ldquo;🔔 예약 리포트 알림&rdquo; 패널 안 ON/OFF — 자동 생성 스위치
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-neutral-600">
              정해둔 주기(매일/매주 등)마다 <strong>자동으로 리포트를 만들지</strong> 정해요.
              <br />
              OFF시 자동 생성 없이 &ldquo;지금 생성&rdquo; 버튼을 직접 눌러야만 만들어집니다.
            </p>
          </div>
        </div>
        <p className="mt-3 text-[11px] font-semibold text-blue-800">
          👉 정기 자동 생성이 실제로 돌아가려면 <strong>①과 ② 둘 다 켜져 있어야</strong> 해요.
        </p>
      </div>

      <SchedulePublishingControl initial={await memberSchedulerState(createAdminClient() as unknown as SupabaseClient, user.id)} />
      <TopicsScreen key={user.id} userId={user.id} revision={crypto.randomUUID()} />
    </div>
  );
}
