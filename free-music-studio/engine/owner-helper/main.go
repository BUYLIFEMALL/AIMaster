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

func runOwnerHelper(args []string, in io.Reader, out io.Writer, vol VolumeFunc) error {
	switch len(args) {
	case 0:
		return Serve(in, out, vol)
	case 1:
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
