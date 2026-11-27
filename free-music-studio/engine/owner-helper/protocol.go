// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
//
// fms-owner 보조 실행 파일 (계획 문서 16절).
// 엔진이 자식 프로세스로 띄우고 표준 입력·출력으로 한 줄에 JSON 하나씩 주고받는다.
// 응답에는 정해진 코드·정해진 결과 칸만 싣고, 경로·볼륨 이름·라벨·오류 원문은 싣지 않는다.
package main

import (
	"bytes"
	"encoding/json"
	"io"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"unicode"
	"unicode/utf16"
	"unicode/utf8"
)

const (
	Version  = "r6"
	Protocol = 1
	// MaxLine — 한 요청 줄의 최대 바이트(줄바꿈 제외). 넘으면 BAD_ARGS(id null)로 그 줄만 버린다.
	MaxLine = 65536
	// MaxPathUnits — Windows 긴 경로 한도(UTF-16 단위).
	MaxPathUnits = 32767
	// MaxSafeID — 엔진(JavaScript)이 정확히 다룰 수 있는 가장 큰 정수.
	MaxSafeID = 1<<53 - 1
)

// 정해진 코드(16-15). R0에서 실제로 나오는 것은 BAD_OP·BAD_ARGS·ENOENT·UNSUPPORTED_VOLUME·UNPROVABLE·IO.
const (
	CodeBadOp         = "BAD_OP"
	CodeBadArgs       = "BAD_ARGS"
	CodeENOENT        = "ENOENT"
	CodeUnsupported   = "UNSUPPORTED_VOLUME"
	CodeUnprovable    = "UNPROVABLE"
	CodeIO            = "IO"
	CodeOwnerMismatch = "OWNER_MISMATCH"
	CodeEEXIST        = "EEXIST"
	CodeBusy          = "BUSY"
	CodeNeedsCheck    = "NEEDS_CHECK"
)

// The v2 lease uses a dedicated stream. The default v1 stream retains its
// version, operation list, and per-request behavior.
const (
	ownerLeaseArg      = "--owner-lease-v2"
	ownerLeaseAcquire  = "acquireDataOwner"
	ownerLeaseRegister = "registerDataOwner"
	ownerLeaseCheck    = "checkDataOwner"
	ownerLeaseRelease  = "releaseDataOwner"
)

type ownerLeaseRequest struct {
	id                            *int64
	op, parent, parentID, dirID   string
	lockID, clean, nonce, outcome string
}

type ownerLeaseProof struct {
	ParentID string `json:"parentId"`
	DirID    string `json:"dirId"`
	LockID   string `json:"lockId"`
	Nonce    string `json:"nonce"`
}

type ownerLeaseReleaseResult struct {
	State string `json:"state"`
}

type ownerLease interface {
	proof() ownerLeaseProof
	owns() bool
	releaseClean() bool
	close() bool
}

func ownerLeaseVersion() versionResult {
	ops := []string{"version"}
	if ownerLeaseSupported {
		ops = append(ops, ownerLeaseAcquire, ownerLeaseRegister, ownerLeaseCheck, ownerLeaseRelease)
	}
	return versionResult{Version: "r7", Protocol: 2, Ops: ops}
}

