"use client";
// Perplexity 글감 검색 방식·모델 선택 — 기준 wp-blogger-auto/src/components/settings/PerplexityPreference.tsx 그대로(2026-11-28 SEO 스튜디오로 옮김, 클래스만 바꿈).
// 원본 naver-blog-agent/src/components/settings/PerplexityPreference.tsx.
// 고른 값은 이 브라우저에만 회원별로 기억한다(DB 변경 없음). 저장 설정이 없으면 지금 Sonar 그대로.
// 모델 목록 확인은 회원이 버튼을 누를 때만 한 번(회원 본인 키). 거절돼도 원인을 단정하지 않고 검색만으로 계속할 길을 보여 준다.
import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { EXPECTED_MEMBER_HEADER } from "@/lib/collector/expectedMember";
import {
  PERPLEXITY_ACCESS_NOTICE, PERPLEXITY_MODE_INFO, PERPLEXITY_MODELS_CHECKED, PERPLEXITY_MODES, PERPLEXITY_TIERS, PERPLEXITY_TIER_SOURCE,
  findPerplexityModel, perplexityModelLabel, perplexityModelsForTier, perplexityTierLabel, validatePerplexitySetting, type PerplexityMode, type PerplexityTier,
} from "@/lib/collector/perplexityModels";
import { pendingPerplexityTier, readSavedPerplexitySetting, savePerplexitySetting, savePerplexityTierOnly, type PerplexitySettingSaveResult } from "@/lib/collector/perplexitySetting";

type CheckState = { kind: "idle" } | { kind: "loading" } | { kind: "done"; models: Set<string> } | { kind: "error"; message: string };

export function PerplexityPreference({ userId }: { userId: string }) {
  const ownerRef = useRef<string | null>(null);
  const [activeMember, setActiveMember] = useState<string | null>(null);

  useEffect(() => {
    const auth = createClient().auth;
    let live = true;
    let sawEvent = false;
    const update = (id: string | null) => {
      if (!live) return;
      ownerRef.current = id;
      setActiveMember(id);
    };
    const { data: { subscription } } = auth.onAuthStateChange((_event, session) => {
      sawEvent = true;
      update(session?.user.id ?? null);
    });
    void auth.getUser().then(({ data }) => { if (!sawEvent) update(data.user?.id ?? null); }, () => { if (!sawEvent) update(null); });
    return () => {
      live = false;
      ownerRef.current = null;
      subscription.unsubscribe();
    };
  }, [userId]);

  if (activeMember !== userId) return null;
  return <PerplexityOptions key={userId} userId={userId} isCurrent={() => ownerRef.current === userId} />;
}

