// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
package main

import (
	"bytes"
	"encoding/json"
	"runtime"
	"slices"
	"strings"
	"testing"
)

func absSample() string {
	if runtime.GOOS == "windows" {
		return `D:\fms-sample\Models`
	}
	return "/fms-sample/Models"
}

func q(s string) string { b, _ := json.Marshal(s); return string(b) }

type call struct {
	n    int
	last string
}

func (c *call) vol(code string) VolumeFunc {
	return func(p string) string { c.n++; c.last = p; return code }
}

func decode(t *testing.T, b []byte) map[string]any {
	t.Helper()
	var m map[string]any
	if err := json.Unmarshal(b, &m); err != nil {
		t.Fatalf("응답이 JSON이 아님: %s", b)
	}
	return m
}

func TestVersion(t *testing.T) {
	c := &call{}
	for _, line := range []string{`{"id":1,"op":"version"}`, `{"id":1,"op":"version","args":{}}`} {
		m := decode(t, HandleLine([]byte(line), c.vol("")))
		r, _ := m["result"].(map[string]any)
		if m["id"] != float64(1) || m["ok"] != true || r["version"] != "r6" || r["protocol"] != float64(1) {
			t.Fatalf("version 응답 틀림: %v", m)
		}
		wantOps := []any{"version", "volumeInfo", "mkdirOwned", "openOwned", "createAdoptLock", "readAdoptLock", "listTargetChildren"}
		if runtime.GOOS == "windows" {
			wantOps = append(wantOps, "readStartupEvidence")
		}
		if ops, ok := r["ops"].([]any); !ok || !slices.Equal(ops, wantOps) {
			t.Fatalf("지원 명령 틀림: %v", r["ops"])
		}
		if len(m) != 3 || len(r) != 3 {
			t.Fatalf("정해진 칸만: %v", m)
		}
	}
	if c.n != 0 {
		t.Fatal("version은 볼륨 조회 0")
	}
	m := decode(t, HandleLine([]byte(`{"id":2,"op":"version","args":{"x":1}}`), c.vol("")))
	if m["code"] != CodeBadArgs || m["id"] != float64(2) {
		t.Fatalf("version 모르는 인자: %v", m)
	}
}

func TestOwnerLeaseV2Protocol(t *testing.T) {
	var out bytes.Buffer
	input := "{\"id\":1,\"op\":\"version\"}\n"
	vol := (&call{}).vol("")
	if err := runOwnerHelper(nil, strings.NewReader(input), &out, vol); err != nil {
		t.Fatal(err)
	}
	if want := append(HandleLine([]byte(strings.TrimSuffix(input, "\n")), vol), '\n'); !bytes.Equal(out.Bytes(), want) {
		t.Fatalf("default v1 stream response changed: %s", &out)
	}
	out.Reset()
	if err := runOwnerHelper([]string{ownerLeaseArg}, strings.NewReader(input), &out, vol); err != nil {
		t.Fatal(err)
	}
	ops := `"version"`
	if runtime.GOOS == "windows" {
		ops += `,"acquireDataOwner","registerDataOwner","checkDataOwner","releaseDataOwner"`
	}
	if want := `{"id":1,"ok":true,"result":{"version":"r7","protocol":2,"ops":[` + ops + "]}}\n"; out.String() != want {
		t.Fatalf("unexpected v2 version: %s", &out)
	}
	register := `{"id":2,"op":"registerDataOwner","args":{"parent":` + q(absSample()) + `,"parentId":"11:10"}}`
	if reply := decode(t, HandleLine([]byte(register), vol)); reply["code"] != CodeBadOp {
		t.Fatalf("v1 made registration available: %v", reply)
	}
	if runtime.GOOS != "windows" {
		out.Reset()
		if err := runOwnerHelper([]string{ownerLeaseArg}, strings.NewReader(register+"\n"), &out, vol); err != nil {
			t.Fatal(err)
		}
		if want := "{\"id\":2,\"ok\":false,\"code\":\"UNPROVABLE\"}\n"; out.String() != want {
			t.Fatalf("unexpected unsupported host response: %s", &out)
		}
	}
	for _, tc := range []struct{ line, code string }{
		{`{"id":2,"op":"mkdirOwned"}`, CodeBadOp},
		{`{"id":2,"op":"version","args":{"protocol":2}}`, CodeBadArgs},
		{`{"id":2,"op":"registerDataOwner","args":{"parent":` + q(absSample()) + `,"parentId":null}}`, CodeBadArgs},
		{strings.Replace(register, `"parentId":"11:10"`, `"parentId":"11:10","parentId":"11:10"`, 1), CodeBadArgs},
		{strings.Replace(register, `"parentId":"11:10"`, `"parentId":"11:10","name":"FreeMusicEngine"`, 1), CodeBadArgs},
		{`{"id":2,"op":"acquireDataOwner","args":{"parent":` + q(absSample()) + `,"parentId":"11:10","dirId":"12:1","lockId":"11:11","clean":"evidence"}}`, CodeBadArgs},
		{`{"id":2,"op":"acquireDataOwner","args":{"parent":` + q(absSample()) + `,"parentId":"11:10","dirId":"11:11","lockId":"11:11","clean":"evidence"}}`, CodeBadArgs},
		{`{"id":2,"op":"checkDataOwner","args":{"nonce":"wrong"}}`, CodeBadArgs},
		{`{"id":2,"op":"releaseDataOwner","args":{"nonce":"` + strings.Repeat("a", 32) + `","outcome":"retry"}}`, CodeBadArgs},
	} {
		if _, code := parseOwnerLeaseRequest([]byte(tc.line)); code != tc.code {
			t.Errorf("expected %s for %s, got %s", tc.code, tc.line, code)
		}
	}
	for _, partial := range []string{strings.TrimSuffix(input, "\n"), strings.Repeat(" ", MaxLine+1) + "\n"} {
		out.Reset()
		if err := runOwnerHelper([]string{ownerLeaseArg}, strings.NewReader(partial), &out, vol); err != errOwnerLease || out.Len() != 0 {
			t.Fatal("incomplete or overlong v2 request received a response")
		}
	}
}