func parseOwnerLeaseRequest(line []byte) (req ownerLeaseRequest, code string) {
	if !utf8.Valid(line) || bytes.ContainsRune(line, '\r') {
		return req, CodeBadArgs
	}
	top, ok := strictObject(line, map[string]bool{"id": true, "op": true, "args": true})
	if !ok {
		return req, CodeBadArgs
	}
	id, ok := parseID(top["id"])
	if !ok {
		return req, CodeBadArgs
	}
	req.id = &id
	if json.Unmarshal(top["op"], &req.op) != nil || req.op == "" {
		return req, CodeBadArgs
	}
	var fields map[string]*string
	switch req.op {
	case "version":
		if _, hasArgs := top["args"]; !hasArgs {
			return req, ""
		}
	case ownerLeaseRegister:
		fields = map[string]*string{"parent": &req.parent, "parentId": &req.parentID}
	case ownerLeaseAcquire:
		fields = map[string]*string{"parent": &req.parent, "parentId": &req.parentID, "dirId": &req.dirID,
			"lockId": &req.lockID, "clean": &req.clean}
	case ownerLeaseCheck:
		fields = map[string]*string{"nonce": &req.nonce}
	case ownerLeaseRelease:
		fields = map[string]*string{"nonce": &req.nonce, "outcome": &req.outcome}
	default:
		return req, CodeBadOp
	}
	allowed := make(map[string]bool, len(fields))
	for name := range fields {
		allowed[name] = true
	}
	args, ok := strictObject(top["args"], allowed)
	if !ok || len(args) != len(fields) {
		return req, CodeBadArgs
	}
	for name, dest := range fields {
		if json.Unmarshal(args[name], dest) != nil || *dest == "" {
			return req, CodeBadArgs
		}
	}
	switch req.op {
	case ownerLeaseAcquire, ownerLeaseRegister:
		if !validPath(req.parent) || filepath.Clean(req.parent) != req.parent || !validNonzeroID(req.parentID) {
			return req, CodeBadArgs
		}
		if req.op == ownerLeaseAcquire {
			volume, _, _ := strings.Cut(req.parentID, ":")
			if !validNonzeroID(req.dirID) || !validNonzeroID(req.lockID) || req.dirID == req.lockID ||
				req.dirID == req.parentID || req.lockID == req.parentID || !strings.HasPrefix(req.dirID, volume+":") ||
				!strings.HasPrefix(req.lockID, volume+":") || len(req.clean) > dataOwnerMaxBytes {
				return req, CodeBadArgs
			}
		}
	case ownerLeaseCheck, ownerLeaseRelease:
		if !ownerLeaseNoncePattern.MatchString(req.nonce) ||
			(req.op == ownerLeaseRelease && req.outcome != "unknown" && req.outcome != "clean") {
			return req, CodeBadArgs
		}
	}
	return req, ""
}

const dataOwnerMaxBytes = 160

var ownerLeaseNoncePattern = regexp.MustCompile(`^[0-9a-f]{32}$`)

// W1 허용 이름 — modelRoot.mjs NAMES_089.image·music 고정값 두 개만(Master msg_ed287f2582cc)
var ownedNames = map[string]bool{"Image_Model": true, "Music_Model": true}

// MkdirFunc — 검증된 부모 아래 폴더 하나를 소유 생성. (정체성, "") 또는 ("", 코드)
type MkdirFunc func(parent, parentID, name string) (string, string)

// mkdirImpl — 운영은 mkdirOwned(플랫폼별), 시험은 바꿔 끼운다
var mkdirImpl MkdirFunc = mkdirOwned
var openOwnedImpl = openOwned
var createAdoptLockImpl = createAdoptLock
var readAdoptLockImpl = readAdoptLock
var listTargetChildrenImpl = listTargetChildren
var readStartupEvidenceImpl = readStartupEvidence