function PerplexityOptions({ userId, isCurrent }: { userId: string; isCurrent: () => boolean }) {
  const [mode, setMode] = useState<PerplexityMode>("sonar");
  const [model, setModel] = useState("");
  // 2026-11-28 주인님 지시: 검색 방식과 별개로 회원의 Perplexity 사용 등급 → 그 등급에서 부를 수 있는 모델만 고른다.
  const [tier, setTier] = useState<PerplexityTier>(0);
  const [tierChanged, setTierChanged] = useState(false);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [notice, setNotice] = useState<PerplexitySettingSaveResult | null>(null);
  const [check, setCheck] = useState<CheckState>({ kind: "idle" });

  useEffect(() => {
    const saved = readSavedPerplexitySetting(userId);
    const result = validatePerplexitySetting(saved);
    /* eslint-disable react-hooks/set-state-in-effect -- 브라우저 저장값 초기 반영 */
    setMode("sonar");
    setModel("");
    setTier(0);
    setTierChanged(false);
    setSavedError(null);
    setNotice(null);
    setCheck({ kind: "idle" });
    if (result.ok) {
      setMode(result.mode);
      if (result.mode === "search_model") {
        setModel(result.model);
        // 등급 없이 저장된 예전 값은 그 모델이 요구하는 등급을 처음 표시값으로 쓴다(저장은 회원이 바꿀 때).
        setTier(result.tier ?? findPerplexityModel(result.model)?.minTier ?? 0);
      }
    } else if (pendingPerplexityTier(saved) !== null) {
      // 등급만 저장된 상태(등급을 낮춰 모델을 비움): 오류가 아니라 「모델 다시 선택」으로 보여 준다. 수집은 모델을 고를 때까지 막힘.
      setMode("search_model");
      setTier(pendingPerplexityTier(saved) as PerplexityTier);
      setTierChanged(true);
    } else {
      setSavedError(`${result.error} (저장된 값을 사용하지 않고 있습니다)`);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [userId]);

  function save(nextMode: PerplexityMode, nextModel: string, nextTier: PerplexityTier = tier) {
    if (!isCurrent()) return;
    setMode(nextMode);
    setModel(nextModel);
    setTier(nextTier);
    if (nextMode === "search_model" && !nextModel) { setNotice(null); return; } // 모델을 고르기 전에는 저장하지 않는다(이전 저장값 유지).
    const result = savePerplexitySetting(userId, nextMode === "search_model" ? { mode: nextMode, model: nextModel, tier: nextTier } : { mode: nextMode });
    setNotice(result);
    if (result === "saved") { setSavedError(null); setTierChanged(false); }
  }

  /** 등급을 바꾸면 낮춘 등급을 즉시 저장한다. 그 등급으로 부를 수 없는 이전 모델은 지우고(전송 안 함),
   *  회원이 모델을 다시 고를 때까지 「검색 + 선택 모델」 수집이 막힌다(Master msg_9c68c45ad044). 모델이 등급 안이면 그대로 저장. */
  function changeTier(nextTier: PerplexityTier) {
    if (!isCurrent()) return;
    const current = findPerplexityModel(model);
    if (current && current.minTier <= nextTier) { save("search_model", model, nextTier); return; }
    setMode("search_model");
    setTier(nextTier);
    setModel("");
    setTierChanged(Boolean(current));
    const result = savePerplexityTierOnly(userId, nextTier);
    setNotice(result);
    if (result === "saved") setSavedError(null);
  }

  async function checkModels() {
    if (!isCurrent()) return;
    setCheck({ kind: "loading" });
    try {
      const res = await fetch("/api/perplexity/models", { cache: "no-store", headers: { [EXPECTED_MEMBER_HEADER]: userId } });
      const data = (await res.json().catch(() => ({}))) as { models?: unknown; error?: unknown };
      if (!isCurrent()) return;
      if (!res.ok) { setCheck({ kind: "error", message: typeof data.error === "string" ? data.error : `모델 목록을 확인하지 못했습니다(${res.status}).` }); return; }
      const models = Array.isArray(data.models) ? data.models.filter((x): x is string => typeof x === "string") : [];
      setCheck({ kind: "done", models: new Set(models) });
    } catch {
      if (!isCurrent()) return;
      setCheck({ kind: "error", message: "모델 목록을 확인하지 못했습니다. 잠시 뒤 다시 시도해 주세요." });
    }
  }

  const listed = check.kind === "done" ? check.models : null;
  const emptyList = listed !== null && listed.size === 0;
  const chosen = findPerplexityModel(model);

  return (
    <div className="key-row">
      <div className="field" style={{ marginTop: 0 }}>
        <label htmlFor="perplexity-mode">글감 검색 방식</label>
        <select id="perplexity-mode" value={mode} onChange={(e) => save(e.target.value as PerplexityMode, model)}>
          {PERPLEXITY_MODES.map((m) => <option key={m} value={m}>{PERPLEXITY_MODE_INFO[m].label}</option>)}
        </select>
        <small>💰 {PERPLEXITY_MODE_INFO[mode].cost}</small>
      </div>

      {mode === "search_model" && (
        <>
          <div className="field">
            <label htmlFor="perplexity-tier">내 Perplexity 사용 등급</label>
            <select id="perplexity-tier" value={tier} onChange={(e) => changeTier(Number(e.target.value) as PerplexityTier)}>
              {PERPLEXITY_TIERS.map((t) => <option key={t.tier} value={t.tier}>{t.label}</option>)}
            </select>
            <small>
              🏷 {PERPLEXITY_TIERS.find((t) => t.tier === tier)?.note} — 등급은 Perplexity 콘솔 Pricing › Usage tiers에서 확인할 수 있습니다(누적 크레딧 구매액 기준, <a href={PERPLEXITY_TIER_SOURCE} target="_blank" rel="noreferrer">공식 기준</a>). 고른 등급에서 쓸 수 있는 모델만 아래 목록에 나옵니다.
            </small>
            {mode === "search_model" && !model && (tierChanged
              ? <small style={{ color: "#b45309", fontWeight: 700 }}>⚠️ 이전 모델은 {perplexityTierLabel(tier)}에서 쓸 수 없어 지웠습니다. 아래에서 모델을 다시 고를 때까지 「검색 + 선택 모델」 화제 검색은 멈춥니다(다른 모델로 자동으로 바꾸지 않습니다).</small>
              : <small style={{ color: "#b45309", fontWeight: 700 }}>⚠️ 아래에서 모델을 고르면 저장됩니다. 고르기 전에는 「검색 + 선택 모델」 화제 검색을 할 수 없습니다.</small>)}
          </div>
          <div className="field">
            <label htmlFor="perplexity-model">정리 모델</label>
            <select id="perplexity-model" value={model} onChange={(e) => save("search_model", e.target.value)}>
              <option value="">모델을 선택해 주세요</option>
              {perplexityModelsForTier(tier).map((g) => (
                <optgroup key={g.tier} label={g.label}>
                  {g.models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {perplexityModelLabel(m)} · {m.price}{listed && listed.size > 0 ? (listed.has(m.id) ? " · 이 키 목록에 있음" : " · 이 키 목록에 없음") : ""}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {chosen && <small>선택 모델 요금(100만 토큰당): {chosen.price}</small>}
            {chosen && listed && listed.size > 0 && !listed.has(chosen.id) && <small style={{ color: "#b45309", fontWeight: 700 }}>⚠️ 이 모델은 이 키의 모델 목록에 없습니다. 지금 등급으로는 부를 수 없을 가능성이 큽니다 — 다른 모델이나 검색만으로 바꾸는 것을 권합니다.</small>}
          </div>
          <div className="col-row">
            <button type="button" className="secondary compact" onClick={checkModels} disabled={check.kind === "loading"}>{check.kind === "loading" ? "확인 중…" : "내 키로 사용 가능 모델 확인"}</button>
            {listed && listed.size > 0 && <span className="col-small">✓ 이 키의 등급으로 부를 수 있는 모델 {listed.size}개를 확인했습니다.</span>}
          </div>
          {(check.kind === "error" || emptyList) && (
            <div className="notice" style={{ marginTop: 0 }}>
              <b>{check.kind === "error" ? check.message : "이 키로 확인된 모델이 없습니다."}</b><br />
              원인은 단정할 수 없습니다(사용 등급·크레딧·조직 또는 프로젝트의 API 접근 설정 중 하나일 수 있습니다). Perplexity 설정을 확인하거나, 모델 없이 검색만으로 계속할 수 있습니다.{" "}
              <button type="button" className="text-button" onClick={() => save("search", model)}>검색만으로 바꾸기</button>
            </div>
          )}
          <p className="col-small">ℹ️ {PERPLEXITY_ACCESS_NOTICE} 모델 목록 확인 자체의 요금은 공식 문서에 표시가 없습니다. (모델 표 기준일 {PERPLEXITY_MODELS_CHECKED})</p>
        </>
      )}

      {savedError && <p className="col-small" style={{ color: "#be123c", fontWeight: 700 }}>⚠️ {savedError}</p>}
      <p className="col-small">
        {notice === "saved" && <b style={{ color: "#047857" }}>✓ 저장했습니다. </b>}
        {notice === "failed" && <b style={{ color: "#be123c" }}>⚠️ 이 브라우저에 저장하지 못했습니다(저장 차단·시크릿 창). 글감 수집은 지금 방식으로 동작합니다. </b>}
        {notice === "invalid" && <b style={{ color: "#be123c" }}>⚠️ 설정을 저장하지 못했습니다. 다시 선택해 주세요. </b>}
        글 수집 화면의 Perplexity 검색이 이 방식으로 동작합니다. 자동으로 다른 모델로 바꾸거나 다시 시도하지 않습니다.
      </p>
    </div>
  );
}
