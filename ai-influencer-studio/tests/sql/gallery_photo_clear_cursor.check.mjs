import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const MEMBER = "10101010-1010-4010-8010-101010101010";
const OTHER = "20202020-2020-4020-8020-202020202020";
const WRITE_TOKEN = "40404040-4040-4040-8040-404040404040";
const ABOVE_ALL = "ffffffff-ffff-ffff-ffff-ffffffffffff";
const photoId = (i) => "30303030-3030-4030-8030-" + String(i).padStart(12, "0");
const photoPath = (id, owner = MEMBER) => `${owner}/history/${id}.jpg`;
const fileBytes = Buffer.from([255, 216, 255, 224, 9, 255, 217]);

// Execute the actual component handler with synthetic fetch and React state boundaries.
const component = readFileSync(new URL("../../src/components/InfluencerStudio.tsx", import.meta.url), "utf8");
const ast = ts.createSourceFile("InfluencerStudio.tsx", component, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
let handler;
function findHandler(node) {
  if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === "handleClearAllHistory") {
    assert(!handler);
    handler = node.initializer;
  }
  ts.forEachChild(node, findHandler);
}
findHandler(ast);
assert(handler && ts.isArrowFunction(handler));
const clientCode = ts.transpileModule("const clear = " + handler.getText(ast) + "; clear;", {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
}).outputText;

function client(fetch, alive = () => true) {
  const cleared = [];
  const run = runInNewContext(clientCode, {
    fetch, alive, URLSearchParams,
    LOCAL_STORAGE_KEY: "synthetic-history",
    setHistoryItems: (items) => cleared.push(["visible", items.length]),
    localStorage: { removeItem: (key) => cleared.push(["local", key]) },
  });
  return { run, cleared };
}

