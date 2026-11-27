import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";

const MEMBER = "10101010-1010-4010-8010-101010101010";
const OTHER_MEMBER = "20202020-2020-4020-8020-202020202020";
const WRITE_TOKEN = "40404040-4040-4040-8040-404040404040";
const KLING_MODEL = "fal-ai/kling-video/v3/standard/image-to-video";
const DAY = 86_400_000;
const jpeg = Buffer.from([255,216,255,224,0,255,217]);
const photoId = (index) => "30303030-3030-4030-8030-"+String(index).padStart(12,"0");
const sourcePath = (id, owner = MEMBER) => owner+"/history/"+id+".jpg";

test("갤러리 사진 일괄·자동 정리의 소유자 및 단건 삭제 게이트", async (t) => {
  const root = process.env.AIF_CLEANUP_QA_DIR;
  const pg = process.env.AIF_CLEANUP_QA_PG;
  const port = Number(process.env.AIF_CLEANUP_QA_PORT);
  const token = process.env.AIF_CLEANUP_QA_TOKEN;
  assert(root && token && Number.isInteger(port) && port > 1024 && port < 65536);
  assert.match(pg ?? "", /^[a-f0-9]{64}$/);
  const container = execFileSync("docker", ["inspect", "--format", "{{.Name}}", pg], { encoding: "utf8" }).trim();
  assert.match(container, /^\/aif-cleanupqa-/);

  const sql = (statement) => execFileSync("docker", ["exec","-i",pg,"psql","-U","postgres","-X","-Atq","-v","ON_ERROR_STOP=1"], {
    input: statement, encoding: "utf8",
  }).trim();
  const request = async (route, method, body, authorized = true) => {
    const response = await fetch("http://127.0.0.1:"+port+"/api/"+route, {
      method, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(40000),
      headers: { "X-Gallery-Qa": authorized ? token : "unauthorized", "Content-Type": "application/json" },
    });
    return { status: response.status, body: await response.json() };
  };
  const clear = () => request("history?all=1", "DELETE");
  const gallery = () => request("history", "GET");
  const save = () => request("history", "POST", { image: "data:image/jpeg;base64,"+jpeg.toString("base64") });
  const localPhotoDir = join(root,"bucket",MEMBER,"history");
  const source = (id, owner = MEMBER) => join(root, "bucket", owner, "history", id+".jpg");
  const thumb = id => join(localPhotoDir,id+".thumb.jpg");
  const fixtureFile = (name, value = "") => writeFileSync(join(root,name),value);
  const events = () => existsSync(join(root,"events.ndjson"))
    ? readFileSync(join(root,"events.ndjson"),"utf8").trim().split("\n").filter(Boolean).map(JSON.parse) : [];
  const removed = (at, id) => events().slice(at).filter((e) => e.action === "remove" && e.paths.includes(sourcePath(id)));
  const row = (id) => sql("SELECT id FROM public.aif_history WHERE id='"+id+"';") === id;
  const gate = (id) => {
    const result = sql("SELECT row_to_json(g) FROM aif_private.gallery_artifacts g WHERE kind='photo' AND item_id='"+id+"';");
    return result ? JSON.parse(result) : null;
  };
  function seed(entries) {
    const rows = entries.map(({ id, time, owner = MEMBER }) => {
      mkdirSync(join(root,"bucket",owner,"history"),{ recursive:true });
      writeFileSync(source(id,owner),jpeg);
      if (owner === MEMBER) writeFileSync(thumb(id),jpeg);
      return "('"+id+"','"+owner+"','"+sourcePath(id,owner)+"','"+new Date(time).toISOString()+"')";
    });
    sql("INSERT INTO public.aif_history(id,user_id,image_path,created_at) VALUES "+rows.join(",")+";");
  }
  function claim(id, uncertain = false) {
    const steps = "SET ROLE service_role; SELECT aif_gallery_step('"+MEMBER+"','photo','"+id+"',";
    const reply = JSON.parse(sql(steps+"'claim_write',-1,'"+WRITE_TOKEN+"','"+sourcePath(id)+"');"));
    assert.equal(reply.io_token, WRITE_TOKEN);
    if (uncertain) sql(steps+"'write_uncertain',NULL,'"+WRITE_TOKEN+"');");
  }
  function settle(id) {
    sql("SET ROLE service_role; SELECT aif_gallery_step('"+MEMBER+"','photo','"+id+"','write_confirmed',NULL,'"+WRITE_TOKEN+"');");
  }
  function assertDeleted(id) {
    assert.equal(gate(id)?.phase, "deleted");
    assert(!row(id));
    assert(!existsSync(source(id)));
    assert(!existsSync(thumb(id)));
  }
  function resetMember() {
    sql("DELETE FROM public.aif_history WHERE user_id='"+MEMBER+"';");
    for (const file of readdirSync(localPhotoDir)) {
      assert.match(file,/^[0-9a-f-]{36}\.(jpg|png|webp|thumb\.jpg)$/);
      unlinkSync(join(localPhotoDir,file));
    }
    fixtureFile("retention-mode","general");
    fixtureFile("exist-mode","normal");
  }
  async function waitFor(filename) {
    for (let i = 0; i < 200; i++) {
      if (existsSync(join(root,filename))) return;
      await delay(30);
    }
    assert.fail("Timed out waiting for "+filename);
  }

  const proof = {};
  const foreign = photoId(900);
  seed([{ id: foreign, owner: OTHER_MEMBER, time: Date.now()-40*DAY }]);

  await t.test("수동 전체 삭제는 원본 읽기를 보류하고 다른 정상 사진만 정리한다", async () => {
    fixtureFile("retention-mode","exempt");
    const held = photoId(1);
    const ready = photoId(2);
    seed([{id:held,time:Date.now()},{id:ready,time:Date.now()}]);
    assert.equal((await request("history?all=1","DELETE",undefined,false)).status,401);
    assert.equal((await request("history","DELETE")).status,400);
    assert.deepEqual(await request("history?id="+foreign+"&all=1","DELETE"),{status:200,body:{ok:true,removed:0}});
    assert(row(held) && row(ready));
    fixtureFile("arm.original-read");
    const video = request("video-ai","POST",{action:"start",photoId:held,model:KLING_MODEL,seconds:5,confirmed:true});
    let partial;
    try {
      await waitFor("held.original-read");
      const tokenBefore = gate(held).io_token;
      const at = events().length;
      partial = await clear();
      assert.equal(partial.status,503);
      assert.equal(partial.body.removed,1);
      assertDeleted(ready);
      assert.equal(gate(held)?.phase,"draining");
      assert.equal(gate(held)?.io_token,tokenBefore);
      assert(row(held) && existsSync(source(held)) && existsSync(thumb(held)));
      assert.equal(removed(at,held).length,0);
    } finally {
      fixtureFile("release.original-read");
    }
    assert.equal((await video).status,200);
    assert.deepEqual(await clear(),{status:200,body:{ok:true,removed:1}});
    assertDeleted(held);
    assert.deepEqual(await clear(),{status:200,body:{ok:true,removed:0}});
    assert(row(foreign) && existsSync(source(foreign,OTHER_MEMBER)) && !gate(foreign));
    proof.manual = { partial:partial.status, next:200, protectedOwner:true, videoPreserved:true };
  });

  await t.test("여러 수동 배치와 파일 존재 결과 불명에서 전체 완료를 보류한다", async () => {
    resetMember();
    const ids = Array.from({length:17},(_,index)=>photoId(index+20));
    seed(ids.map(id=>({id,time:Date.now()})));
    const first = await clear();
    assert.equal(first.status,503);
    assert.equal(first.body.removed,16);
    ids.slice(0,-1).forEach(assertDeleted);
    const last = ids.at(-1);
    assert(row(last));
    fixtureFile("exist-mode","403");
    const uncertain = await clear();
    assert.equal(uncertain.status,503);
    assert.equal(uncertain.body.removed,0);
    assert(row(last));
    assert.equal(gate(last)?.phase,"storage_pending");
    assert.equal(gate(last)?.io_uncertain,true);
    fixtureFile("exist-mode","normal");
    assert.deepEqual(await clear(),{status:200,body:{ok:true,removed:1}});
    assertDeleted(last);
    proof.manualWindows = { firstRemoved:16, failedProof:503, resumed:200 };
  });

  await t.test("GET는 30일·30개 기준과 예외를 유지하며 불명 쓰기를 보류한다", async () => {
    resetMember();
    const now = Date.now();
    const current = Array.from({length:30}, (_, index) => ({id:photoId(100+index),time:now-index*1000}));
    const overCount = photoId(150);
    const expired = photoId(151);
    const held = photoId(152);
    seed([...current,{id:overCount,time:now-(30*DAY-60_000)},{id:expired,time:now-30*DAY},{id:held,time:now-31*DAY}]);
    claim(held,true);
    for (const retention of ["exempt","unknown"]) {
      fixtureFile("retention-mode",retention);
      const at = events().length;
      const result = await gallery();
      assert.equal(result.status,200);
      assert.equal(result.body.items.length,30);
      assert(!events().slice(at).some(e=>e.action==="remove" || e.step==="begin_delete"));
      assert(row(overCount) && row(expired) && row(held));
    }
    fixtureFile("retention-mode","general");
    const at = events().length;
    const result = await gallery();
    assert.equal(result.status,200);
    assert.deepEqual(result.body.items.map(item=>item.id),current.map(item=>item.id));
    assertDeleted(overCount);
    assertDeleted(expired);
    assert.equal(removed(at,held).length,0);
    assert(row(held) && existsSync(source(held)));
    assert.equal(gate(held).io_token,WRITE_TOKEN);
    assert.equal(gate(held).io_uncertain,true);
    settle(held);
    assert.equal((await gallery()).status,200);
    assertDeleted(held);

    resetMember();
    const justUnder = photoId(155);
    const cutoff = photoId(156);
    seed([{id:justUnder,time:now-(30*DAY-60_000)},{id:cutoff,time:now-30*DAY}]);
    const age = await gallery();
    assert.deepEqual(age.body.items.map(item=>item.id),[justUnder]);
    assert(row(justUnder));
    assertDeleted(cutoff);
    proof.getPolicy = { exemptAndUnknownRemovals:0, visible:30, ageBoundary:true, pendingWithoutFailingGet:true };
  });

  await t.test("POST와 서버 생성 저장은 개수 정리 보류에도 성공을 유지한다", async () => {
    resetMember();
    const now = Date.now();
    const held = photoId(200);
    const entries = Array.from({length:29}, (_, index) => ({id:photoId(210+index),time:now-(index+1)*1000}));
    seed([...entries,{id:held,time:now-40*DAY}]);
    claim(held,true);
    const saved = await save();
    assert.equal(saved.status,200);
    assert(row(saved.body.item.id) && row(held));
    assert.equal(gate(held).phase,"draining");
    assert.equal(gate(held).io_token,WRITE_TOKEN);
    const at = events().length;
    const generated = await request("generate-image","POST",{gender:"female"});
    assert.equal(generated.status,200);
    assert.equal(generated.body.historySaved,true);
    assert(row(generated.body.history.id) && row(held));
    assert.equal(removed(at,held).length,0);
    assertDeleted(entries.at(-1).id);
    assert.equal(events().slice(at).filter(e=>e.action==="synthetic-generate").length,1);
    assert.equal(sql("SELECT count(*) FROM public.aif_history WHERE user_id='"+MEMBER+"';"),"31");
    settle(held);
    const retry = await save();
    assert.equal(retry.status,200);
    assertDeleted(held);
    assert.equal(sql("SELECT count(*) FROM public.aif_history WHERE user_id='"+MEMBER+"';"),"30");

    resetMember();
    const moreThan30Days = photoId(250);
    seed([{id:moreThan30Days,time:now-35*DAY}]);
    assert.equal((await save()).status,200);
    assert(row(moreThan30Days),"Save applies count trimming only");
    const exemptionEntries = Array.from({length:30}, (_, index) => ({id:photoId(260+index),time:now-(index+1)*1000}));
    resetMember();
    seed(exemptionEntries);
    for (const retention of ["exempt","unknown"]) {
      fixtureFile("retention-mode",retention);
      const at = events().length;
      const response = await save();
      assert.equal(response.status,200);
      assert(row(response.body.item.id) && row(exemptionEntries.at(-1).id));
      assert(!events().slice(at).some(e=>e.step==="begin_delete" || e.action==="remove"));
    }
    proof.saved = { browser:200, generated:200, generatedUsesPhotoGate:true, pendingPreserved:true, countAfterRetry:30, exemptAndUnknownRemovals:0 };
  });

  await t.test("보류된 자동 정리 응답은 조회와 서버 생성 저장을 늦춰 실패시키지 않는다", async () => {
    resetMember();
    const now = Date.now();
    const expired = photoId(300);
    const notStarted = photoId(301);
    seed([{id:expired,time:now-31*DAY},{id:notStarted,time:now-32*DAY}]);
    async function stallCleanup(operation, expectedHeld, expectedUnstarted) {
      const marker = "photo-remove";
      for (const prefix of ["arm","claimed","held","release"]) {
        const file = join(root,prefix+"."+marker);
        if (existsSync(file)) unlinkSync(file);
      }
      fixtureFile("arm."+marker);
      const inFlight = operation();
      let result;
      try {
        await waitFor("held."+marker);
        assert.equal(readFileSync(join(root,"held."+marker),"utf8"),sourcePath(expectedHeld));
        result = await inFlight;
        assert.equal(result.status,200);
        assert(row(expectedHeld) && existsSync(source(expectedHeld)));
        assert(row(expectedUnstarted) && !gate(expectedUnstarted));
        assert.equal(gate(expectedHeld)?.phase,"storage_pending");
      } finally {
        fixtureFile("release."+marker);
      }
      for (let i = 0; i < 45 && row(expectedHeld); i++) await delay(45);
      assertDeleted(expectedHeld);
      assert(row(expectedUnstarted) && !gate(expectedUnstarted));
      return result;
    }
    assert.equal((await stallCleanup(gallery,expired,notStarted)).body.items.length,0);

    resetMember();
    const entries = Array.from({length:31}, (_, index) => ({id:photoId(310+index),time:now-(index+1)*1000}));
    seed(entries);
    const generated = await stallCleanup(
      () => request("generate-image","POST",{gender:"female"}),
      entries[29].id, entries[30].id,
    );
    assert.equal(generated.body.historySaved,true);
    assert(row(generated.body.history.id));
    proof.delayedCleanup = { get:200, generated:200, saved:true, noNewDeletesAfterWait:true };
  });

  assert(row(foreign) && existsSync(source(foreign,OTHER_MEMBER)) && !gate(foreign));
  fixtureFile("result.json",JSON.stringify(proof,null,2)+"\n");
});
