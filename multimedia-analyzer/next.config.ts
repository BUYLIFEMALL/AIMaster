import type { NextConfig } from "next";
// 멀티미디어 분석 자동화: 드림 체험의 이미지·오디오·영상 분석을 떼어 낸 독립 앱(2026-12-18).
// 오디오 분석·큰 파일 완료는 빌드 때 받은 고정 FFmpeg 묶음(scripts/prepare-reference-media.mjs)으로 미디어를 검사한다.
const analysisMedia = ["./node_modules/.dream-reference-media/**/*"];
const audioCompletionRoute = process.env.TURBOPACK
  ? "/api/admin/audio-uploads/\\[id\\]/route"
  : "/api/admin/audio-uploads/\\[id\\]!(/**)";
// 실행 시간이 다른 함수 묶음마다 Next 시작 런타임 경로를 함께 싣는다(드림 BACKEND-ROUTE-RUNTIME-TRACE-ALL-1204).
const nextAppRouteRuntime = [
  "./node_modules/@swc/helpers/_/_interop_require_default/package.json",
  "./node_modules/@swc/helpers/cjs/_interop_require_default.cjs",
  "./node_modules/@swc/helpers/esm/_interop_require_default.js",
  "./node_modules/@swc/helpers/package.json",
  "./node_modules/next/dist/build/adapter/setup-node-env.external.js",
  "./node_modules/next/dist/client/components/{hooks-server-context.js,static-generation-bailout.js}",
  "./node_modules/next/dist/client/lib/console.js",
  "./node_modules/next/dist/compiled/@opentelemetry/api/{index.js,package.json}",
  "./node_modules/next/dist/compiled/fast-jwt/{index.js,package.json}",
  "./node_modules/next/dist/compiled/hash.js/sha256/{256.js,package.json}",
  "./node_modules/next/dist/compiled/next-server/{app-route-turbo.runtime.prod.js,app-route.runtime.prod.js}",
  "./node_modules/next/dist/compiled/source-map/{package.json,source-map.js}",
  "./node_modules/next/dist/compiled/stacktrace-parser/{package.json,stack-trace-parser.cjs.js}",
  "./node_modules/next/dist/compiled/ws/{index.js,package.json}",
  "./node_modules/next/dist/lib/{client-and-server-references.js,constants.js,interop-default.js,is-error.js,picocolors.js,scheduler.js}",
  "./node_modules/next/dist/server/app-render/{action-async-storage-instance.js,action-async-storage.external.js,after-task-async-storage-instance.js,after-task-async-storage.external.js,async-local-storage.js,cache-signal.js,console-async-storage-instance.js,console-async-storage.external.js,dynamic-access-async-storage-instance.js,dynamic-access-async-storage.external.js,dynamic-rendering.js,staged-rendering.js,sync-io-messages.js,work-async-storage-instance.js,work-async-storage.external.js,work-unit-async-storage-instance.js,work-unit-async-storage.external.js}",
  "./node_modules/next/dist/server/app-render/module-loading/{track-module-loading.external.js,track-module-loading.instance.js}",
  "./node_modules/next/dist/server/app-render/segment-config/ensure-static.js",
  "./node_modules/next/dist/server/dev/browser-logs/file-logger.js",
  "./node_modules/next/dist/server/{dynamic-rendering-utils.js,load-manifest.external.js,node-environment-baseline.js,node-environment.js,node-polyfill-crypto.js,patch-error-inspect.js,require-hook.js,route-kind.js,runtime-reacts.external.js}",
  "./node_modules/next/dist/server/lib/{app-dir-module.js,lru-cache.js,parse-stack.js,route-cache-key.js,source-maps.js}",
  "./node_modules/next/dist/server/lib/incremental-cache/{memory-cache.external.js,shared-cache-controls.external.js,tags-manifest.external.js}",
  "./node_modules/next/dist/server/lib/router-utils/{instrumentation-globals.external.js,instrumentation-node-extensions.js}",
  "./node_modules/next/dist/server/lib/trace/{constants.js,tracer.js}",
  "./node_modules/next/dist/server/node-environment-extensions/{console-dim.external.js,console-exit.js,console-file.js,date.js,error-inspect.js,fast-set-immediate.external.js,io-utils.js,node-crypto.js,random.js,unhandled-rejection.external.js,web-crypto.js}",
  "./node_modules/next/dist/server/normalizers/built/app/app-pathname-normalizer.js",
  "./node_modules/next/dist/server/normalizers/{normalizers.js,underscore-normalizer.js,wrap-normalizer-fn.js}",
  "./node_modules/next/dist/server/response-cache/types.js",
  "./node_modules/next/dist/shared/lib/{deep-freeze.js,invariant-error.js,is-plain-object.js,is-thenable.js,promise-with-resolvers.js,segment.js,server-reference-info.js,utils.js}",
  "./node_modules/next/dist/shared/lib/i18n/normalize-locale-path.js",
  "./node_modules/next/dist/shared/lib/page-path/{ensure-leading-slash.js,normalize-page-path.js}",
  "./node_modules/next/dist/shared/lib/router/utils/{app-paths.js,index.js,interception-routes.js,is-dynamic.js,parse-loader-tree.js,sorted-routes.js}",
  "./node_modules/next/package.json",
];
const mediaRuntime = [...analysisMedia, ...nextAppRouteRuntime];
const runtimeRoutes = ["analysis-credentials", "analysis-credentials/test", "youtube-credentials", "audio-analysis", "music-semantic",
  "audio-uploads/\\[id\\]/chunks", "style-dna", "style-dna/\\[id\\]/refine", "style-dna/\\[id\\]/test-image",
  "shorts-analysis", "shorts-bgm-prompt", "shorts-ideas", "shorts-metadata-analysis", "shorts-scene-prompt", "shorts-remake-prompt",
  "shorts-script", "shorts-search"].map(name => `/api/admin/${name}`);
const includes: Record<string, string[]> = Object.fromEntries(runtimeRoutes.flatMap(route => [[route, nextAppRouteRuntime], [`${route}/route`, nextAppRouteRuntime]]));
includes["/api/admin/audio-analysis"] = mediaRuntime;
includes[audioCompletionRoute] = mediaRuntime;
const config: NextConfig = {
  reactStrictMode: true, poweredByHeader: false,
  outputFileTracingIncludes: includes,
  outputFileTracingExcludes: { "/*": ["./tmp/**/*", "./.tools/**/*", "./.env*"] },
};
export default config;
