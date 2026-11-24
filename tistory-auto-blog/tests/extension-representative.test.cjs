const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { runInputTask, TaskError } = require("../extension/tistory-engine.js");
const { createAdapter, pageStep } = require("../extension/tistory-publication.js");
const { createTistoryAdapter } = require("../extension/tistory-adapter.js");

const first = "https://assets.example.test/first.png";
const second = "https://assets.example.test/second.png";

function fixture({ acknowledge = true, foreign = false } = {}) {
  const stats = { urls: [], changes: [], waits: 0 };
  let selected = false;
  const input = {
    isConnected: true,
    files: [],
    dispatchEvent(event) {
      stats.changes.push([event.type, this.files[0].name, this.files[0].type]);
      if (acknowledge) selected = true;
    },
  };
  const box = { querySelector(selector) {
    if (selector.includes("inp_g")) return selected ? null : input;
    if (selector === ".txt_thumb") return selected ? null : { textContent: "대표이미지 추가" };
    if (selector.includes("ico_delete")) return selected ? { getClientRects: () => [{}] } : null;
    return null;
  }, querySelectorAll: () => [] };
  const dialog = { getClientRects: () => [{}], querySelector: () => box };
  const context = vm.createContext({
    location: { hostname: foreign ? "other.tistory.com" : "qa.tistory.com", pathname: "/manage/newpost" },
    document: { querySelectorAll: () => [dialog] },
    getComputedStyle: () => ({ visibility: "visible" }),
    URL, AbortSignal, File, Blob,
    Event: class { constructor(type) { this.type = type; } },
    DataTransfer: class { files = []; items = { add: file => this.files.push(file) }; },
    fetch: async url => { stats.urls.push(url); return new Response(new Blob(["fixture"], { type: "image/png" })); },
  });
  const chrome = { scripting: { async executeScript({ func, args }) {
    const result = await vm.runInContext(`(${func.toString()})`, context)(...args);
    return [{ result }];
  } } };
  const state = { tabId: 7, blogName: "qa", shouldStop: () => false };
  const adapter = createAdapter({ chrome, state, TaskError, sleep: async () => { stats.waits++; } });
  return { adapter, stats };
}

test("the representative file is fetched and dispatched once, then selected in the own dialog", async () => {
  const { adapter, stats } = fixture();
  await adapter.setRepresentativeImage(first);
  assert.deepEqual(stats.urls, [first]);
  assert.deepEqual(stats.changes, [["change", "tistory-representative.png", "image/png"]]);
});

test("a default box without confirmation times out after at most ten seconds and never retries", async () => {
  const { adapter, stats } = fixture({ acknowledge: false });
  await assert.rejects(() => adapter.setRepresentativeImage(first), { code: "REPRESENTATIVE_NOT_SET" });
  assert.equal(stats.waits, 20);
  assert.deepEqual(stats.urls, [first]);
  assert.equal(stats.changes.length, 1);
  await assert.rejects(() => adapter.setRepresentativeImage(first), { code: "REPRESENTATIVE_NOT_SET" });
  assert.equal(stats.changes.length, 1);
});

test("a different blog cannot fetch or send a representative file", async () => {
  const { adapter, stats } = fixture({ foreign: true });
  await assert.rejects(() => adapter.setRepresentativeImage(first), { code: "REPRESENTATIVE_NOT_SET" });
  assert.deepEqual(stats.urls, []);
  assert.deepEqual(stats.changes, []);
});