func startupEvidenceLine(phase, extra string) string {
	return `{"id":5,"op":"readStartupEvidence","args":{"phase":` + q(phase) +
		`,"parent":` + q(absSample()) + `,"parentId":"11:99"` + extra + `}}`
}

func TestStartupEvidenceProtocolArguments(t *testing.T) {
	old := readStartupEvidenceImpl
	t.Cleanup(func() { readStartupEvidenceImpl = old })
	var requests []startupEvidenceRequest
	readStartupEvidenceImpl = func(req startupEvidenceRequest) (any, string) {
		requests = append(requests, req)
		return nil, CodeUnprovable
	}
	lookup := startupEvidenceLine("lookup", "")
	for _, line := range []string{
		`{"id":5,"op":"readStartupEvidence"}`,
		startupEvidenceLine("lookup", `,"dirId":"11:101"`),
		startupEvidenceLine("observe", ""),
		startupEvidenceLine("observe", `,"dirId":"11:99"`),
		startupEvidenceLine("observe", `,"dirId":"12:101"`),
		startupEvidenceLine("observe", `,"dirId":"11:0"`),
		startupEvidenceLine("write", ""),
		startupEvidenceLine("lookup", `,"name":"FreeMusicEngine"`),
		startupEvidenceLine("lookup", `,"file":"engine-settings.json"`),
		startupEvidenceLine("lookup", `,"phase":"lookup"`),
		strings.Replace(lookup, q(absSample()), q("relative"), 1),
		strings.Replace(lookup, `"11:99"`, `"11:0"`, 1),
	} {
		result := decode(t, HandleLine([]byte(line), (&call{}).vol("")))
		if result["ok"] != false || result["id"] != float64(5) || result["code"] != CodeBadArgs || len(result) != 3 {
			t.Fatalf("expected fixed BAD_ARGS for %s: %v", line, result)
		}
	}
	if len(requests) != 0 {
		t.Fatal("invalid arguments reached the read handler")
	}
	for _, line := range []string{lookup, startupEvidenceLine("observe", `,"dirId":"11:100"`)} {
		result := decode(t, HandleLine([]byte(line), (&call{}).vol("")))
		if result["code"] != CodeUnprovable || len(result) != 3 {
			t.Fatalf("unexpected evidence failure: %v", result)
		}
	}
	want := []startupEvidenceRequest{
		{phase: "lookup", parent: absSample(), parentID: "11:99"},
		{phase: "observe", parent: absSample(), parentID: "11:99", dirID: "11:100"},
	}
	if !slices.Equal(requests, want) {
		t.Fatalf("unexpected request binding: %+v", requests)
	}
}

