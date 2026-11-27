import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import test from "node:test";

const exec = promisify(execFile);
const member = "70707070-7070-4070-8070-707070707070";
const other = "80808080-8080-4080-8080-808080808080";
const first = "10101010-1010-4010-8010-101010101010";
const second = "20202020-2020-4020-8020-202020202020";
const third = "30303030-3030-4030-8030-303030303030";
const tokens = ["a","b","c","d"].map(x=>x.repeat(8)+"-"+x.repeat(4)+"-4"+x.repeat(3)+"-8"+x.repeat(3)+"-"+x.repeat(12));

test("회원별 비교 해제와 동시 획득 SQL 계약", async () => {
  const container = process.env.AIF_MEMBER_LEASE_TEST_DB;
  assert.match(container ?? "", /^[a-f0-9]{64}$/);
  const name = execFileSync("docker", ["inspect","--format","{{.Name}}",container], {encoding:"utf8"}).trim();
  assert.match(name,/^\/aif-memberleaseqa-/,"Only use the explicit synthetic database");
  const sql = async (statement) => (await exec("docker",["exec",container,"psql","-X","-U","postgres","-Atq","-v","ON_ERROR_STOP=1","-c",statement])).stdout.trim();
  const rpc = async (fn, params, role = "service_role") => {
    assert(["acquire","release","holds"].includes(fn));
    const args = params.map(x => {
      assert.match(x,/^[a-f0-9-]{36}$/);
      return "'" + x + "'";
    }).join(",");
    return (await sql("SET ROLE "+role+"; SELECT public.aif_video_member_lease_"+fn+"("+args+");")) === "t";
  };
  const [a,b,c,d] = tokens;
  await sql("INSERT INTO auth.users VALUES ('"+member+"'),('"+other+"');");
  assert(await rpc("acquire",[member,first,a]));
  assert(await rpc("release",[member,first,a]));
  assert(await rpc("acquire",[member,second,b]));
  assert.equal(await rpc("release",[member,first,a]),false);
  assert(await rpc("holds",[member,second]));
  assert.equal(await rpc("acquire",[member,third,c]),false);
  assert(await rpc("acquire",[other,third,c]));
  assert.equal(await rpc("holds",[other,second]),false);
  assert.equal(await rpc("release",[other,second,b]),false);
  assert(await rpc("release",[member,second,b]));
  assert(await rpc("acquire",[member,second,c]));
  assert.equal(await rpc("release",[member,second,b]),false);
  assert(await rpc("holds",[member,second]));
  assert(await rpc("release",[member,second,c]));
  await assert.rejects(rpc("acquire",[member,third,a],"authenticated"), /permission denied/);
  const wins = await Promise.all([rpc("acquire",[member,third,a]),rpc("acquire",[member,third,d])]);
  assert.equal(wins.filter(Boolean).length,1);
  assert(await rpc("release",[member,third,wins[0]?a:d]));
  assert(await rpc("release",[other,third,c]));
});
