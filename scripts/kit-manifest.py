"""배포 키트 압축의 검수 목록(SHA-256·파일별 크기·CRC32)을 UTF-8 파일로 쓴다 (2026-11-20, Master 검수 보완).

압축은 읽기만 한다. 파일 이름은 zipfile 이 UTF-8 플래그대로 풀어 준 그대로 적으므로 한글 이름(패키지설치마법사.cmd 등)도 깨지지 않는다.
사용: python scripts/kit-manifest.py <출력.txt> <압축1.zip> [압축2.zip ...]
"""
import hashlib
import io
import os
import sys
import zipfile


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    if len(sys.argv) < 3:
        sys.exit("사용: python scripts/kit-manifest.py <출력.txt> <압축.zip>...")
    out, zips = sys.argv[1], sys.argv[2:]
    lines = ["# 배포 키트 검수 목록 (UTF-8) — 압축별 SHA-256, 무결성 시험, 파일별 「CRC32 크기 경로」(경로는 압축 맨 위 폴더 아래 기준)"]
    for z in zips:
        name = os.path.basename(z)
        top = name[:-4] + "/"
        lines += ["", f"## {name}", f"SHA-256 {sha256(z)}"]
        with zipfile.ZipFile(z) as zf:
            bad = zf.testzip()
            infos = sorted(zf.infolist(), key=lambda i: i.filename)
            lines.append("무결성: " + ("오류 없음" if bad is None else f"오류 — {bad}"))
            lines.append(f"파일 수: {sum(1 for i in infos if not i.is_dir())}")
            for i in infos:
                if i.is_dir():
                    continue
                rel = i.filename[len(top):] if i.filename.startswith(top) else i.filename
                lines.append(f"{i.CRC:08x} {i.file_size} {rel}")
    with io.open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")
    print(f"OK {out} ({len(zips)}개 압축)")


if __name__ == "__main__":
    main()
