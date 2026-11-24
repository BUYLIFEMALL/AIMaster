"use client";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { ZOOM_IDENTITY, panBy, toggleAt, wheelFactor, zoomAt, zoomKey, type ZoomView } from "@/lib/zoomView";

/** 결과 크게 보기 — 휠 확대(마우스 위치 기준)·끌어 이동·두 번 눌러 2배/원래·키보드(+ - 0 Esc). 바깥을 누르면 닫힌다 */
export function ZoomViewer({ src, onClose }: { src: string; onClose: () => void }) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [view, setView] = useState<ZoomView>(ZOOM_IDENTITY);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);

  // 그림 원래 자리(확대 전) 왼쪽 위 기준 좌표 — 지금 화면 위치에서 이동량을 빼 구한다
  const local = (clientX: number, clientY: number, v: ZoomView) => {
    const r = imgRef.current?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0 };
    return { x: clientX - (r.left - v.x), y: clientY - (r.top - v.y) };
  };

  // 휠은 화면 스크롤을 막아야 해서 passive:false로 직접 건다
  useEffect(() => {
    const el = imgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setView((v) => { const p = local(e.clientX, e.clientY, v); return zoomAt(v, p.x, p.y, wheelFactor(e.deltaY)); });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = zoomKey(e.key);
      if (!k) return;
      e.preventDefault();
      if (k === "close") { onClose(); return; }
      if (k === "reset") { setView(ZOOM_IDENTITY); return; }
      const r = imgRef.current?.getBoundingClientRect();
      // 키 확대는 그림 원래 자리의 가운데 기준
      setView((v) => zoomAt(v, r ? r.width / v.s / 2 : 0, r ? r.height / v.s / 2 : 0, k === "in" ? 1.25 : 0.8));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const zoomed = view.s > 1;
  return (
    <div className="bc-zoom" role="dialog" aria-modal="true" aria-label="확대 보기" onClick={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={src}
        alt="확대 보기"
        draggable={false}
        style={{
          transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})`,
          transformOrigin: "0 0",
          cursor: zoomed ? (dragging ? "grabbing" : "grab") : "zoom-in",
          touchAction: zoomed ? "none" : "auto",
          transition: dragging ? "none" : "transform .08s ease-out",
        }}
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => { e.stopPropagation(); setView((v) => { const p = local(e.clientX, e.clientY, v); return toggleAt(v, p.x, p.y); }); }}
        onPointerDown={(e) => {
          if (!zoomed) return;
          e.stopPropagation();
          (e.target as Element).setPointerCapture(e.pointerId);
          drag.current = { x: e.clientX, y: e.clientY, moved: false };
          setDragging(true);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.x, dy = e.clientY - d.y;
          if (Math.abs(dx) + Math.abs(dy) > 0) d.moved = true;
          d.x = e.clientX; d.y = e.clientY;
          setView((v) => panBy(v, dx, dy));
        }}
        onPointerUp={() => { drag.current = null; setDragging(false); }}
        onPointerCancel={() => { drag.current = null; setDragging(false); }}
      />
      <button type="button" aria-label="닫기" onClick={onClose}><X size={20} /></button>
      <small className="bc-zoom-tip" onClick={(e) => e.stopPropagation()}>
        {zoomed ? `${Math.round(view.s * 100)}% · 끌어서 이동 · 두 번 눌러 원래대로 · 0 키` : "휠로 확대 · 두 번 눌러 2배 · + − 키"}
      </small>
    </div>
  );
}