func TestStartupEvidenceProtocolReadResults(t *testing.T) {
	old := readStartupEvidenceImpl
	t.Cleanup(func() { readStartupEvidenceImpl = old })
	lookup := startupEvidenceLookupResult{Phase: "lookup", Lookup: startupEvidenceLookupProof{
		ParentID: "11:99", Name: startupEvidenceLeaf, ParentKind: "directory",
		ParentPlain: true, Supported: true, Direct: true, Complete: true, Kind: "absent",
	}}
	readStartupEvidenceImpl = func(startupEvidenceRequest) (any, string) { return lookup, "" }
	result := decode(t, HandleLine([]byte(startupEvidenceLine("lookup", "")), (&call{}).vol("")))
	res, _ := result["result"].(map[string]any)
	proof, _ := res["lookup"].(map[string]any)
	_, hasChildID := proof["childId"]
	_, hasChildPlain := proof["childPlain"]
	if result["ok"] != true || len(result) != 3 || res["phase"] != "lookup" || len(res) != 2 ||
		proof["kind"] != "absent" || proof["name"] != "FreeMusicEngine" || !hasChildID || !hasChildPlain ||
		proof["childId"] != nil || proof["childPlain"] != nil {
		t.Fatalf("invalid lookup envelope: %v", result)
	}

	list := startupEvidenceList{DirID: "11:100", Kind: "directory", Plain: true, Complete: true, Entries: []startupEvidenceEntry{}}
	observation := startupEvidenceObserveResult{Phase: "observe", List: list, Files: []startupEvidenceFile{}}
	readStartupEvidenceImpl = func(startupEvidenceRequest) (any, string) { return observation, "" }
	line := startupEvidenceLine("observe", `,"dirId":"11:100"`)
	result = decode(t, HandleLine([]byte(line), (&call{}).vol("")))
	res, _ = result["result"].(map[string]any)
	entries, _ := res["list"].(map[string]any)
	if result["ok"] != true || res["phase"] != "observe" || len(res) != 3 {
		t.Fatalf("invalid observe envelope: %v", result)
	}
	if e, ok := entries["entries"].([]any); !ok || len(e) != 0 {
		t.Fatalf("empty listing must remain an array: %v", entries)
	}
	if f, ok := res["files"].([]any); !ok || len(f) != 0 {
		t.Fatalf("empty files must remain an array: %v", res)
	}

	for _, code := range []string{CodeUnsupported, CodeUnprovable, CodeOwnerMismatch, CodeIO} {
		readStartupEvidenceImpl = func(startupEvidenceRequest) (any, string) { return nil, code }
		result := decode(t, HandleLine([]byte(line), (&call{}).vol("")))
		if result["ok"] != false || result["code"] != code || len(result) != 3 {
			t.Fatalf("invalid error envelope for %s: %v", code, result)
		}
	}
	readStartupEvidenceImpl = func(startupEvidenceRequest) (any, string) { return lookup, "" }
	if result := decode(t, HandleLine([]byte(line), (&call{}).vol(""))); result["code"] != CodeIO {
		t.Fatalf("wrong-phase result accepted: %v", result)
	}
}

func TestStartupEvidenceProtocolReplyCap(t *testing.T) {
	old := readStartupEvidenceImpl
	t.Cleanup(func() { readStartupEvidenceImpl = old })
	body := bytes.Repeat([]byte{0xff}, 65536)
	files := []startupEvidenceFile{
		{Name: "engine-settings.json", Proof: startupEvidenceFileProof{Length: len(body), Base64: body}},
		{Name: "model-root-move.json", Proof: startupEvidenceFileProof{Length: len(body), Base64: body}},
		{Name: ".model-root-move.rev-0001", Proof: startupEvidenceFileProof{Length: len(body), Base64: body}},
	}
	readStartupEvidenceImpl = func(startupEvidenceRequest) (any, string) {
		return startupEvidenceObserveResult{Phase: "observe", Files: files}, ""
	}
	line := startupEvidenceLine("observe", `,"dirId":"11:100"`)
	raw := HandleLine([]byte(line), (&call{}).vol(""))
	const formerCap = 256 * 1024
	if len(raw)+1 <= formerCap || len(raw)+1 > startupEvidenceReplyCap {
		t.Fatalf("three bounded Base64 bodies should fit only the new frame cap: %d", len(raw)+1)
	}
	if response := decode(t, raw); response["ok"] != true {
		t.Fatal("complete bounded response rejected")
	}
	files = append(files, startupEvidenceFile{Name: "excess", Proof: startupEvidenceFileProof{Base64: body}})
	result := decode(t, HandleLine([]byte(line), (&call{}).vol("")))
	if result["ok"] != false || result["code"] != CodeUnprovable || len(result) != 3 {
		t.Fatal("oversize reply did not fail with a bounded error")
	}
}

