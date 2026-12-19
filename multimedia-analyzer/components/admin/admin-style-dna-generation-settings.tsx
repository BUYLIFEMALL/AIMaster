"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Button, Card } from "@/components/ui/primitives";
import { PATHS } from "@/lib/app-paths";
import { aimasterLoginUrl } from "@/lib/auth/login-url";
import { styleDnaGeneratedModels, styleDnaImageModels, styleDnaUsageGeneratedModels } from "@/lib/reference-analysis/style-dna-contract";
import {
  acceptsGenerationKey, readStyleDnaGenerationSettings, styleDnaGenerationCardProviders, saveStyleDnaGenerationSetting, styleDnaGenerationKeyCharacters,
  type StyleDnaGenerationProvider, type StyleDnaGenerationSetting,
} from "./style-dna-generation-credentials-client";
import { styleDnaGenerationProviderModels } from "@/lib/reference-analysis/style-dna-generation-credential-contract";
import { readStyleDnaGenerationDefaults, saveStyleDnaGenerationDefault } from "./style-dna-generation-defaults-client";
import styles from "./admin-gemini-settings.module.css";
import { AdminProviderForm } from "./admin-provider-form";
import { readCredentialSettings } from "./gemini-credentials-client";

// 이미지 생성 공급자 키 카드(분석 엔진 카드와 같은 틀). 모델은 코드 계약에 고정이라 고르는 칸 없이 키 등록·교체만 받는다.
// 키는 입력 칸(ref)에서 바로 읽어 보내고 상태에 두지 않는다. 보내기 직전에 칸을 비우고, 성공·실패 모두 다시 그리지 않는다.
// 저장은 이 화면의 키 상태만 바꾼다. 이미지 분석기 목록(결과 테스트의 모델)은 다음에 분석기를 열 때 서버가 다시 읽어 반영한다.
const seedream = styleDnaGeneratedModels["seedream-5.5"];
const flux = styleDnaGeneratedModels["flux-2-pro"];
const gptImage = styleDnaUsageGeneratedModels["gpt-image-2.6"];
// 2026-12-09 모델 확대: 한 공급자 키로 쓰는 모델 이름을 계약 표에서 모아 적는다(이름이 같은 Z-Image는 한 번만).
const modelNames = (provider: string) => [...new Set([...Object.values(styleDnaGeneratedModels), ...Object.values(styleDnaUsageGeneratedModels)]
  .filter(item => item.provider === provider).map(item => item.label))].join("·");
const usageText = (provider: string) => `이미지 분석기 결과 테스트의 시험 이미지 생성(${modelNames(provider)})`;
const info = {
  // fal.ai(2026-12-09 주인님 지시): Seedream 5.5를 부른다. 키 발급 주소는 fal 공식 대시보드.
  fal: { name: seedream.providerLabel, model: `${seedream.label}(${seedream.vendor}) · ${seedream.modelId}`,
    size: seedream.size.replace("x", "×"), docs: "https://fal.ai/models/bytedance/seedream/v5.5/text-to-image", docsLabel: "fal.ai 모델",
    modelName: seedream.label, usage: usageText("fal"),
    issuer: "fal.ai", keyUrl: "https://fal.ai/dashboard/keys", keyLabel: "fal 대시보드에서 API 키 발급",
    note: "키 모양: 아이디:비밀값" },
  // Replicate(2026-12-09 주인님 지시): FLUX.2 pro를 부른다. 키 발급 주소는 Replicate 공식 계정 설정.
  replicate: { name: flux.providerLabel, model: `${flux.label}(${flux.vendor}) · ${flux.modelId}`,
    size: flux.size.replace("x", "×"), docs: "https://replicate.com/black-forest-labs/flux-2-pro", docsLabel: "Replicate 모델",
    modelName: flux.label, usage: usageText("replicate"),
    issuer: "Replicate", keyUrl: "https://replicate.com/account/api-tokens", keyLabel: "Replicate에서 API 토큰 발급",
    note: "토큰은 r8_로 시작해요." },
  // GPT Image 2.6 sunburst: 키 발급은 분석 엔진 OpenAI 카드와 같은 공식 주소. 분석 엔진 OpenAI 키와 별개로 등록·버전 관리한다(같은 키 값을 넣어도 된다).
  openai: { name: gptImage.providerLabel, model: `${gptImage.label}(${gptImage.vendor}) · ${gptImage.modelId}`, size: gptImage.size.replace("x", "×"),
    docs: "https://platform.openai.com/api-keys", docsLabel: "OpenAI API 키 발급", modelName: `${gptImage.label} · sunburst`, usage: usageText("openai"),
    issuer: "OpenAI", note: "분석 엔진 OpenAI 키와 같은 값을 넣어도 돼요." },
} as const satisfies Record<StyleDnaGenerationProvider, unknown>;
// 서버가 등록 상태를 알려 준 공급자만 카드로 그린다(읽는 동안은 자리가 바뀌지 않게 모두 그린다).
const shown = (value?: { providers: Partial<Record<StyleDnaGenerationProvider, unknown>> }) =>
  styleDnaGenerationCardProviders.filter(provider => !value || value.providers[provider] !== undefined);
