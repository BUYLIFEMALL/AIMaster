// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
package main

import "testing"

func TestClassifyWindows(t *testing.T) {
	cases := []struct {
		dt   uint32
		fs   string
		want string
	}{
		{driveFixed, "NTFS", ""},
		{driveFixed, "ntfs", ""},
		{driveFixed, "ReFS", ""},
		{driveFixed, "FAT32", CodeUnsupported},
		{driveFixed, "exFAT", CodeUnsupported},
		{driveFixed, "", CodeUnsupported},
		{driveFixed, "NTFS ", CodeUnsupported},
		{driveRemovable, "NTFS", CodeUnsupported},
		{driveRemovable, "exFAT", CodeUnsupported},
		{driveRemote, "NTFS", CodeUnsupported},
		{driveCDROM, "UDF", CodeUnsupported},
		{driveRAMDisk, "NTFS", CodeUnsupported},
		{99, "NTFS", CodeUnsupported},
		{driveUnknown, "NTFS", CodeIO},
		{driveNoRootDir, "NTFS", CodeIO},
	}
	for _, c := range cases {
		if got := classifyWindows(c.dt, c.fs); got != c.want {
			t.Fatalf("(%d,%q) → %q, 기대 %q", c.dt, c.fs, got, c.want)
		}
	}
}
