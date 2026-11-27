// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.

//go:build !windows

package main

const ownerLeaseSupported = false

func openOwnerLease(ownerLeaseRequest) (ownerLease, string) {
	return nil, CodeUnprovable
}
