import "server-only";

import { openRuntimeStyleDnaGenerationDefaultStore, type StyleDnaGenerationDefaultStore } from "./analysis-credential-store";
import {
  isStyleDnaGenerationProviderModel, resolveStyleDnaGenerationDefault, styleDnaGenerationDefaultProviders, styleDnaGenerationDefaultWrite,
} from "./style-dna-generation-credential-contract";
import { createStyleDnaAdminAccess, styleDnaAdminDefaults, styleDnaJson } from "./style-dna-admin-http";

// 카드별 기본 생성 모델(GET 상태, PUT 저장). 키 등록 경로(generation-credentials)의 응답·버전은 건드리지 않는다.
// 공급자를 부르지 않는다(유료 호출 없음). 응답에 키에 관한 값은 싣지 않는다 — 공급자별 「키 등록 여부」와 「기본 모델 이름」뿐이다.
// 0009 가 아직 적용되지 않은 DB에서는 저장소가 실패해 503 storage_unavailable 이 된다(키 화면은 그대로 동작).
const defaults = { authenticate: styleDnaAdminDefaults.authenticate, env: styleDnaAdminDefaults.env,
  store: openRuntimeStyleDnaGenerationDefaultStore as () => StyleDnaGenerationDefaultStore | null };
type Dependencies = typeof defaults;

export function createStyleDnaGenerationDefaultHttp(overrides: Partial<Dependencies> = {}) {
  const deps = { ...defaults, ...overrides };
  const access = createStyleDnaAdminAccess(deps);

  return {
    get: () => access.withAdmin(async owner => {
      const store = deps.store();
      if (!store) return styleDnaJson({ code: "storage_unavailable" }, 503);
      const saved = await store.read(owner);
      return styleDnaJson({ defaults: Object.fromEntries(styleDnaGenerationDefaultProviders.map(provider =>
        [provider, { configured: provider in saved, model: resolveStyleDnaGenerationDefault(provider, saved[provider]) }])) });
    }),
    put: (request: Request) => access.withJson(request, async (owner, input) => {
      const parsed = styleDnaGenerationDefaultWrite.safeParse(input);
      if (!parsed.success) return styleDnaJson({ code: "invalid_input" }, 400);
      const { provider, model, expectedModel } = parsed.data;
      // 목록에 없는 모델·다른 공급자의 모델은 저장하지 않는다.
      if (!isStyleDnaGenerationProviderModel(provider, model)) return styleDnaJson({ code: "invalid_input" }, 400);
      const store = deps.store();
      if (!store) return styleDnaJson({ code: "storage_unavailable" }, 503);
      const saved = await store.read(owner);
      // 키가 없는 공급자는 그 모델로 만들 수 없으므로 기본 모델도 받지 않는다.
      if (!(provider in saved)) return styleDnaJson({ code: "not_configured" }, 409);
      if (resolveStyleDnaGenerationDefault(provider, saved[provider]) !== expectedModel) return styleDnaJson({ code: "stale" }, 409);
      const result = await store.write(owner, provider, model, saved[provider] ?? null);
      if (result !== "saved") return styleDnaJson({ code: result }, 409);
      return styleDnaJson({ provider, model });
    }),
  };
}