// modelProbe.mjs의 작업 ID 문법. 이름과 내용은 이 값만으로 만든다.
var jobIDPattern = regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$`)

// validID — "<0~2^32-1>:<0~2^64-1>" 십진수, 앞자리 0 없음
func validID(s string) bool {
	i := strings.IndexByte(s, ':')
	if i <= 0 || i != strings.LastIndexByte(s, ':') {
		return false
	}
	ok := func(d string, max uint64) bool {
		if d == "" || len(d) > 20 || (len(d) > 1 && d[0] == '0') {
			return false
		}
		var v uint64
		for _, c := range d {
			if c < '0' || c > '9' {
				return false
			}
			n := v*10 + uint64(c-'0')
			if n/10 != v || n > max {
				return false
			}
			v = n
		}
		return true
	}
	return ok(s[:i], 1<<32-1) && ok(s[i+1:], ^uint64(0))
}

func validNonzeroID(s string) bool {
	return validID(s) && !strings.HasSuffix(s, ":0")
}

// VolumeFunc — 절대 경로가 놓인 볼륨을 판정한다. "" = 지원, 그 밖은 정해진 코드.
type VolumeFunc func(path string) string

type okResp struct {
	ID     int64 `json:"id"`
	OK     bool  `json:"ok"`
	Result any   `json:"result"`
}

type errResp struct {
	ID   *int64 `json:"id"` // 요청 id를 읽지 못하면 null
	OK   bool   `json:"ok"`
	Code string `json:"code"`
}

type versionResult struct {
	Version  string   `json:"version"`
	Protocol int      `json:"protocol"`
	Ops      []string `json:"ops"`
}

type volumeResult struct {
	Supported bool `json:"supported"`
}

type mkdirResult struct {
	ID string `json:"id"`
}

type markerResult struct {
	Written bool `json:"written"`
}

type adoptLockResult struct {
	LockID string `json:"lockId"`
}

type readAdoptLockResult struct {
	LockID string `json:"lockId"`
	JobID  string `json:"jobId"`
}

const (
	maxTargetChildren       = 24
	maxTargetChildNameBytes = 128
	maxTargetChildrenReply  = 4096 // LF 포함
)

type targetChild struct {
	Name string `json:"name"`
	Kind string `json:"kind"`
	ID   string `json:"id"`
}

type targetChildrenResult struct {
	Entries []targetChild `json:"entries"`
}

const (
	startupEvidenceOp       = "readStartupEvidence"
	startupEvidenceLeaf     = "FreeMusicEngine"
	startupEvidenceReplyCap = 320 * 1024 // LF 포함
)

type startupEvidenceRequest struct {
	phase, parent, parentID, dirID string
}

type startupEvidenceLookupProof struct {
	ParentID    string  `json:"parentId"`
	Name        string  `json:"name"`
	ParentKind  string  `json:"parentKind"`
	ParentPlain bool    `json:"parentPlain"`
	Supported   bool    `json:"supported"`
	Direct      bool    `json:"direct"`
	Complete    bool    `json:"complete"`
	Kind        string  `json:"kind"`
	ChildID     *string `json:"childId"`
	ChildPlain  *bool   `json:"childPlain"`
}

type startupEvidenceLookupResult struct {
	Phase  string                     `json:"phase"`
	Lookup startupEvidenceLookupProof `json:"lookup"`
}

type startupEvidenceEntry struct {
	targetChild
	Plain bool `json:"plain"`
}

type startupEvidenceList struct {
	DirID    string                 `json:"dirId"`
	Kind     string                 `json:"kind"`
	Plain    bool                   `json:"plain"`
	Complete bool                   `json:"complete"`
	Entries  []startupEvidenceEntry `json:"entries"`
}

type startupEvidenceFileProof struct {
	DirID     string `json:"dirId"`
	EntryID   string `json:"entryId"`
	OpenedID  string `json:"openedId"`
	FinalID   string `json:"finalId"`
	Kind      string `json:"kind"`
	Plain     bool   `json:"plain"`
	LinkCount uint32 `json:"linkCount"`
	EOF       bool   `json:"eof"`
	Length    int    `json:"length"`
	Base64    []byte `json:"base64"`
}

type startupEvidenceFile struct {
	Name  string                   `json:"name"`
	Proof startupEvidenceFileProof `json:"proof"`
}

type startupEvidenceObserveResult struct {
	Phase string                `json:"phase"`
	List  startupEvidenceList   `json:"list"`
	Files []startupEvidenceFile `json:"files"`
}

var reservedChildName = regexp.MustCompile(`(?i)^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³]) *(?:\.|$)`)

func validTargetChildName(name string) bool {
	if name == "" || len(name) > maxTargetChildNameBytes || !utf8.ValidString(name) || strings.HasSuffix(name, ".") ||
		strings.HasSuffix(name, " ") || strings.ContainsAny(name, `<>:"/\|?*`) || reservedChildName.MatchString(name) {
		return false
	}
	for _, c := range name {
		if unicode.IsControl(c) || unicode.Is(unicode.Cf, c) {
			return false
		}
	}
	return true
}

