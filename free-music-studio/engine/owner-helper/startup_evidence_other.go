// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build !windows

package main

const startupEvidenceSupported = false

func readStartupEvidence(startupEvidenceRequest) (any, string) {
	return nil, CodeUnsupported
}
