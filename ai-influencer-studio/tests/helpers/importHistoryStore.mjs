import { registerHooks } from "node:module";

const storeURL = new URL("../../src/lib/historyStore.ts", import.meta.url).href;

// Bare Node needs the extension on this one import that Next resolves itself.
export async function importHistoryStore() {
  const hook = registerHooks({
    resolve(specifier, context, nextResolve) {
      const isGalleryDelete = context.parentURL === storeURL && specifier === "./gallery/deleteItem";
      return nextResolve(isGalleryDelete ? "./gallery/deleteItem.ts" : specifier, context);
    },
  });
  try {
    return await import(storeURL);
  } finally {
    hook.deregister();
  }
}