func validTargetChildren(entries []targetChild, volume string) bool {
	if entries == nil || len(entries) > maxTargetChildren {
		return false
	}
	names := make(map[string]bool, len(entries))
	ids := make(map[string]bool, len(entries))
	for _, item := range entries {
		name := strings.Map(func(c rune) rune {
			if c >= 'A' && c <= 'Z' {
				return c + ('a' - 'A')
			}
			return c
		}, item.Name)
		if !validTargetChildName(item.Name) || (item.Kind != "file" && item.Kind != "directory") ||
			!validNonzeroID(item.ID) || !strings.HasPrefix(item.ID, volume+":") || names[name] || ids[item.ID] {
			return false
		}
		names[name] = true
		ids[item.ID] = true
	}
	return true
}

func marshal(v any) []byte {
	b, err := json.Marshal(v)
	if err != nil { // 고정 모양이라 실제로는 생기지 않음 — 그래도 원문 없이 IO
		return []byte(`{"id":null,"ok":false,"code":"IO"}`)
	}
	return b
}

func fail(id *int64, code string) []byte { return marshal(errResp{ID: id, OK: false, Code: code}) }

// strictObject — JSON 객체를 엄격하게 읽는다: 객체 하나뿐, 같은 키 두 번 금지, 허용된 키만.
func strictObject(raw []byte, allowed map[string]bool) (map[string]json.RawMessage, bool) {
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	tok, err := dec.Token()
	if err != nil {
		return nil, false
	}
	if d, ok := tok.(json.Delim); !ok || d != '{' {
		return nil, false
	}
	out := map[string]json.RawMessage{}
	for dec.More() {
		kt, err := dec.Token()
		if err != nil {
			return nil, false
		}
		k, ok := kt.(string)
		if !ok || !allowed[k] {
			return nil, false
		}
		if _, dup := out[k]; dup {
			return nil, false
		}
		var v json.RawMessage
		if err := dec.Decode(&v); err != nil {
			return nil, false
		}
		out[k] = v
	}
	if _, err := dec.Token(); err != nil { // 닫는 }
		return nil, false
	}
	if _, err := dec.Token(); err != io.EOF { // 뒤에 값이나 잘못된 구문이 붙어 있으면 거절
		return nil, false
	}
	return out, true
}

func parseID(raw json.RawMessage) (int64, bool) {
	// json.Number는 "1"처럼 따옴표 문자열도 받아들이므로 원문이 숫자로 시작하는지 먼저 본다
	if len(raw) == 0 || raw[0] < '0' || raw[0] > '9' {
		return 0, false
	}
	var n json.Number
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	if err := dec.Decode(&n); err != nil {
		return 0, false
	}
	s := n.String()
	if strings.ContainsAny(s, ".eE") || strings.HasPrefix(s, "-") {
		return 0, false
	}
	v, err := n.Int64()
	if err != nil || v < 0 || v > MaxSafeID {
		return 0, false
	}
	return v, true
}

// validPath — 엔진이 검증한 절대 경로만. 장치 경로·NUL·길이 초과 거절(경로 원문은 응답에 싣지 않음).
func validPath(p string) bool {
	if p == "" || strings.ContainsRune(p, 0) {
		return false
	}
	if len(utf16.Encode([]rune(p))) > MaxPathUnits {
		return false
	}
	if runtime.GOOS == "windows" {
		if strings.HasPrefix(p, `\\?\`) || strings.HasPrefix(p, `\\.\`) || strings.HasPrefix(p, `//?/`) || strings.HasPrefix(p, `//./`) {
			return false
		}
	}
	return filepath.IsAbs(p)
}