const loginLink = aimasterLoginUrl(PATHS.settings);
type ReadState = { kind: "loading" } | Awaited<ReturnType<typeof readStyleDnaGenerationSettings>>;
// 저장 실패 안내(배정 2, msg_938d6ae503bb). 등록 API는 서버에서 키 형식만 확인하고 저장한다(공급자에 보내 확인하지 않음).
// 그래서 422는 형식 재확인으로만 안내하고, 결과가 불명확한 504는 다시 저장하기 전에 등록 상태를 GET으로 확인하게 한다.
// 화면 판정 안내(서버 422와 같은 공통 규칙). 칸 길이를 묶지 않아 붙여 넣은 긴 키가 잘린 채 저장되지 않는다(초과는 이 안내로 거절).
export const generationKeyFormatHint = "API 키의 형식을 확인해 주세요.";
export const generationKeyPasteHint = "붙여 넣은 값에 공백·줄바꿈·쉼표처럼 키에 쓰지 않는 글자가 있어 넣지 않았어요. 키만 다시 복사해 붙여 넣어 주세요.";
export const generationInvalidKeyNotice = (provider: StyleDnaGenerationProvider) =>
  `서버가 API 키 형식을 받아들이지 않았어요. ${info[provider].issuer}에서 발급한 키를 앞뒤 공백 없이 그대로 붙여 넣었는지 확인해 주세요.`;
export const generationSaveNotices = {
  invalid_key: generationInvalidKeyNotice("fal"),
  quota_exceeded: "등록 요청이 많아 서버가 이번 저장을 처리하지 않았어요. 이번에 입력한 키는 저장되지 않았으니 잠시 뒤 다시 입력해 저장해 주세요.",
  timed_out: "저장 요청의 결과를 확인하지 못했어요(시간 초과). 키가 저장됐을 수 있으니 다시 저장하기 전에 최신 등록 상태를 불러와 확인해 주세요.",
  storage: "서버 키 저장소에 연결하지 못했어요. 최신 등록 상태를 다시 불러와 주세요.",
  failed: "저장 결과를 확인하지 못했어요. 최신 등록 상태를 다시 불러와 주세요.",
} as const;
type AccessDenied = "login" | "forbidden";
type Notice = { tone: "success" | "warning" | "danger"; text: string };

function GenerationHeader({ provider }: { provider: StyleDnaGenerationProvider }) {
  const item = info[provider];
  return <div className={styles.head} data-provider-heading>
    <h4>{item.name} 생성 키</h4>
    <p className={styles.help}>{item.usage}</p>
    {"note" in item && <p className={styles.help}>{item.note}</p>}
    <a className={styles.link} href={item.docs} target="_blank" rel="noreferrer">{provider === "openai" ? item.docsLabel : `${item.docsLabel} 공식 문서`} ↗</a>
    {"keyUrl" in item && <a className={styles.link} href={item.keyUrl} target="_blank" rel="noreferrer">{item.keyLabel} ↗</a>}
  </div>;
}

