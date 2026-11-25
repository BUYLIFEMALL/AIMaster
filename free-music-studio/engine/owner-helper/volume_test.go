// Copyright BUYLIFE. All rights reserved. 무단 분석·복제·재사용 금지 — ../NOTICE 참고.
package main

import "testing"

func TestClassifyDarwin(t *testing.T) {
	cases := []struct {
		fs    string
		flags uint32
		want  string
	}{
		{"apfs", darwinMntLocal, ""},
		{"apfs", darwinMntLocal | 0x4000, ""},
		{"apfs", darwinMntLocal | darwinMntRdonly, CodeUnsupported},
		{"apfs", 0, CodeUnsupported},
		{"APFS", darwinMntLocal, CodeUnsupported},
		{"hfs", darwinMntLocal, CodeUnsupported},
		{"smbfs", 0, CodeUnsupported},
		{"afpfs", 0, CodeUnsupported},
		{"nfs", 0, CodeUnsupported},
		{"macfuse", darwinMntLocal, CodeUnsupported},
		{"msdos", darwinMntLocal, CodeUnsupported},
		{"exfat", darwinMntLocal, CodeUnsupported},
		{"", darwinMntLocal, CodeUnsupported},
	}
	for _, c := range cases {
		if got := classifyDarwin(c.fs, c.flags); got != c.want {
			t.Fatalf("(%q,%#x) → %q, 기대 %q", c.fs, c.flags, got, c.want)
		}
	}
	synced := map[string]bool{
		"/Users/a/Library/CloudStorage/GoogleDrive-x/Models":      true,
		"/Users/a/Library/CloudStorage":                           true,
		"/Users/a/library/mobile documents/com~apple~CloudDocs/M": true,
		"/Users/a/Library/Application Support/AIMaster/Models":    false,
		"/private/var/folders/xy/T/fms-owner-r0/case":             false,
		"/Users/a/CloudStorageModels":                             false,
	}
	for p, want := range synced {
		if darwinSyncedPath(p) != want {
			t.Fatalf("동기화 폴더 판정 %q → %v", p, !want)
		}
	}
}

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