// HandleLine — 요청 한 줄을 처리해 응답 한 줄(줄바꿈 제외)을 돌려준다.
func HandleLine(line []byte, vol VolumeFunc) []byte {
	if !utf8.Valid(line) {
		return fail(nil, CodeBadArgs)
	}
	top, ok := strictObject(line, map[string]bool{"id": true, "op": true, "args": true})
	if !ok {
		return fail(nil, CodeBadArgs)
	}
	rawID, has := top["id"]
	if !has {
		return fail(nil, CodeBadArgs)
	}
	id, ok := parseID(rawID)
	if !ok {
		return fail(nil, CodeBadArgs)
	}
	var op string
	if rawOp, has := top["op"]; !has || json.Unmarshal(rawOp, &op) != nil {
		return fail(&id, CodeBadArgs)
	}
	rawArgs, hasArgs := top["args"]
	switch op {
	case "version":
		if hasArgs {
			if _, ok := strictObject(rawArgs, map[string]bool{}); !ok {
				return fail(&id, CodeBadArgs)
			}
		}
		ops := []string{"version", "volumeInfo", "mkdirOwned", "openOwned", "createAdoptLock", "readAdoptLock", "listTargetChildren"}
		if startupEvidenceSupported {
			ops = append(ops, startupEvidenceOp)
		}
		return marshal(okResp{ID: id, OK: true, Result: versionResult{Version: Version, Protocol: Protocol, Ops: ops}})
	case startupEvidenceOp:
		return handleStartupEvidence(id, rawArgs)
	case "mkdirOwned":
		if !hasArgs {
			return fail(&id, CodeBadArgs)
		}
		args, ok := strictObject(rawArgs, map[string]bool{"parent": true, "parentId": true, "name": true})
		if !ok || len(args) != 3 {
			return fail(&id, CodeBadArgs)
		}
		var parent, pid, name string
		if json.Unmarshal(args["parent"], &parent) != nil || json.Unmarshal(args["parentId"], &pid) != nil || json.Unmarshal(args["name"], &name) != nil {
			return fail(&id, CodeBadArgs)
		}
		if !validPath(parent) || !validID(pid) || !ownedNames[name] {
			return fail(&id, CodeBadArgs)
		}
		got, code := mkdirImpl(parent, pid, name)
		if code == "" {
			if !validID(got) {
				return fail(&id, CodeIO)
			}
			return marshal(okResp{ID: id, OK: true, Result: mkdirResult{ID: got}})
		}
		switch code {
		case CodeBadArgs, CodeENOENT, CodeOwnerMismatch, CodeUnsupported, CodeUnprovable, CodeEEXIST:
			return fail(&id, code)
		default:
			return fail(&id, CodeIO)
		}
	case "openOwned", "createAdoptLock":
		args, ok := strictObject(rawArgs, map[string]bool{"target": true, "targetId": true, "jobId": true})
		if !ok || len(args) != 3 {
			return fail(&id, CodeBadArgs)
		}
		var target, targetID, jobID string
		if json.Unmarshal(args["target"], &target) != nil || json.Unmarshal(args["targetId"], &targetID) != nil || json.Unmarshal(args["jobId"], &jobID) != nil {
			return fail(&id, CodeBadArgs)
		}
		if !validPath(target) || !validNonzeroID(targetID) || !jobIDPattern.MatchString(jobID) {
			return fail(&id, CodeBadArgs)
		}
		var result any
		var code string
		if op == "openOwned" {
			code = openOwnedImpl(target, targetID, jobID)
			result = markerResult{Written: true}
		} else {
			var lockID string
			lockID, code = createAdoptLockImpl(target, targetID, jobID)
			if code == "" && !validNonzeroID(lockID) {
				code = CodeIO
			}
			result = adoptLockResult{LockID: lockID}
		}
		switch code {
		case "":
			return marshal(okResp{ID: id, OK: true, Result: result})
		case CodeBadArgs, CodeENOENT, CodeOwnerMismatch, CodeUnsupported, CodeUnprovable, CodeEEXIST:
			return fail(&id, code)
		default:
			return fail(&id, CodeIO)
		}
	case "readAdoptLock", "listTargetChildren":
		args, ok := strictObject(rawArgs, map[string]bool{"target": true, "targetId": true})
		if !ok || len(args) != 2 {
			return fail(&id, CodeBadArgs)
		}
		var target, targetID string
		if json.Unmarshal(args["target"], &target) != nil || json.Unmarshal(args["targetId"], &targetID) != nil ||
			!validPath(target) || !validNonzeroID(targetID) {
			return fail(&id, CodeBadArgs)
		}
		if op == "listTargetChildren" {
			return handleTargetChildren(id, target, targetID)
		}
		lockID, jobID, code := readAdoptLockImpl(target, targetID)
		switch code {
		case "":
			if !validNonzeroID(lockID) || !jobIDPattern.MatchString(jobID) {
				return fail(&id, CodeIO)
			}
			return marshal(okResp{ID: id, OK: true, Result: readAdoptLockResult{LockID: lockID, JobID: jobID}})
		case CodeBadArgs, CodeENOENT, CodeOwnerMismatch, CodeUnsupported, CodeUnprovable:
			return fail(&id, code)
		default:
			return fail(&id, CodeIO)
		}
	case "volumeInfo":
		if !hasArgs {
			return fail(&id, CodeBadArgs)
		}
		args, ok := strictObject(rawArgs, map[string]bool{"path": true})
		if !ok {
			return fail(&id, CodeBadArgs)
		}
		var p string
		if rp, has := args["path"]; !has || json.Unmarshal(rp, &p) != nil || !validPath(p) {
			return fail(&id, CodeBadArgs)
		}
		code := vol(p)
		if code == "" {
			return marshal(okResp{ID: id, OK: true, Result: volumeResult{Supported: true}})
		}
		switch code {
		case CodeENOENT, CodeUnsupported, CodeUnprovable:
			return fail(&id, code)
		default: // 모르는 값은 불명으로
			return fail(&id, CodeIO)
		}
	default:
		return fail(&id, CodeBadOp)
	}
}