// 기본 생성 모델(2026-12-10 주인님 지시 「기본 생성 모델 선택·변경·저장」). 키가 등록된 카드에서만 고른다.
// 키 저장과 따로 움직인다: 자기 상태를 따로 읽고, 저장해도 키 등록 버전은 바뀌지 않는다. 불러오지 못하면 고정 안내만 보인다.
function GenerationDefaultModel({ provider, fallback }: { provider: StyleDnaGenerationProvider; fallback: string }) {
  const id = useId();
  const models = styleDnaGenerationProviderModels(provider);
  const [saved, setSaved] = useState<string>();
  const [picked, setPicked] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Notice>();
  const [attempt, setAttempt] = useState(0);
  // 처음 읽는 동안은 「읽는 중」을 보인다. 고정 안내(fallback)는 읽기가 끝났는데 고를 수 없을 때만(12-12 검수: 읽기 전 1~2초 고정 안내가 먼저 보임).
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    void readStyleDnaGenerationDefaults(controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setLoading(false);
      if (result.kind !== "ok") return;
      const mine = result.value.defaults[provider];
      if (!mine.configured) return;
      setSaved(mine.model);
      setPicked(mine.model);
    });
    return () => controller.abort();
  }, [provider, attempt]);
  if (saved === undefined || picked === undefined) {
    if (loading) return <p className={styles.help} role="status">기본 생성 모델을 불러오고 있어요.</p>;
    return <p className={styles.help}>{fallback}</p>;
  }
  const label = (model: string) => models.find(item => item.id === model)?.label ?? model;
  function save() {
    if (busy || saved === undefined || picked === undefined || picked === saved) return;
    setBusy(true);
    setNote(undefined);
    const controller = new AbortController();
    void saveStyleDnaGenerationDefault({ provider, model: picked, expectedModel: saved }, controller.signal).then(result => {
      setBusy(false);
      if (result.kind === "ok") {
        setSaved(result.value.model);
        setNote({ tone: "success", text: `기본 생성 모델을 ${label(result.value.model)}(으)로 저장했어요. 이미지 분석기를 다시 열면 결과 테스트 목록에 「기본」으로 표시돼요.` });
        return;
      }
      if (result.kind === "stale") {
        setNote({ tone: "warning", text: "다른 곳에서 기본 모델을 바꿨어요. 최신 값을 다시 불러왔으니 확인한 뒤 다시 저장해 주세요." });
        setAttempt(value => value + 1);
        return;
      }
      setNote({ tone: "danger", text: result.kind === "not_configured" ? "키가 등록된 뒤에 기본 모델을 저장할 수 있어요."
        : result.kind === "login" ? "로그인이 끝났어요. 다시 로그인한 뒤 저장해 주세요."
        : "기본 모델을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요." });
    });
  }
  return <div className={styles.field} data-default-model>
    <label htmlFor={`${id}-default`}>기본 생성 모델</label>
    <select id={`${id}-default`} value={picked} disabled={busy} onChange={event => { setPicked(event.target.value); setNote(undefined); }}>
      {models.map(item => <option key={item.id} value={item.id}>{item.label}({item.vendor})</option>)}
    </select>
    <p className={styles.help}>결과 테스트의 모델 목록에서 이 모델이 「기본」으로 표시되고 먼저 나와요. 다른 모델도 그대로 고를 수 있어요.</p>
    <Button type="button" variant="secondary" size="sm" disabled={picked === saved} loading={busy} loadingLabel="저장 중" onClick={save}>기본 모델 저장</Button>
    <p role="status" className={styles.notice} data-tone={note?.tone}>{note?.text ?? ""}</p>
  </div>;
}

