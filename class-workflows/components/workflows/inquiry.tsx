import { memo } from "react";

/**
 * 강의·컨설팅 문의 — 여는 단추와 문의 창.
 * 동작(단계 넘기기·확인·중복 방지·접수)은 public/wf/wf.js 의 initInquiry 가 id(iq-*, wf-inq-*)와 data-* 로 맡는다.
 * wf.js 가 hidden·값을 직접 바꾸므로 React 가 다시 그리지 않게 memo 로 고정한다.
 */
export const InquiryCta = memo(function InquiryCta() {
  return (
    <section className="aim-inq" aria-labelledby="aim-inq-h">
      <div>
        <h2 id="aim-inq-h">우리 업무에 맞게 만들고 싶으신가요?</h2>
        <p>사례를 실제 업무에 맞추는 컨설팅이나 팀 강의를 문의하실 수 있어요.</p>
      </div>
      <div className="aim-inq-btns">
        <button type="button" className="wf-btn pri" data-inq="consulting">🛠️ 컨설팅 문의</button>
        <button type="button" className="wf-btn" data-inq="lecture">🎓 강의 문의</button>
      </div>
    </section>
  );
});

export const InquiryDialog = memo(function InquiryDialog() {
  return (
    <dialog className="wf-dialog" id="wf-inq" aria-labelledby="wf-inq-h">
      <form id="wf-inq-form" noValidate>
        <h2 id="wf-inq-h">컨설팅 문의</h2>

        <div id="wf-inq-edit" className="aim-inq-step">
          <div className="wf-row" role="group" aria-label="문의 유형">
            <button type="button" className="wf-btn aim-inq-type" data-itype="consulting" aria-pressed="true">컨설팅</button>
            <button type="button" className="wf-btn aim-inq-type" data-itype="lecture" aria-pressed="false">강의</button>
          </div>
          <div className="wf-f">
            <label htmlFor="iq-name">담당자 호칭 (필수)</label>
            <input className="wf-in" id="iq-name" maxLength={60} autoComplete="name" placeholder="예) 김 팀장" />
          </div>
          <div className="wf-f">
            <label htmlFor="iq-method">회신 방법</label>
            <select className="wf-in" id="iq-method" defaultValue="email">
              <option value="email">이메일</option>
              <option value="phone">전화</option>
            </select>
          </div>
          <div className="wf-f">
            <label htmlFor="iq-value" id="iq-value-l">회신받을 이메일</label>
            <input className="wf-in" id="iq-value" maxLength={120} />
          </div>
          <div className="wf-f">
            <label htmlFor="iq-org">회사·기관 이름 (선택)</label>
            <input className="wf-in" id="iq-org" maxLength={120} autoComplete="organization" />
          </div>
          <div className="aim-inq-step" data-only="consulting">
            <div className="wf-f">
              <label htmlFor="iq-scope">자동화하고 싶은 업무 (선택)</label>
              <input className="wf-in" id="iq-scope" maxLength={200} placeholder="예) 교육 신청 접수와 안내 메일" />
            </div>
            <div className="wf-f">
              <label htmlFor="iq-tools">지금 쓰는 도구 (선택)</label>
              <input className="wf-in" id="iq-tools" maxLength={200} placeholder="예) 구글폼, 엑셀" />
            </div>
          </div>
          <div className="aim-inq-step" data-only="lecture" hidden>
            <div className="wf-f">
              <label htmlFor="iq-date">희망 일정 (선택)</label>
              <input className="wf-in" id="iq-date" maxLength={100} placeholder="예) 3월 둘째 주 오후" />
            </div>
            <div className="wf-f">
              <label htmlFor="iq-aud">듣는 분과 인원 (선택)</label>
              <input className="wf-in" id="iq-aud" maxLength={200} placeholder="예) 사무직 20명" />
            </div>
            <div className="wf-f">
              <label htmlFor="iq-format">방식</label>
              <select className="wf-in" id="iq-format" defaultValue="">
                <option value="">선택 안 함</option>
                <option value="onsite">출강</option>
                <option value="online">온라인</option>
                <option value="undecided">미정</option>
              </select>
            </div>
          </div>
          <div className="wf-f">
            <label htmlFor="iq-msg">문의 내용 (필수)</label>
            <textarea className="wf-in" id="iq-msg" rows={4} maxLength={4000} />
          </div>
          <label className="aim-inq-chk" id="iq-case-row" hidden>
            <input type="checkbox" id="iq-case" /> <span id="iq-case-l" />
          </label>
          {/* 사람에게 보이지 않는 자동 입력 방지 칸 */}
          <div className="aim-inq-trap" aria-hidden="true">
            <input id="iq-web" name="website" tabIndex={-1} autoComplete="off" aria-label="비워 두세요" />
          </div>
          <p className="aim-inq-err" id="iq-err" role="alert" />
          <div className="wf-row">
            <button type="button" className="wf-btn pri" id="iq-next">보낼 내용 확인</button>
            <button type="button" className="wf-btn" data-close="1">닫기</button>
          </div>
        </div>

        <div id="wf-inq-confirm" className="aim-inq-step" hidden>
          <p className="wf-note">아래 내용이 AIMaster(BUYLIFE)로 전달됩니다. 아직 보내지 않았습니다.</p>
          <dl className="aim-inq-sum" id="iq-sum" />
          <label className="aim-inq-chk">
            <input type="checkbox" id="iq-agree" /> <span>문의에 답하기 위해 위 내용(호칭, 연락처, 문의 내용)을 저장하고 사용하는 데 동의합니다.</span>
          </label>
          <p className="aim-inq-err" id="iq-err2" role="alert" />
          <div className="wf-row">
            <button type="submit" className="wf-btn pri" id="iq-send">문의 보내기</button>
            <button type="button" className="wf-btn" id="iq-back">고치기</button>
            <button type="button" className="wf-btn" data-close="1">닫기</button>
          </div>
        </div>

        <div id="wf-inq-done" className="aim-inq-step" hidden>
          <h3 id="iq-done-h" tabIndex={-1}>문의를 접수했습니다</h3>
          <p>접수 번호 <b id="iq-receipt" /></p>
          <p className="wf-note">남겨 주신 연락처로 답을 드리겠습니다. 접수 번호를 적어 두시면 다시 문의하실 때 편합니다.</p>
          <div className="wf-row">
            <button type="button" className="wf-btn pri" data-close="1">닫기</button>
          </div>
        </div>
        <p className="wf-note" id="iq-status" role="status" />
      </form>
    </dialog>
  );
});
