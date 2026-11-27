import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";

const MEMBER = "10101010-1010-4010-8010-101010101010";
const A = "20202020-2020-4020-8020-111111111111";
const B = "20202020-2020-4020-8020-222222222222";
const C = "20202020-2020-4020-8020-333333333333";
const MODEL = "fal-ai/kling-video/v3/standard/image-to-video";

test("video-ai GET의 삭제·지연 색인 및 배치 오류 분리", async (t) => {
  const root = process.env.AIF_INDEX_QA_DIR;
  const pg = process.env.AIF_INDEX_QA_PG;
  const port = Number(process.env.AIF_INDEX_QA_PORT);
  const header = process.env.AIF_INDEX_QA_TOKEN;
  assert(root && header && Number.isInteger(port) && port > 1024 && port < 65536);
  assert.match(pg ?? "", /^[a-f0-9]{64}$/);
  const container = execFileSync("docker", ["inspect","--format","{{.Name}}",pg], {encoding:"utf8"}).trim();
  assert.match(container, /^\/aif-indexqa-/, "Use only the synthetic PostgreSQL container");
  const dir = join(root,"bucket",MEMBER,"videos");
  const args = ["exec","-i",pg,"psql","-U","postgres","-X","-Atq","-v","ON_ERROR_STOP=1"];
  const sql = (statement) => execFileSync("docker",args,{input:statement,encoding:"utf8"}).trim();
  const req = async (method = "GET", id) => {
    const query = id ? "?id=" + encodeURIComponent(id) : "";
    const response = await fetch("http://127.0.0.1:"+port+"/api/video-ai"+query,{
      method,headers:{"X-Gallery-Qa":header},signal:AbortSignal.timeout(15000),
    });
    return { status:response.status, body:await response.json() };
  };
  const events = () => existsSync(join(root,"events.ndjson"))
    ? readFileSync(join(root,"events.ndjson"),"utf8").trim().split("\n").filter(Boolean).map(JSON.parse) : [];
  const changes = (at) => events().slice(at).filter(x => x.action === "index-attempt");
  const errors = (at) => events().slice(at).filter(x => x.action === "index-error");
  const indexes = () => sql("SELECT source_id FROM member_assets ORDER BY source_id;").split("\n").filter(Boolean);
  const reset = () => { sql("DELETE FROM member_assets;"); };
  const mode = (value) => writeFileSync(join(root,"index-mode"),value);
  const flag = (key) => writeFileSync(join(root,key),"");
  const waitFor = async (condition,message) => {
    for(let n=0;n<150;n++){
      if(condition()) return;
      await delay(35);
    }
    assert.fail(message);
  };
  function seed(id, offset) {
    const item = {id,state:"done",model:MODEL,seconds:5,createdAt:1795750000000 + offset};
    writeFileSync(join(dir,id+".json"),JSON.stringify(item));
    writeFileSync(join(dir,id+".frame.jpg"),"synthetic frame");
    writeFileSync(join(dir,id+".mp4"),"synthetic MP4");
  }
  const verdict = {};
  seed(A,2);
  seed(B,1);
  await t.test("정상 GET은 하나의 실제 배치로 두 색인을 입력한다",async()=>{
    const at=events().length;
    const r=await req();
    assert.equal(r.status,200);
    assert(r.body.items.every(item=>item.url));
    assert.deepEqual(changes(at).map(x=>x.ids),[[A,B]]);
    assert.deepEqual(indexes(),[A,B]);
    verdict.normalBatchCalls=1;
  });
  await t.test("삭제 완료된 A만 거절하고 지연된 같은 GET의 B를 보존한다",async()=>{
    reset();
    const at=events().length;
    flag("arm.index-batch");
    const get=req();
    try {
      await waitFor(()=>existsSync(join(root,"held.index-batch")),"GET did not reach the batch barrier");
      assert.deepEqual(indexes(),[]);
      const deleted=await req("DELETE",A);
      assert.equal(deleted.status,200);
      assert.equal(deleted.body.removed,1);
      assert.equal(sql("SELECT phase FROM aif_private.gallery_artifacts WHERE item_id='"+A+"';"),"deleted");
      assert(!existsSync(join(dir,A+".mp4")));
    } finally {
      flag("release.index-batch");
    }
    const r=await get;
    assert.equal(r.status,200);
    assert(r.body.items.find(item=>item.id===B)?.url);
    assert.equal(r.body.items.find(item=>item.id===A)?.url,undefined);
    assert.deepEqual(indexes(),[B]);
    const writes=changes(at);
    assert.deepEqual(writes[0].ids,[A,B]);
    assert.deepEqual(writes.slice(1).map(x=>x.ids.join(",")).sort(),[A,B]);
    assert(errors(at).some(e=>e.size===2&&e.code==="55000"&&e.message==="gallery video is closing or deleted"));
    assert(errors(at).some(e=>e.size===1&&e.code==="55000"&&e.ids[0]===A));
    const after=events().length;
    assert.equal((await req()).status,200);
    assert.deepEqual(changes(after).map(x=>x.ids),[[B]]);
    assert.deepEqual(indexes(),[B]);
    verdict.deletedIndexRecreated=0;
    verdict.normalIndexRetained=true;
    verdict.followupDuplicateIndex=0;
    verdict.deletedTriggerSqlstate="55000";
  });
  await t.test("기존 트리거의 실제 잠금 충돌 40001도 다른 행을 보존한다",async()=>{
    seed(C,3);
    reset();
    const holder=spawn("docker",args,{stdio:["pipe","pipe","pipe"]});
    let output="";
    let error="";
    holder.stdout.on("data",chunk=>{output+=chunk;});
    holder.stderr.on("data",chunk=>{error+=chunk;});
    try {
      holder.stdin.write("BEGIN; SELECT pg_advisory_xact_lock(aif_private.gallery_key('"+MEMBER+"','video','"+B+"')); SELECT 'LOCK_HELD';\n");
      await waitFor(()=>output.includes("LOCK_HELD"),"Did not acquire the advisory lock");
      const at=events().length;
      const r=await req();
      assert.equal(r.status,200);
      assert.deepEqual(indexes(),[C]);
      assert.deepEqual(changes(at).map(x=>x.ids.length),[2,1,1]);
      assert(errors(at).some(e=>e.size===2&&e.code==="40001"&&e.message==="gallery index changed concurrently"));
      verdict.concurrentTriggerSqlstate="40001";
      verdict.unrelatedIndexAfterLockConflict=true;
    } finally {
      const exited = new Promise(resolve=>holder.once("close",resolve));
      holder.stdin.end("ROLLBACK;\n");
      assert.equal(await exited,0,error);
    }
  });
  await t.test("같은 오류 코드만 있거나 다른 메시지 조합이면 개별 재시도하지 않는다",async()=>{
    for(const failure of ["foreign-55000","foreign-40001","wrong-code"]){
      reset();
      mode(failure);
      const at=events().length;
      assert.equal((await req()).status,200);
      assert.deepEqual(changes(at).map(x=>x.ids.length),[2]);
      assert.deepEqual(indexes(),[]);
    }
    verdict.codeOnlyFallbackCalls=0;
  });
  await t.test("커밋 후 응답을 잃은 배치는 개별 재시도하지 않는다",async()=>{
    reset();
    mode("commit-then-disconnect");
    const at=events().length;
    assert.equal((await req()).status,200);
    assert.deepEqual(changes(at).map(x=>x.ids.length),[2]);
    assert.deepEqual(indexes(),[B,C]);
    assert(events().slice(at).some(x=>x.action==="index-ack-unavailable"));
    verdict.unknownCommitFallbackCalls=0;
  });
  mode("normal");
  writeFileSync(join(root,"result.json"),JSON.stringify(verdict,null,2)+"\n",{flag:"wx"});
});