function GenerationCard({ provider, initial, onDenied }: {
  provider: StyleDnaGenerationProvider; initial: StyleDnaGenerationSetting; onDenied: (kind: AccessDenied) => void;
}) {
  const id = useId();
  const item = info[provider];
  const [setting, setSetting] = useState(initial);
  const [replaceKey, setReplaceKey] = useState(false);
  const [notice, setNotice] = useState<Notice>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<"save" | "reload">();
  const [needsReload, setNeedsReload] = useState(false);
  const active = useRef<AbortController | null>(null);
  const keyField = useRef<HTMLInputElement>(null);
  const stored = useRef<HTMLDivElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const focus = useRef<"key" | "replace" | "notice" | null>(null);
  const showKey = !setting.configured || replaceKey;

  useEffect(() => () => active.current?.abort(), []);
  useLayoutEffect(() => {
    const next = focus.current;
    focus.current = null;
    if (next === "replace") stored.current?.querySelector("button")?.focus();
    else if (next) (next === "key" ? keyField : status).current?.focus();
  });

  function notify(tone: Notice["tone"], text: string) {
    focus.current = "notice";
    setNotice({ tone, text });
  }

  function clearKey() {
    if (keyField.current) keyField.current.value = "";
  }

  function apply(saved: StyleDnaGenerationSetting) {
    clearKey();
    setSetting(saved);
    setReplaceKey(false);
    setNeedsReload(false);
  }

  async function reload(signal: AbortSignal, conflict: boolean) {
    setBusy("reload");
    const result = await readStyleDnaGenerationSettings(signal);
    if (signal.aborted) return;
    if (result.kind === "login" || result.kind === "forbidden") return onDenied(result.kind);
    // 다시 읽었는데 이 공급자 칸이 사라졌으면(서버가 연결을 되돌림) 불러오기 실패로 다룬다.
    const next = result.kind === "ok" ? result.value.providers[provider] : undefined;
    if (result.kind === "ok" && next) {
      apply(next);
      notify(conflict ? "warning" : "success", conflict
        ? "다른 곳에서 키를 바꿨어요. 최신 등록 상태를 불러왔으니 확인한 뒤 다시 입력해 주세요."
        : "최신 등록 상태를 불러왔어요.");
      return;
    }
    setNeedsReload(true);
    notify("danger", conflict
      ? "다른 곳에서 키를 바꿨어요. 저장하려면 최신 등록 상태를 다시 불러와 주세요."
      : "최신 등록 상태를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.");
  }

  async function run(work: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    try { await work(controller.signal); }
    finally {
      if (active.current === controller) {
        active.current = null;
        if (!controller.signal.aborted) setBusy(undefined);
      }
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (active.current || needsReload) return;
    if (!showKey) {
      notify("warning", "키를 바꾸려면 'API 키 교체'를 누르고 새 키를 입력해 주세요.");
      return;
    }
    // 서버와 같은 공통 판정: 다듬거나 잘라서 보내지 않는다(앞뒤 공백·줄바꿈이 섞이면 그대로 거절).
    const apiKey = keyField.current?.value ?? "";
    const issue = !apiKey ? "API 키를 입력해 주세요." : !acceptsGenerationKey(apiKey) ? generationKeyFormatHint : undefined;
    setError(issue);
    if (issue) {
      focus.current = "key";
      setNotice(undefined);
      return;
    }
    clearKey();
    setNotice(undefined);
    setBusy("save");
    const expectedVersion = setting.version;
    void run(async signal => {
      const result = await saveStyleDnaGenerationSetting({ provider, expectedVersion, apiKey }, signal);
      if (signal.aborted) return;
      if (result.kind === "login" || result.kind === "forbidden") return onDenied(result.kind);
      if (result.kind === "ok") {
        apply(result.value.setting);
        notify("success", `${item.name} 키를 저장했어요(등록 버전 ${result.value.setting.version}). 이미지 분석기를 다시 열면 결과 테스트에 ${item.modelName}가 나타나요.`);
        return;
      }
      if (result.kind === "stale") return reload(signal, true);
      if (result.kind === "invalid") {
        notify("danger", "API 키를 확인한 뒤 다시 저장해 주세요.");
        return;
      }
      // 422·429: 서버가 이번 저장을 받지 않았다(형식 거절·요청 제한). 칸은 이미 비웠으니 다시 입력해 저장한다.
      if (result.kind === "invalid_key" || result.kind === "quota_exceeded") {
        notify("danger", result.kind === "invalid_key" ? generationInvalidKeyNotice(provider) : generationSaveNotices[result.kind]);
        return;
      }
      // 504·503·그 밖: 저장됐는지 알 수 없다. 칸을 잠그고 '최신 등록 상태 다시 불러오기'(GET)를 거친 뒤에만 다시 저장할 수 있다.
      setNeedsReload(true);
      notify("danger", generationSaveNotices[result.kind === "timed_out" || result.kind === "storage" ? result.kind : "failed"]);
    });
  }

  const keyId = `${id}-key`;
  return <Card className={styles.card} data-provider={provider} data-kind="generation">
    <GenerationHeader provider={provider} />
    {/* 등록된 카드는 아래 '등록됨' 버튼이 상태를 보여 주므로 위쪽 '등록됨 · 버전 N' 배지는 두지 않는다(2026-12-10 주인님 지시). */}
    {!setting.configured && <p className={`${styles.state} ${styles.stateBadge}`} role="status" aria-label={`${item.name} 등록 상태`}
      data-tone="warning">등록 안 됨</p>}
    <AdminProviderForm label={`${item.name} 생성 키 등록`} busy={!!busy} onSubmit={submit}
      target={<><span>키 적용 대상</span><p className={styles.targetValue}>시험 이미지 생성</p></>}
      keys={<><fieldset className={styles.fieldset} disabled={!!busy || needsReload}>
        <legend>API 키</legend>
        <div className={styles.field}>
          {showKey ? <label htmlFor={keyId}>{setting.configured ? "새 이미지 생성 API 키" : "이미지 생성 API 키"}</label>
            : <span className={styles.help}>이미지 생성 API 키</span>}
          {showKey ? <>
            <input id={keyId} ref={keyField} name={`${provider}-generation-key`} type="password" autoComplete="new-password" spellCheck={false}
              autoCapitalize="off" aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${keyId}-error` : undefined}
              onChange={() => { if (error) setError(undefined); }}
              onPaste={event => {
                // 한 줄 칸은 붙여 넣은 줄바꿈을 브라우저가 지워 두 줄이 한 키로 합쳐진다. 원문에 키 밖 글자가 있으면 넣지 않는다.
                if (styleDnaGenerationKeyCharacters(event.clipboardData.getData("text/plain"))) return;
                event.preventDefault();
                setError(generationKeyPasteHint);
              }} />
            {error && <p className={styles.error} id={`${keyId}-error`}>{error}</p>}
            {setting.configured && <Button variant="ghost" size="sm" onClick={() => {
              clearKey(); setReplaceKey(false); setError(undefined); focus.current = "replace";
            }}>교체 취소</Button>}
          </> : <div ref={stored} className={styles.keyStored}>
            <span className={styles.help}>저장된 키가 있어요. 키 값은 다시 보여 주지 않아요.</span>
            <Button variant="secondary" size="sm" onClick={() => { setReplaceKey(true); focus.current = "key"; }}>API 키 교체</Button>
          </div>}
        </div>
      </fieldset>
      {/* 저장·등록됨 버튼은 API 키 칸 바로 아래에 둔다(2026-12-09 주인님 지시). 잠긴 fieldset 밖이라 '다시 불러오기'도 눌린다. */}
      <div className={styles.keyActions}>{needsReload
        ? <Button variant="secondary" size="sm" loading={busy === "reload"} loadingLabel="불러오는 중"
          onClick={() => { void run(signal => reload(signal, false)); }}>최신 등록 상태 다시 불러오기</Button>
        : <Button type="submit" disabled={busy === "reload" || !showKey} loading={busy === "save"} loadingLabel="저장 중">{setting.configured && !showKey ? "등록됨" : "저장"}</Button>}</div></>}
      models={<fieldset className={styles.fieldset} disabled={!!busy || needsReload}>
        <legend>생성 모델</legend>
        {setting.configured
          ? <GenerationDefaultModel provider={provider} fallback={`${item.model} · ${item.size} 고정이에요. 모델은 고를 수 없어요.`} />
          : <p className={styles.help}>{item.model} · {item.size} 고정이에요. 모델은 고를 수 없어요.</p>}
      </fieldset>}
      notice={<p ref={status} tabIndex={-1} role="status" className={styles.notice} data-tone={notice?.tone}>{notice?.text ?? ""}</p>}>
      {null}
    </AdminProviderForm>
  </Card>;
}

// Gemini(나노바나나)는 위 「AI 분석 엔진」의 이미지 키를 그대로 쓴다. 키를 두 곳에서 받지 않도록 여기서는 상태와 모델만 보여 준다.
export function GeminiGenerationCard() {
  const [state, setState] = useState<"loading" | "ready" | "empty" | "failed">("loading");
  useEffect(() => {
    const controller = new AbortController();
    void readCredentialSettings(controller.signal).then(result => {
      if (!controller.signal.aborted) setState(result.kind !== "ok" ? "failed" : result.value.programs.image.configured ? "ready" : "empty");
    }, () => { if (!controller.signal.aborted) setState("failed"); });
    return () => controller.abort();
  }, []);
  return <Card className={styles.card} data-provider="gemini" data-kind="generation">
    <div className={styles.head} data-provider-heading>
      <h4>Gemini 생성 키</h4>
      <p className={styles.help}>이미지 분석기 결과 테스트의 시험 이미지 생성(나노바나나)</p>
      <a className={styles.link} href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">Gemini API 키 발급 ↗</a>
    </div>
    <p className={`${styles.state} ${styles.stateBadge}`} role="status" aria-label="Gemini 등록 상태" data-tone={state === "ready" ? "success" : "warning"}>
      {{ loading: "확인하는 중", ready: "등록됨", empty: "등록 안 됨", failed: "상태를 불러오지 못했어요" }[state]}</p>
    <p className={styles.help}>위 「AI 분석 엔진」의 Gemini 키를 함께 써요. 키를 등록하거나 바꾸려면 그 카드를 이용해 주세요.</p>
    <p className={styles.help}>생성 모델: {Object.values(styleDnaImageModels).map(item => `${item.label}(${item.size})`).join(" · ")}. 결과 테스트에서 골라요.</p>
  </Card>;
}

export function StyleDnaGenerationSettingsCards() {
  const [read, setRead] = useState<ReadState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void readStyleDnaGenerationSettings(controller.signal).then(result => { if (!controller.signal.aborted) setRead(result); });
    return () => controller.abort();
  }, [attempt]);
  return shown(read.kind === "ok" ? read.value : undefined).flatMap(provider => [read.kind === "ok"
    ? <GenerationCard key={provider} provider={provider} initial={read.value.providers[provider]!} onDenied={kind => setRead({ kind })} />
    : <Card className={styles.card} key={provider} data-provider={provider} data-kind="generation">
      <GenerationHeader provider={provider} />
      {read.kind === "loading" ? <p role="status">등록 상태를 불러오고 있어요.</p>
        : read.kind === "login" ? <p role="status">로그인이 끝났어요. <a className={styles.link} href={loginLink}>다시 로그인</a></p>
        : read.kind === "forbidden" ? <p role="status">이 계정에는 생성 키 설정을 볼 권한이 없어요.</p>
        : <div className={styles.failed}>
          <p role="status">{read.kind === "storage" ? "이미지 생성 키 저장소에 연결할 수 없어요." : "생성 키 등록 상태를 불러오지 못했어요."}</p>
          <Button variant="secondary" size="sm" onClick={() => { setRead({ kind: "loading" }); setAttempt(value => value + 1); }}>다시 불러오기</Button>
        </div>}
    </Card>, ...(provider === "openai" ? [<GeminiGenerationCard key="gemini" />] : [])]);
}
