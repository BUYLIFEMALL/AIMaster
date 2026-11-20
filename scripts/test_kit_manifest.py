"""scripts/kit-manifest.py 회귀 시험 (2026-11-20, Master 검수 보완).

임시 폴더에 압축을 새로 만들어 시험한다 — 출고한 키트 압축·목록은 건드리지 않는다.
실행: python -m unittest scripts/test_kit_manifest.py
"""
import io
import os
import subprocess
import sys
import tempfile
import unittest
import zipfile

TOOL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "kit-manifest.py")
KOREAN = "패키지설치마법사.cmd"


def run(out, *zips):
    r = subprocess.run([sys.executable, TOOL, out, *zips], capture_output=True)
    text = ""
    if os.path.exists(out):
        with io.open(out, encoding="utf-8") as f:
            text = f.read()
    return r.returncode, text


def make_zip(path):
    top = os.path.basename(path)[:-4]
    with zipfile.ZipFile(path, "w", zipfile.ZIP_STORED) as z:
        z.writestr(f"{top}/prog/{KOREAN}", "@echo off\r\n")
        z.writestr(f"{top}/prog/KIT/data.txt", "A" * 200)


def corrupt_crc(src, dst):
    """저장 방식(압축 안 함) 데이터의 한 바이트를 바꿔 CRC만 틀리게 만든다(목차는 그대로)."""
    with open(src, "rb") as f:
        data = bytearray(f.read())
    i = data.find(b"A" * 50)
    data[i] = ord("B")
    with open(dst, "wb") as f:
        f.write(bytes(data))


class KitManifestTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.d = self.tmp.name
        self.good = os.path.join(self.d, "Good_Kit_v1.01.zip")
        make_zip(self.good)
        self.bad = os.path.join(self.d, "Bad_Kit_v1.01.zip")
        corrupt_crc(self.good, self.bad)
        self.out = os.path.join(self.d, "manifest.txt")

    def tearDown(self):
        self.tmp.cleanup()

    def test_normal_ok_and_korean_name(self):
        code, text = run(self.out, self.good)
        self.assertEqual(code, 0)
        self.assertIn("무결성: 오류 없음", text)
        self.assertIn(f"prog/{KOREAN}", text)

    def test_crc_corrupt_fails_but_writes_list(self):
        code, text = run(self.out, self.bad)
        self.assertEqual(code, 1)
        self.assertIn("무결성: 오류", text)
        self.assertNotIn("무결성: 오류 없음", text)

    def test_not_a_zip_fails(self):
        p = os.path.join(self.d, "Fake_Kit_v1.01.zip")
        with open(p, "wb") as f:
            f.write(b"not a zip")
        code, text = run(self.out, p)
        self.assertEqual(code, 1)
        self.assertIn("열 수 없음", text)

    def test_missing_file_fails(self):
        code, text = run(self.out, os.path.join(self.d, "Missing_Kit_v1.01.zip"))
        self.assertEqual(code, 1)
        self.assertIn("열 수 없음", text)

    def test_mixed_keeps_good_section(self):
        code, text = run(self.out, self.good, self.bad)
        self.assertEqual(code, 1)
        self.assertIn("## Good_Kit_v1.01.zip", text)
        self.assertIn("무결성: 오류 없음", text)
        self.assertIn("## Bad_Kit_v1.01.zip", text)


if __name__ == "__main__":
    unittest.main()
