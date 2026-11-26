// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build !windows || !fmsownertest

package main

import "io"

func runStartupOwnerMode(string, io.Reader, io.Writer) error {
	return errStartupSession
}