test("수동 전체 삭제 커서의 실제 HTTP·PG 및 화면 핸들러", async (t) => {
  const root = process.env.AIF_CLEAR_CURSOR_QA_DIR;
  const pg = process.env.AIF_CLEAR_CURSOR_QA_PG;
  const port = Number(process.env.AIF_CLEAR_CURSOR_QA_PORT);
  const token = process.env.AIF_CLEAR_CURSOR_QA_TOKEN;
  assert(root && token && Number.isInteger(port) && port > 1024 && port < 65536);
  assert.match(pg ?? "", /^[a-f0-9]{64}$/);
  const container = execFileSync("docker", ["inspect", "--format", "{{.Name}}", pg], { encoding: "utf8" }).trim();
  assert.match(container, /^\/aif-clearcursorqa-/);
  const sql = (statement) => execFileSync("docker", ["exec","-i",pg,"psql","-U","postgres","-X","-Atq","-v","ON_ERROR_STOP=1"], {
    input: statement, encoding: "utf8",
  }).trim();
  const requests = [];
  const fetchLocal = (path, opts, authenticated = true) => {
    assert.match(path, /^\/api\/history(?:\?|$)/);
    return fetch("http://127.0.0.1:" + port + path, {
      ...opts, headers: { "X-Gallery-Qa": authenticated ? token : "bad" }, signal: AbortSignal.timeout(40000),
    });
  };
  const fetchPage = async (path, opts) => {
    const response = await fetchLocal(path,opts);
    requests.push([path,response.status,await response.clone().json()]);
    return response;
  };
  const remove = async (query, authorized = true) => {
    const response = await fetchLocal("/api/history" + query, { method: "DELETE" }, authorized);
    return { status: response.status, body: await response.json() };
  };
  function seed(ids, owner = MEMBER) {
    const dir = join(root,"bucket",owner,"history");
    mkdirSync(dir,{recursive:true});
    for (const id of ids) {
      writeFileSync(join(dir,id+".jpg"),fileBytes);
      writeFileSync(join(dir,id+".thumb.jpg"),fileBytes);
    }
    const values = ids.map(id => "('"+id+"','"+owner+"','"+photoPath(id,owner)+"')").join(",");
    sql("INSERT INTO public.aif_history(id,user_id,image_path) VALUES "+values+";");
  }
  function gateRows() {
    const result = sql("SELECT coalesce(json_agg(state),'[]') FROM (SELECT item_id, phase, io_token, io_uncertain FROM aif_private.gallery_artifacts WHERE kind='photo' ORDER BY item_id) state;");
    return new Map(JSON.parse(result).map(({item_id,...state})=>[item_id,state]));
  }
  function hasRow(id) {
    return sql("SELECT id FROM public.aif_history WHERE id='"+id+"';") === id;
  }
  function hasFiles(id, owner = MEMBER) {
    const dir = join(root,"bucket",owner,"history");
    return [".jpg",".thumb.jpg"].map(ext=>existsSync(join(dir,id+ext)));
  }
  function held(ids, step) {
    const values = "ARRAY["+ids.map(id=>"'"+id+"'").join(",")+"]::uuid[]";
    const args = step === "claim_write" ? ",-1,'"+WRITE_TOKEN+"','"+MEMBER+"/history/'||id::text||'.jpg'"
      : ",NULL,'"+WRITE_TOKEN+"'";
    const result = sql("SET ROLE service_role; SELECT aif_gallery_step('"+MEMBER+"','photo',id,'"+step+"'"+args+") FROM unnest("+values+") id;");
    return result.split("\n").map(JSON.parse);
  }
  const writers = Array.from({length:16},(_,index)=>photoId(index+1));
  const ready = photoId(17);
  const foreign = photoId(400);
  seed([...writers,ready]);
  seed([foreign],OTHER);
  assert(held(writers,"claim_write").every(result=>result.io_token===WRITE_TOKEN));
  assert(held(writers.slice(8),"write_uncertain").every(result=>result.io_uncertain===true));
  const proof = {};

  await t.test("커서 형식과 인증을 먼저 확인하고 커서 밖 회원 행을 완료 처리하지 않는다", async () => {
    const before = gateRows();
    for (const suffix of ["", "bogus", ABOVE_ALL.toUpperCase(), ABOVE_ALL+"%0A", ABOVE_ALL+"&after="+ABOVE_ALL]) {
      assert.equal((await remove("?all=1&after="+suffix)).status,400);
    }
    assert.equal((await remove("?after="+ABOVE_ALL)).status,400);
    assert.equal((await remove("?all=1&id="+ready+"&after="+ABOVE_ALL)).status,400);
    assert.equal((await remove("?all=1&after="+ABOVE_ALL,false)).status,401);
    const beyond = await remove("?all=1&after="+ABOVE_ALL);
    assert.equal(beyond.status,503);
    assert.equal(beyond.body.removed,0);
    assert.equal(beyond.body.nextAfter,undefined);
    assert.deepEqual(gateRows(),before);
    assert(hasRow(ready) && hasRow(foreign));
    proof.cursorValidation = true;
  });

  await t.test("앞 16개 보류 뒤 다음 요청에서 17번째만 삭제하며 화면과 로컬 저장을 유지한다", async () => {
    const view = client(fetchPage);
    assert.equal(await view.run(),false);
    assert.deepEqual(view.cleared,[]);
    assert.equal(requests.length,2);
    const [[first,firstStatus,firstBody],[next,nextStatus,nextBody]] = requests;
    assert.equal(first,"/api/history?all=1");
    assert.equal(firstStatus,503);
    assert.equal(firstBody.removed,0);
    assert.equal(firstBody.nextAfter,writers.at(-1));
    assert.equal(next,"/api/history?all=1&after="+writers.at(-1));
    assert.equal(nextStatus,503);
    assert.equal(nextBody.removed,1);
    assert.equal(nextBody.nextAfter,undefined);
    assert(!hasRow(ready));
    assert.deepEqual(hasFiles(ready),[false,false]);
    const states = gateRows();
    assert.equal(states.get(ready).phase,"deleted");
    for (const [index,id] of writers.entries()) {
      assert.deepEqual(states.get(id),{phase:"draining",io_token:WRITE_TOKEN,io_uncertain:index>=8});
      assert(hasRow(id));
      assert.deepEqual(hasFiles(id),[true,true]);
    }
    assert(!states.has(foreign));
    assert(hasRow(foreign));
    assert.deepEqual(hasFiles(foreign,OTHER),[true,true]);
    proof.pastHeldBatch = { first:firstStatus, next:nextStatus, removed:nextBody.removed, held:writers.length };
  });

  await t.test("같은 저장 토큰의 종료 뒤 전체 0장에만 200을 주고 화면·로컬 기록을 비운다", async () => {
    assert(held(writers,"write_confirmed").every(result=>result.status==="storage_pending" && result.io_token===null));
    const at = requests.length;
    const view = client(fetchPage);
    assert.equal(await view.run(),true);
    assert.deepEqual(view.cleared,[["visible",0],["local","synthetic-history"]]);
    assert.equal(requests.length,at+1);
    assert.deepEqual(requests.at(-1).slice(1),[200,{ok:true,removed:16}]);
    assert.equal(sql("SELECT count(*) FROM public.aif_history WHERE user_id='"+MEMBER+"';"),"0");
    const states = gateRows();
    for (const id of writers) {
      assert.equal(states.get(id).phase,"deleted");
      assert.deepEqual(hasFiles(id),[false,false]);
    }
    assert(hasRow(foreign) && !states.has(foreign));
    proof.resumed = 200;
  });

  await t.test("빈 목록, 단건 우선, 16장 이하의 전체 삭제 동작을 유지한다", async () => {
    assert.deepEqual(await remove("?all=1"),{status:200,body:{ok:true,removed:0}});
    const single = photoId(501);
    const other = photoId(502);
    seed([single,other]);
    assert.deepEqual(await remove("?all=1&id="+single),{status:200,body:{ok:true,removed:1}});
    assert(!hasRow(single) && hasRow(other));
    assert.deepEqual(await remove("?all=1"),{status:200,body:{ok:true,removed:1}});
    assert(!hasRow(other) && hasRow(foreign));
    proof.singletonAndEmpty = true;
  });

  await t.test("화면은 반복·역행·오류 응답과 페이지 상한에서 새 요청을 멈춘다", async () => {
    const response = (status,body) => ({status,json:async()=>body});
    for (const [first,second] of [[photoId(4),photoId(4)],[photoId(4),photoId(3)],[photoId(4),"invalid"]]) {
      const pages = [first,second];
      let calls = 0;
      const view = client(async () => response(503,{nextAfter:pages[calls++]}));
      assert.equal(await view.run(),false);
      assert.equal(calls,2);
      assert.deepEqual(view.cleared,[]);
    }
    const fakeSuccess = client(async () => response(200,{ok:false}));
    assert.equal(await fakeSuccess.run(),false);
    assert.deepEqual(fakeSuccess.cleared,[]);
    const invalidJson = client(async () => ({status:503,json:async()=>{ throw new Error("invalid JSON"); }}));
    assert.equal(await invalidJson.run(),false);
    assert.deepEqual(invalidJson.cleared,[]);
    let calls = 0;
    const many = client(async () => response(503,{nextAfter:photoId(++calls)}));
    assert.equal(await many.run(),false);
    assert.equal(calls,16);
    assert.deepEqual(many.cleared,[]);
    let active = true;
    const inactive = client(async () => { active=false; return response(200,{ok:true}); },()=>active);
    assert.equal(await inactive.run(),false);
    assert.deepEqual(inactive.cleared,[]);
    proof.clientSafety = { maxPages:calls, staleResponsesStopped:true, unmountedViewPreserved:true };
  });

  writeFileSync(join(root,"result.json"),JSON.stringify(proof,null,2)+"\n");
});