test("default publication skips the dialog without images, otherwise verifies the first successfully inserted image", async () => {
  const args = [];
  let bodyImages = 0;
  const chrome = { scripting: { async executeScript({ func, args: input = [] }) {
    if (func === pageStep) { args.push(input); return [{ result: { ok: true } }]; }
    const source = func.toString();
    if (source.includes(".some((node)")) return [{ result: true }];
    if (source.includes("function") && input[0]?.visibility === "public") return [{ result: { ok: true, visibility: "공개", timing: "현재" } }];
    if (input.length === 2 && /tistory-image/.test(input[1])) { bodyImages++; return [{ result: { dispatched: true } }]; }
    return [{ result: source.includes("querySelectorAll") ? bodyImages : null }];
  } } };
  const adapter = createTistoryAdapter({ chrome, TaskError, sleep: async () => {} });
  adapter.state.tabId = 7; adapter.state.blogName = "qa"; adapter.state.bodyFrame = 1;
  const settings = { visibility: "public", comment: "allow", timing: "now" };
  assert.equal((await adapter.applyPublish(settings)).skipped, true);
  assert.deepEqual(args, []);
  await adapter.pasteImage(first, 1, 2);
  await adapter.pasteImage(second, 2, 2);
  await adapter.applyPublish(settings);
  assert.equal(bodyImages, 2);
  assert.deepEqual(args.map(([command]) => command), ["representative-upload", "representative-read"]);
  assert.equal(args[0][1].imageUrl, first);
});

test("the input task keeps the draft in completed without reporting publish_ready when selection cannot be confirmed", async () => {
  const { adapter: publication, stats } = fixture({ acknowledge: false });
  const reports = [];
  const draft = { title: "", body: "", imageCount: 0, tagCount: 0 };
  const noOp = async () => {};
  const adapter = {
    prepareEditor: noOp, ensureAlive: noOp, readDraft: async () => ({ ...draft }),
    focusTitle: noOp, focusBody: noOp, syncForPublish: noOp, closePublishSettings: noOp,
    typeText: async value => { draft.title = value; },
    pasteImage: async () => { draft.imageCount++; },
    applyPublish: () => publication.setRepresentativeImage(first),
  };
  const result = await runInputTask({
    task: { title: "확인용", blocks: [{ type: "image", url: first }] },
    adapter, blogName: "qa", report: async status => reports.push(status),
  });
  assert.equal(result.status, "completed");
  assert.equal(result.settingsApplied, false);
  assert.match(result.settingsError, /대표 이미지/);
  assert.deepEqual(reports, ["completed"]);
  assert.equal(draft.imageCount, 1);
  assert.equal(stats.changes.length, 1);
});

test("automatic final action refuses a disappeared representative selection", () => {
  let clicked = 0;
  const title = { value: "제목" };
  const body = { innerText: "본문", querySelectorAll: () => [] };
  const visible = { getClientRects: () => [{}] };
  const final = { ...visible, textContent: "비공개 저장", click: () => { clicked++; } };
  const dialog = {
    ...visible,
    querySelector: selector => selector === ".box_thumb" ? null : { textContent: "비공개" },
    querySelectorAll: selector => selector.includes("basicSet") ? [{ id: "private", checked: true }]
      : selector.includes("select_btn") ? [{ ...visible, textContent: "댓글 허용" }]
        : selector === "#publish-btn" ? [final] : [],
  };
  const context = vm.createContext({
    location: { hostname: "qa.tistory.com", pathname: "/manage/newpost" },
    window: { tinymce: { activeEditor: { getBody: () => body } } },
    getComputedStyle: () => ({ visibility: "visible" }),
    document: {
      querySelectorAll: () => [dialog],
      querySelector: selector => selector === "#post-title-inp" ? title : { value: "본문" },
      createElement: () => ({ textContent: "본문", querySelectorAll: () => [] }),
    },
  });
  const command = vm.runInContext(`(${pageStep.toString()})`, context);
  const args = {
    blogName: "qa", runId: "qa-run", representative: true,
    snapshot: { title: "제목", body: "본문", imageCount: 0, structure: [] },
    publish: { visibility: "private", timing: "now", comment: "allow" },
  };
  assert.equal(command("final", args).ok, false);
  assert.equal(clicked, 0);
  assert.equal(command("check", { ...args, representative: false }).ok, true);
});
