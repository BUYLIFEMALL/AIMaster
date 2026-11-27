import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";

const USER = "10101010-1010-4010-8010-101010101010";
const FOREIGN = "20202020-2020-4020-8020-202020202020";
const A = "30303030-3030-4030-8030-000000000001";
const B = "30303030-3030-4030-8030-000000000002";
const C = "30303030-3030-4030-8030-000000000003";
const D = "30303030-3030-4030-8030-000000000004";
const PRIOR_TOKEN = "40404040-4040-4040-8040-404040404040";
const MODEL = "fal-ai/kling-video/v3/standard/image-to-video";

test("video-ai 원본 읽기와 history 개별 삭제의 경계", async (t) => {
  const root=process.env.AIF_SOURCE_QA_DIR;
  const pg=process.env.AIF_SOURCE_QA_PG;
  const port=Number(process.env.AIF_SOURCE_QA_PORT);
  const token=process.env.AIF_SOURCE_QA_TOKEN;
  assert(root && token && Number.isInteger(port) && port>1024 && port<65536);
  assert.match(pg??"",/^[a-f0-9]{64}$/);
  const container=execFileSync("docker",["inspect","--format","{{.Name}}",pg],{encoding:"utf8"}).trim();
  assert.match(container,/^\/aif-sourceqa-/,"Use only the synthetic PostgreSQL container");
  const sql = statement => execFileSync("docker",["exec","-i",pg,"psql","-U","postgres","-X","-Atq","-v","ON_ERROR_STOP=1"],{input:statement,encoding:"utf8"}).trim();
  const req=async (route, method, body, allowed=true)=>{
    const response=await fetch("http://127.0.0.1:"+port+"/api/"+route,{
      method,body:body?JSON.stringify(body):undefined,headers:{"X-Gallery-Qa":allowed?token:"unauthorized","Content-Type":"application/json"},
      signal:AbortSignal.timeout(20000),
    });
    return {status:response.status,body:await response.json()};
  };
  const start=(photoId,allowed=true)=>req("video-ai","POST",{action:"start",photoId,model:MODEL,seconds:5,confirmed:true},allowed);
  const remove=id=>req("history?id="+id,"DELETE");
  const objects=join(root,"bucket",USER,"history");
  const videos=join(root,"bucket",USER,"videos");
  const sourcePath=id=>USER+"/history/"+id+".jpg";
  function seed(id, owner=USER){
    sql("INSERT INTO public.aif_history(id,user_id,image_path) VALUES ('"+id+"','"+owner+"','"+owner+"/history/"+id+".jpg');");
    if(owner===USER)writeFileSync(join(objects,id+".jpg"),Buffer.from([255,216,255,224,0,255,217]));
  }
  const photoState=id=>{
    const row=sql("SELECT row_to_json(a) FROM aif_private.gallery_artifacts a WHERE kind='photo' AND item_id='"+id+"';");
    return row?JSON.parse(row):null;
  };
  const events=()=>existsSync(join(root,"events.ndjson"))?readFileSync(join(root,"events.ndjson"),"utf8").trim().split("\n").filter(Boolean).map(JSON.parse):[];
  const from=at=>events().slice(at);
  const noVideoEffects=at=>{
    assert.deepEqual(from(at).filter(e=>e.action==="provider-submit"||(e.action==="upload-attempt"&&e.key.includes("/videos/"))),[]);
    assert.deepEqual(readdirSync(videos),[]);
  };
  const flag=name=>writeFileSync(join(root,name),"");
  const waitFor=async (predicate,message)=>{
    for(let i=0;i<150;i++){ if(predicate())return; await delay(35); }
    assert.fail(message);
  };
  const proof={};
  seed(A); seed(B); seed(C); seed(D,FOREIGN);

  await t.test("인증 실패·다른 회원의 원본에는 파일과 provider 작업이 없다",async()=>{
    const mark=events().length;
    assert.equal((await start(A,false)).status,401);
    assert.equal((await start(D)).status,404);
    noVideoEffects(mark);
    assert.equal(photoState(A),null);
    assert.equal(photoState(D),null);
    proof.authenticationAndOwnershipPreventedWork=true;
  });

  await t.test("소유 행을 먼저 읽었어도 참조 획득 전에 삭제가 끝나면 새 작업이 없다",async()=>{
    const mark=events().length;
    flag("arm.find-photo");
    const launch=start(A);
    try {
      await waitFor(()=>existsSync(join(root,"held.find-photo")),"Start did not read the photo row");
      assert.equal((await remove(A)).status,200);
      assert.equal(photoState(A).phase,"deleted");
      assert(!existsSync(join(objects,A+".jpg")));
    } finally {
      flag("release.find-photo");
    }
    assert.equal((await launch).status,404);
    noVideoEffects(mark);
    proof.deletedBeforeReference={start:404,newFiles:0,providerCalls:0};
  });

  await t.test("삭제 중인 원본의 기존 쓰기 토큰은 영상 시작이 획득하거나 해제하지 않는다",async()=>{
    const held=JSON.parse(sql("SET ROLE service_role; SELECT aif_gallery_step('"+USER+"','photo','"+B+"','claim_write',-1,'"+PRIOR_TOKEN+"','"+sourcePath(B)+"');"));
    assert.equal(held.io_token,PRIOR_TOKEN);
    const deletion=await remove(B);
    assert.equal(deletion.status,503);
    const mark=events().length;
    const before=photoState(B);
    assert.equal(before.phase,"draining");
    assert.equal((await start(B)).status,409);
    const after=photoState(B);
    assert.equal(after.io_token,PRIOR_TOKEN);
    assert.deepEqual(after,before);
    assert(!from(mark).some(e=>e.id===B&&e.step==="write_confirmed"));
    noVideoEffects(mark);
    proof.existingWriterPreserved={deleteWhileHeld:503,lateStart:409,providerCalls:0};
  });

  await t.test("원본 다운로드와 프레임 저장 동안 삭제를 보류하고 독립 프레임 확정 뒤 허용한다",async()=>{
    const mark=events().length;
    for(const name of ["original-read","frame","submit"]) flag("arm."+name);
    const launch=start(C);
    let frame;
    try {
      await waitFor(()=>existsSync(join(root,"held.original-read")),"Did not reach the held source read");
      const borrowing=photoState(C);
      assert.equal(borrowing.phase,"active");
      assert(borrowing.io_token);
      assert.equal((await remove(C)).status,503);
      assert.equal(photoState(C).phase,"draining");
      assert.equal(photoState(C).io_token,borrowing.io_token);
      assert(existsSync(join(objects,C+".jpg")));
      assert(!from(mark).some(e=>e.action==="provider-submit"));
      flag("release.original-read");

      await waitFor(()=>existsSync(join(root,"held.frame")),"Did not reach the frame write");
      assert.equal((await remove(C)).status,503);
      assert(existsSync(join(objects,C+".jpg")));
      assert.equal(photoState(C).io_token,borrowing.io_token);
      flag("release.frame");

      await waitFor(()=>existsSync(join(root,"held.submit")),"Did not reach the synthetic provider");
      frame=readdirSync(videos).find(file=>file.endsWith(".frame.jpg"));
      assert(frame&&existsSync(join(videos,frame)));
      const released=photoState(C);
      assert.equal(released.phase,"storage_pending");
      assert.equal(released.io_token,null);
      assert.equal((await remove(C)).status,200);
      assert(!existsSync(join(objects,C+".jpg")));
      assert(existsSync(join(videos,frame)));
    } finally {
      for (const name of ["original-read","frame","submit"]) flag("release."+name);
    }
    const r=await launch;
    assert.equal(r.status,200);
    assert.equal(r.body.item.state,"running");
    assert.equal(r.body.item.photoId,C);
    assert.equal(frame,r.body.item.id+".frame.jpg");
    assert(existsSync(join(videos,r.body.item.id+".json")));
    const log=from(mark).filter(e=>e.id===C&&e.action==="gate");
    assert.equal(log.filter(e=>e.step==="claim_write").length,1);
    assert.equal(log.filter(e=>e.step==="write_confirmed").length,1);
    assert.equal(from(mark).filter(e=>e.action==="provider-submit").length,1);
    proof.sourceReadAndFrameProtected={duringRead:503,duringFrameWrite:503,afterFrame:200,videoStart:200,providerCalls:1,sourceTokenClosedOnce:true};
  });

  writeFileSync(join(root,"result.json"),JSON.stringify(proof,null,2)+"\n",{flag:"wx"});
});
