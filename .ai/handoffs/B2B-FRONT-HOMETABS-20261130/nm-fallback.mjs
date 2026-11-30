// 격리 사본 시험용: 맨 이름 패키지를 못 찾으면 MB_NODE_MODULES_BASE(공유 node_modules)에서 다시 찾는다. 설치하지 않는다.
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
const base = process.env.MB_NODE_MODULES_BASE;
const parent = pathToFileURL(base.replace(/[\/]node_modules[\/]?$/, "") + "/__fallback__.mjs").href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    try { return nextResolve(specifier, context); }
    catch (e) {
      if (e?.code !== "ERR_MODULE_NOT_FOUND" || /^[./]|^[a-z]+:/i.test(specifier)) throw e;
      return nextResolve(specifier, { ...context, parentURL: parent });
    }
  },
});
