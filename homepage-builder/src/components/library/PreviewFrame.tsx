"use client";
import { useState } from "react";
import { Monitor, Smartphone, Tablet } from "lucide-react";

const DEVICES = [
  { key: "pc", label: "PC", width: "100%", Icon: Monitor },
  { key: "tablet", label: "태블릿", width: "820px", Icon: Tablet },
  { key: "mobile", label: "휴대폰", width: "390px", Icon: Smartphone },
] as const;

/** 블록·템플릿 미리보기. 블록 코드는 별도 문서로 열고, 스크립트만 허용한 iframe 안에서 돌린다(로그인 정보와 분리). */
export function PreviewFrame({ src, title, height = 760 }: { src: string; title: string; height?: number }) {
  const [device, setDevice] = useState<(typeof DEVICES)[number]["key"]>("pc");
  const width = DEVICES.find((d) => d.key === device)!.width;
  return (
    <div className="preview">
      <div className="device-bar" role="group" aria-label="화면 크기">
        {DEVICES.map(({ key, label, Icon }) => (
          <button key={key} aria-pressed={device === key} onClick={() => setDevice(key)}><Icon size={16} />{label}</button>
        ))}
        <a className="subtle-link" href={src} target="_blank" rel="noopener">새 탭에서 크게 보기 ↗</a>
      </div>
      <div className="preview-stage">
        <iframe title={title} src={src} sandbox="allow-scripts" style={{ width, height }} />
      </div>
    </div>
  );
}
