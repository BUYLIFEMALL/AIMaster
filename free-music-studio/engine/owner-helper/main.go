// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
package main

import (
	"bufio"
	"bytes"
	"errors"
	"io"
	"os"
)

// Serve — 입력이 끝날 때까지 한 줄씩 처리. 너무 긴 줄은 끝까지 버리고 BAD_ARGS(id null) 한 줄만 응답한다.
func Serve(in io.Reader, out io.Writer, vol VolumeFunc) error {
	r := bufio.NewReaderSize(in, MaxLine+2)
	w := bufio.NewWriter(out)
	for {
		line, tooLong, eof, err := readLine(r)
		if err != nil {
			return err
		}
		if eof && line == nil && !tooLong {
			return w.Flush()
		}
		var resp []byte
		if tooLong {
			resp = fail(nil, CodeBadArgs)
		} else {
			resp = HandleLine(line, vol)
		}
		if _, err := w.Write(append(resp, '\n')); err != nil {
			return err
		}
		if err := w.Flush(); err != nil {
			return err
		}
		if eof {
			return nil
		}
	}
}

// readLine — 줄 하나(끝의 \r\n·\n 제거). MaxLine을 넘으면 tooLong=true로 줄 끝까지 소비한다.
func readLine(r *bufio.Reader) (line []byte, tooLong, eof bool, err error) {
	var buf []byte
	for {
		chunk, e := r.ReadSlice('\n')
		if !tooLong {
			buf = append(buf, chunk...)
			if len(bytes.TrimRight(buf, "\r\n")) > MaxLine {
				tooLong, buf = true, nil
			}
		}
		if e == bufio.ErrBufferFull {
			continue
		}
		if e == io.EOF {
			if !tooLong && len(buf) == 0 {
				return nil, false, true, nil
			}
			eof = true
		} else if e != nil {
			return nil, false, false, e
		}
		if tooLong {
			return nil, true, eof, nil
		}
		return bytes.TrimRight(buf, "\r\n"), false, eof, nil
	}
}

var errStartupSession = errors.New("startup owner session unavailable or unconfirmed")
var errOwnerLease = errors.New("owner lease session unavailable or unconfirmed")

// A session serves at most one lease. Only an explicit, bound release can
// mark it clean. This phase runs no writers. A clean release is only valid
// after all effects are settled. Other exits leave the record intact.
func serveOwnerLease(in io.Reader, out io.Writer) error {
	reader := bufio.NewReaderSize(in, MaxLine+2)
	var lease ownerLease
	defer func() {
		if lease != nil {
			lease.close()
		}
	}()
	for {
		line, err := reader.ReadSlice('\n')
		if err == io.EOF && len(line) == 0 && lease == nil {
			return nil
		}
		if err != nil || len(line) > MaxLine+1 {
			return errOwnerLease
		}
		req, code := parseOwnerLeaseRequest(line[:len(line)-1])
		var result any
		done := code != ""
		if code == "" {
			switch {
			case lease == nil && req.op == "version":
				result = ownerLeaseVersion()
			case lease == nil && (req.op == ownerLeaseAcquire || req.op == ownerLeaseRegister):
				lease, code = openOwnerLease(req)
				if code != "" {
					done = true
				} else {
					result = lease.proof()
				}
			case lease != nil && req.nonce == lease.proof().Nonce && req.op == ownerLeaseCheck && lease.owns():
				result = lease.proof()
			case lease != nil && req.nonce == lease.proof().Nonce && req.op == ownerLeaseRelease:
				done = true
				if req.outcome == "unknown" || !lease.releaseClean() {
					code = CodeNeedsCheck
				} else {
					result = ownerLeaseReleaseResult{State: "clean"}
				}
			default:
				code, done = CodeNeedsCheck, true
			}
		}
		if done && lease != nil {
			if !lease.close() {
				code = CodeNeedsCheck
			}
			lease = nil
		}
		var reply []byte
		if code == "" {
			reply = marshal(okResp{ID: *req.id, OK: true, Result: result})
		} else {
			reply = fail(req.id, code)
		}
		reply = append(reply, '\n')
		if n, err := out.Write(reply); err != nil || n != len(reply) {
			return errOwnerLease
		}
		if done {
			return nil
		}
	}
}

func runOwnerHelper(args []string, in io.Reader, out io.Writer, vol VolumeFunc) error {
	switch len(args) {
	case 0:
		return Serve(in, out, vol)
	case 1:
		if args[0] == ownerLeaseArg {
			return serveOwnerLease(in, out)
		}
		return runStartupOwnerMode(args[0], in, out)
	default:
		return errStartupSession
	}
}

func main() {
	if err := runOwnerHelper(os.Args[1:], os.Stdin, os.Stdout, queryVolume); err != nil {
		os.Exit(1) // 원문 오류 출력 0
	}
}