func TestStartupEvidenceUnsupportedPlatform(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("non-Windows stub")
	}
	result := decode(t, HandleLine([]byte(startupEvidenceLine("lookup", "")), (&call{}).vol("")))
	if result["ok"] != false || result["code"] != CodeUnsupported || len(result) != 3 {
		t.Fatalf("expected explicit unsupported response: %v", result)
	}
}

func TestVolumeResultShapes(t *testing.T) {
	line := `{"id":7,"op":"volumeInfo","args":{"path":` + q(absSample()) + `}}`
	cases := map[string]string{"": "", CodeENOENT: CodeENOENT, CodeUnsupported: CodeUnsupported, CodeUnprovable: CodeUnprovable, CodeIO: CodeIO, "WEIRD": CodeIO}
	for in, want := range cases {
		c := &call{}
		out := HandleLine([]byte(line), c.vol(in))
		m := decode(t, out)
		if c.n != 1 || c.last != absSample() {
			t.Fatalf("조회 1회·같은 경로: %d %q", c.n, c.last)
		}
		if m["id"] != float64(7) {
			t.Fatalf("id 되돌림: %v", m)
		}
		if want == "" {
			r, _ := m["result"].(map[string]any)
			if m["ok"] != true || r["supported"] != true || len(r) != 1 || len(m) != 3 {
				t.Fatalf("지원 응답 모양: %v", m)
			}
		} else if m["ok"] != false || m["code"] != want || len(m) != 3 {
			t.Fatalf("%q → %v", in, m)
		}
		// 경로·라벨 원문 노출 0
		if bytes.Contains(out, []byte("fms-sample")) || bytes.Contains(out, []byte("Models")) {
			t.Fatalf("경로 노출: %s", out)
		}
	}
}

func TestBadRequests(t *testing.T) {
	p := q(absSample())
	nullID := []string{
		``, ` `, `[]`, `{`, `null`, `{"op":"version"}`, `{"id":-1,"op":"version"}`, `{"id":1.5,"op":"version"}`,
		`{"id":1e3,"op":"version"}`, `{"id":"1","op":"version"}`, `{"id":9007199254740992,"op":"version"}`,
		`{"id":1,"op":"version","extra":1}`, `{"id":1,"id":2,"op":"version"}`, `{"id":1,"op":"version"} {}`,
	}
	for _, l := range nullID {
		c := &call{}
		m := decode(t, HandleLine([]byte(l), c.vol("")))
		if m["id"] != nil || m["ok"] != false || m["code"] != CodeBadArgs || c.n != 0 {
			t.Fatalf("%q → %v (조회 %d)", l, m, c.n)
		}
	}
	withID := map[string]string{
		`{"id":3}`:                                                                  CodeBadArgs,
		`{"id":3,"op":5}`:                                                           CodeBadArgs,
		`{"id":3,"op":"removeEntry","args":{}}`:                                     CodeBadOp,
		`{"id":3,"op":"VOLUMEINFO","args":{}}`:                                      CodeBadOp,
		`{"id":3,"op":"volumeInfo"}`:                                                CodeBadArgs,
		`{"id":3,"op":"volumeInfo","args":{}}`:                                      CodeBadArgs,
		`{"id":3,"op":"volumeInfo","args":[]}`:                                      CodeBadArgs,
		`{"id":3,"op":"volumeInfo","args":{"path":1}}`:                              CodeBadArgs,
		`{"id":3,"op":"volumeInfo","args":{"path":""}}`:                             CodeBadArgs,
		`{"id":3,"op":"volumeInfo","args":{"path":"rel\\x"}}`:                       CodeBadArgs,
		`{"id":3,"op":"volumeInfo","args":{"path":` + p + `,"more":1}}`:             CodeBadArgs,
		`{"id":3,"op":"volumeInfo","args":{"path":` + p + `,"path":` + p + `}}`:     CodeBadArgs,
		`{"id":3,"op":"volumeInfo","args":{"path":` + q(absSample()+"\x00x") + `}}`: CodeBadArgs,
	}
	if runtime.GOOS == "windows" {
		for _, dev := range []string{`\\?\D:\x`, `\\.\PhysicalDrive0`, `//?/D:/x`, `D:relative`, `\rooted-no-drive`} {
			withID[`{"id":3,"op":"volumeInfo","args":{"path":`+q(dev)+`}}`] = CodeBadArgs
		}
	}
	for l, want := range withID {
		c := &call{}
		m := decode(t, HandleLine([]byte(l), c.vol("")))
		if m["id"] != float64(3) || m["code"] != want || c.n != 0 {
			t.Fatalf("%s → %v (조회 %d)", l, m, c.n)
		}
	}
	// 줄 앞 BOM은 거절(엔진 Node는 BOM 없이 보냄 — PowerShell 5.1 표준 입력이 붙이는 BOM 실측)
	if m := decode(t, HandleLine([]byte("\xEF\xBB\xBF"+`{"id":1,"op":"version"}`), (&call{}).vol(""))); m["id"] != nil || m["code"] != CodeBadArgs {
		t.Fatalf("BOM 줄: %v", m)
	}
	// 최대 id는 허용
	m := decode(t, HandleLine([]byte(`{"id":9007199254740991,"op":"version"}`), (&call{}).vol("")))
	if m["ok"] != true {
		t.Fatalf("최대 id: %v", m)
	}
}