func handleStartupEvidence(id int64, rawArgs []byte) []byte {
	args, ok := strictObject(rawArgs, map[string]bool{"phase": true, "parent": true, "parentId": true, "dirId": true})
	var req startupEvidenceRequest
	if !ok || json.Unmarshal(args["phase"], &req.phase) != nil ||
		json.Unmarshal(args["parent"], &req.parent) != nil || !validPath(req.parent) || filepath.Clean(req.parent) != req.parent ||
		json.Unmarshal(args["parentId"], &req.parentID) != nil || !validNonzeroID(req.parentID) {
		return fail(&id, CodeBadArgs)
	}
	switch req.phase {
	case "lookup":
		if len(args) != 3 {
			return fail(&id, CodeBadArgs)
		}
	case "observe":
		volume, _, _ := strings.Cut(req.parentID, ":")
		if len(args) != 4 || json.Unmarshal(args["dirId"], &req.dirID) != nil ||
			!validNonzeroID(req.dirID) || req.dirID == req.parentID || !strings.HasPrefix(req.dirID, volume+":") {
			return fail(&id, CodeBadArgs)
		}
	default:
		return fail(&id, CodeBadArgs)
	}
	result, code := readStartupEvidenceImpl(req)
	switch code {
	case "":
		switch proof := result.(type) {
		case startupEvidenceLookupResult:
			if req.phase != "lookup" || proof.Phase != req.phase {
				return fail(&id, CodeIO)
			}
		case startupEvidenceObserveResult:
			if req.phase != "observe" || proof.Phase != req.phase {
				return fail(&id, CodeIO)
			}
		default:
			return fail(&id, CodeIO)
		}
		reply := marshal(okResp{ID: id, OK: true, Result: result})
		if len(reply)+1 > startupEvidenceReplyCap {
			return fail(&id, CodeUnprovable)
		}
		return reply
	case CodeBadArgs, CodeUnsupported, CodeUnprovable, CodeOwnerMismatch:
		return fail(&id, code)
	default:
		return fail(&id, CodeIO)
	}
}

func handleTargetChildren(id int64, target, targetID string) []byte {
	entries, code := listTargetChildrenImpl(target, targetID)
	switch code {
	case "":
		volume := targetID[:strings.IndexByte(targetID, ':')]
		if !validTargetChildren(entries, volume) {
			return fail(&id, CodeUnprovable)
		}
		reply := marshal(okResp{ID: id, OK: true, Result: targetChildrenResult{Entries: entries}})
		if len(reply)+1 > maxTargetChildrenReply {
			return fail(&id, CodeUnprovable)
		}
		return reply
	case CodeBadArgs, CodeOwnerMismatch, CodeUnsupported, CodeUnprovable:
		return fail(&id, code)
	default:
		return fail(&id, CodeIO)
	}
}
