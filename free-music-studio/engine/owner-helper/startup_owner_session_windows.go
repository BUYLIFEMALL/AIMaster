// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build windows && fmsownertest

package main

import (
	"bufio"
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"io"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"syscall"
	"time"
	"unicode/utf8"
)

const (
	startupSessionVersionArg = "--startup-owner-session-version"
	startupSessionArg        = "--startup-owner-session-v1"
	startupSessionIdentity   = "{\"version\":\"r7\",\"feature\":\"startup-owner-session\",\"protocol\":1,\"maxFrameBytes\":2048}\n"
	startupSessionLimit      = 2048
	startupSessionRootEnv    = "FMS_DATA_OWNER_TESTROOT"
	startupSessionRootBase   = `D:\Tools\fms-owner-w1`
	startupSessionSettings   = `{"gen":4,"imageDir":"synthetic-images","modelsDir":"synthetic-models"}`
)

type startupSessionRequest struct {
	State      string `json:"state"`
	Request    string `json:"request"`
	Path       string `json:"path"`
	ParentID   string `json:"parentId"`
	DataID     string `json:"dataId"`
	SettingsID string `json:"settingsId"`
	LockID     string `json:"lockId"`
	Settings   string `json:"settings"`
	Clean      string `json:"clean"`
}

type startupSessionFrame struct {
	State   string `json:"state"`
	Request string `json:"request"`
	Nonce   string `json:"nonce"`
}

var startupSessionOpenKeys = map[string]bool{
	"state": true, "request": true, "path": true, "parentId": true, "dataId": true,
	"settingsId": true, "lockId": true, "settings": true, "clean": true,
}

var startupSessionFrameKeys = map[string]bool{"state": true, "request": true, "nonce": true}

func startupSessionDecode(raw []byte, keys map[string]bool, target any) bool {
	if len(raw) >= startupSessionLimit || !utf8.Valid(raw) || bytes.IndexByte(raw, '\r') >= 0 {
		return false
	}
	fields, ok := strictObject(raw, keys)
	return ok && len(fields) == len(keys) && json.Unmarshal(raw, target) == nil
}

func startupSessionWithinLimit(ctx context.Context) bool {
	deadline, limited := ctx.Deadline()
	return ctx.Err() == nil && limited && time.Now().Before(deadline)
}

func startupSessionRead(ctx context.Context, reader *bufio.Reader) []byte {
	if !startupSessionWithinLimit(ctx) {
		return nil
	}
	// Only the reader is used by the worker. A timed-out read grants no
	// authority and can never reach the handles. The child exits on failure.
	frame := make(chan []byte, 1)
	go func() {
		line, err := reader.ReadSlice('\n')
		if err != nil || len(line) > startupSessionLimit {
			frame <- nil
			return
		}
		frame <- line[:len(line)-1]
	}()
	select {
	case raw := <-frame:
		if startupSessionWithinLimit(ctx) {
			return raw
		}
	case <-ctx.Done():
	}
	return nil
}

func startupSessionWrite(out io.Writer, frame []byte) bool {
	if len(frame) > startupSessionLimit {
		return false
	}
	n, err := out.Write(frame)
	return err == nil && n == len(frame)
}

func startupSessionSend(out io.Writer, frame startupSessionFrame) bool {
	raw, err := json.Marshal(frame)
	return err == nil && startupSessionWrite(out, append(raw, '\n'))
}

func startupSessionValidToken(token string) bool {
	if len(token) != 32 || token != strings.ToLower(token) {
		return false
	}
	_, err := hex.DecodeString(token)
	return err == nil
}

func startupSessionRootAllowed(root string) bool {
	name := filepath.Base(root)
	const prefix = "lock-fms-owner-"
	return filepath.Dir(root) == startupSessionRootBase && filepath.Clean(root) == root &&
		strings.HasPrefix(name, prefix) && startupSessionValidToken(strings.TrimPrefix(name, prefix))
}

func (r startupSessionRequest) valid(root string) bool {
	parent := filepath.Dir(r.Path)
	if r.State != "open" || !startupSessionValidToken(r.Request) || filepath.Clean(r.Path) != r.Path ||
		filepath.Base(r.Path) != startupEvidenceLeaf || filepath.Join(parent, startupEvidenceLeaf) != r.Path ||
		filepath.Dir(parent) != root || !strings.HasPrefix(filepath.Base(parent), "case-lock-") ||
		r.Settings != startupSessionSettings || !cleanDataOwnerRecord([]byte(r.Clean), r.DataID) {
		return false
	}
	volume, _, _ := strings.Cut(r.DataID, ":")
	seen := make(map[string]bool, 4)
	for _, id := range []string{r.ParentID, r.DataID, r.SettingsID, r.LockID} {
		if !validNonzeroID(id) || !strings.HasPrefix(id, volume+":") || seen[id] {
			return false
		}
		seen[id] = true
	}
	return true
}

type startupSessionOwner interface {
	nonce() string
	verified() bool
	close() bool
}

type startupSessionHandles struct {
	req      startupSessionRequest
	owner    *dataOwnerLock
	settings syscall.Handle
}

func (h *startupSessionHandles) nonce() string { return h.owner.run }

func (h *startupSessionHandles) close() bool {
	settingsClosed := h.settings == 0 || syscall.CloseHandle(h.settings) == nil
	h.settings = 0
	return h.owner.close() && settingsClosed
}