func TestPathLengthBoundary(t *testing.T) {
	base := absSample() + `\`
	if runtime.GOOS != "windows" {
		base = absSample() + "/"
	}
	mk := func(units int) string { return base + strings.Repeat("a", units-len(base)) }
	c := &call{}
	m := decode(t, HandleLine([]byte(`{"id":1,"op":"volumeInfo","args":{"path":`+q(mk(MaxPathUnits))+`}}`), c.vol("")))
	if m["ok"] != true || c.n != 1 {
		t.Fatalf("32767 단위는 허용: %v", m)
	}
	c = &call{}
	m = decode(t, HandleLine([]byte(`{"id":1,"op":"volumeInfo","args":{"path":`+q(mk(MaxPathUnits+1))+`}}`), c.vol("")))
	if m["code"] != CodeBadArgs || c.n != 0 {
		t.Fatalf("32768 단위는 거절: %v", m)
	}
	// UTF-16 단위로 셈(한 글자 = 2단위인 문자)
	c = &call{}
	surrogate := base + strings.Repeat("😀", (MaxPathUnits-len(base))/2+1)
	m = decode(t, HandleLine([]byte(`{"id":1,"op":"volumeInfo","args":{"path":`+q(surrogate)+`}}`), c.vol("")))
	if m["code"] != CodeBadArgs || c.n != 0 {
		t.Fatalf("UTF-16 초과 거절: %v", m)
	}
}

func TestServeLines(t *testing.T) {
	long := `{"id":1,"op":"version","pad":"` + strings.Repeat("x", MaxLine) + `"}`
	exact := `{"id":5,"op":"version","args":{}}` + strings.Repeat(" ", MaxLine-len(`{"id":5,"op":"version","args":{}}`))
	in := strings.Join([]string{`{"id":1,"op":"version"}`, long, exact, `{"id":6,"op":"volumeInfo","args":{"path":` + q(absSample()) + `}}`, ``, `{"id":8,"op":"version"}`}, "\r\n")
	var out bytes.Buffer
	c := &call{}
	if err := Serve(strings.NewReader(in), &out, c.vol(CodeUnsupported)); err != nil {
		t.Fatal(err)
	}
	lines := strings.Split(strings.TrimRight(out.String(), "\n"), "\n")
	if len(lines) != 6 {
		t.Fatalf("요청 6줄 → 응답 6줄: %d\n%s", len(lines), out.String())
	}
	want := []string{`"id":1,"ok":true`, `{"id":null,"ok":false,"code":"BAD_ARGS"}`, `"id":5,"ok":true`, `{"id":6,"ok":false,"code":"UNSUPPORTED_VOLUME"}`, `{"id":null,"ok":false,"code":"BAD_ARGS"}`, `"id":8,"ok":true`}
	for i, w := range want {
		if !strings.Contains(lines[i], w) {
			t.Fatalf("%d번째 줄 %q 기대 %q", i, lines[i], w)
		}
	}
	if c.n != 1 {
		t.Fatalf("볼륨 조회 1회: %d", c.n)
	}
	// 마지막 줄에 줄바꿈이 없어도 처리, 빈 입력은 응답 0
	out.Reset()
	_ = Serve(strings.NewReader(`{"id":9,"op":"version"}`), &out, c.vol(""))
	if !strings.HasPrefix(out.String(), `{"id":9,"ok":true`) {
		t.Fatalf("끝 줄바꿈 없음: %q", out.String())
	}
	out.Reset()
	_ = Serve(strings.NewReader(``), &out, c.vol(""))
	if out.Len() != 0 {
		t.Fatalf("빈 입력: %q", out.String())
	}
	// 너무 긴 줄이 마지막(줄바꿈 없음)이어도 한 줄 응답
	out.Reset()
	_ = Serve(strings.NewReader(long), &out, c.vol(""))
	if out.String() != `{"id":null,"ok":false,"code":"BAD_ARGS"}`+"\n" {
		t.Fatalf("마지막 긴 줄: %q", out.String())
	}
}