func (h *startupSessionHandles) evidenceMatches() bool {
	r := h.req
	dirs := h.owner.dirs
	if len(dirs) < 2 || h.settings == 0 {
		return false
	}
	data := dirs[len(dirs)-1]
	volume, _, _ := strings.Cut(r.DataID, ":")
	want := []targetChild{
		{Name: dataOwnerFile, Kind: "file", ID: r.LockID},
		{Name: startupEvidenceSettings, Kind: "file", ID: r.SettingsID},
	}
	if _, err := syscall.Seek(h.settings, 0, 0); err != nil {
		return false
	}
	settings, ok := startupEvidenceReadFile(h.settings, r.Path, r.DataID, want[1], len(r.Settings))
	if !ok || !bytes.Equal(settings.Base64, []byte(r.Settings)) ||
		verifyDirectory(data, r.Path, r.DataID) != "" ||
		verifyDirectory(dirs[len(dirs)-2], filepath.Dir(r.Path), r.ParentID) != "" {
		return false
	}
	entries, code := scanTargetChildren(data, volume)
	return code == "" && slices.Equal(entries, want)
}

func (h *startupSessionHandles) verified() bool {
	return h.evidenceMatches() && h.owner.owns()
}

// Open an existing clean record and check it on the very handle which would
// arm it. Every directory is opened relative to the already pinned parent.
func openStartupSession(ctx context.Context, req startupSessionRequest) (startupSessionOwner, bool) {
	dirs, ok := openDataOwnerDirs(req.Path, req.DataID)
	if !ok {
		return nil, false
	}
	h := &startupSessionHandles{req: req, owner: &dataOwnerLock{
		dirs: dirs, path: req.Path, dirID: req.DataID, fileID: req.LockID,
	}}
	keep := false
	defer func() {
		if !keep {
			h.close()
		}
	}()
	if len(dirs) < 2 {
		return nil, false
	}
	data := dirs[len(dirs)-1]
	lock, disposition, status, code := openRelativeChild(data, dataOwnerFile,
		syscall.GENERIC_READ|syscall.GENERIC_WRITE, 0, ntFileNonDirectoryFile, ntFileOpen)
	if status != 0 || code != "" {
		return nil, false
	}
	h.owner.file = lock
	if disposition != ntFileOpened || syscall.SetHandleInformation(lock, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		return nil, false
	}
	settings, disposition, status, code := openRelativeChild(data, startupEvidenceSettings,
		fileReadData|fileReadAttributes|synchronize, syscall.FILE_SHARE_READ, ntFileNonDirectoryFile, ntFileOpen)
	if status != 0 || code != "" {
		return nil, false
	}
	h.settings = settings
	if disposition != ntFileOpened || syscall.SetHandleInformation(settings, syscall.HANDLE_FLAG_INHERIT, 0) != nil {
		return nil, false
	}
	var token [16]byte
	if _, err := rand.Read(token[:]); err != nil {
		return nil, false
	}
	h.owner.run = hex.EncodeToString(token[:])
	clean, ok := h.owner.read()
	if !ok || !bytes.Equal(clean, []byte(req.Clean)) || !h.evidenceMatches() || !startupSessionWithinLimit(ctx) {
		return nil, false
	}
	if !h.owner.writeState("armed") || !h.owner.owns() {
		return nil, true
	}
	keep = true
	return h, true
}

type startupSessionResult struct {
	phase   string
	effects int
}

func serveStartupOwnerSession(ctx context.Context, in io.Reader, out io.Writer, root string,
	open func(context.Context, startupSessionRequest) (startupSessionOwner, bool),
) (result startupSessionResult, err error) {
	result.phase = "pre-arm-held"
	if !startupSessionRootAllowed(root) {
		return result, errStartupSession
	}
	reader := bufio.NewReaderSize(in, startupSessionLimit+1)
	var req startupSessionRequest
	if !startupSessionDecode(startupSessionRead(ctx, reader), startupSessionOpenKeys, &req) ||
		!req.valid(root) || !startupSessionWithinLimit(ctx) {
		return result, errStartupSession
	}

	owner, attemptedArm := open(ctx, req)
	if owner == nil {
		if attemptedArm {
			result.phase = "arm-unknown"
		}
		return result, errStartupSession
	}
	defer func() {
		if owner != nil && !owner.close() {
			err = errStartupSession
		}
	}()
	result.phase = "armed-held"
	token := owner.nonce()
	if !startupSessionValidToken(token) || !owner.verified() || !startupSessionWithinLimit(ctx) ||
		!startupSessionSend(out, startupSessionFrame{State: "ready", Request: req.Request, Nonce: token}) {
		return result, errStartupSession
	}

	var next startupSessionFrame
	if !startupSessionDecode(startupSessionRead(ctx, reader), startupSessionFrameKeys, &next) ||
		next != (startupSessionFrame{State: "continue", Request: req.Request, Nonce: token}) ||
		!owner.verified() || !startupSessionWithinLimit(ctx) {
		return result, errStartupSession
	}
	result.phase = "effect"
	result.effects++
	closed := owner.close()
	owner = nil
	if !closed || !startupSessionWithinLimit(ctx) ||
		!startupSessionSend(out, startupSessionFrame{State: "final", Request: req.Request, Nonce: token}) {
		return result, errStartupSession
	}
	return result, nil
}

func runStartupOwnerMode(arg string, in io.Reader, out io.Writer) error {
	switch arg {
	case startupSessionVersionArg:
		if startupSessionWrite(out, []byte(startupSessionIdentity)) {
			return nil
		}
	case startupSessionArg:
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_, err := serveStartupOwnerSession(ctx, in, out, os.Getenv(startupSessionRootEnv), openStartupSession)
		return err
	}
	return errStartupSession
}
