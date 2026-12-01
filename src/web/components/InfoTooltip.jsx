import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export default function InfoTooltip({ text }) {
    const [open, setOpen] = useState(false);
    const [coords, setCoords] = useState({ top: 0, left: 0, ready: false });
    const triggerRef = useRef(null);
    const tooltipRef = useRef(null);

    const updatePosition = () => {
        if (!triggerRef.current || !tooltipRef.current) return;

        const triggerRect = triggerRef.current.getBoundingClientRect();
        const tooltipRect = tooltipRef.current.getBoundingClientRect();
        const padding = 12;
        const gap = 8;

        // 버튼 중앙 기준으로 배치하되, 뷰포트 좌우 12px 여백 안쪽으로 강제 보정
        let left = triggerRect.left + triggerRect.width / 2 - tooltipRect.width / 2;
        const maxLeft = window.innerWidth - tooltipRect.width - padding;
        left = Math.max(padding, Math.min(left, maxLeft));

        // 기본은 버튼 위쪽 표시, 상단 공간이 부족하면 아래쪽으로 자동 전환
        let top = triggerRect.top - tooltipRect.height - gap;
        if (top < padding) {
            top = triggerRect.bottom + gap;
        }

        setCoords({ top, left, ready: true });
    };

    useLayoutEffect(() => {
        if (!open) {
            setCoords((prev) => ({ ...prev, ready: false }));
            return;
        }
        updatePosition();
    }, [open, text]);

    useEffect(() => {
        if (!open) return;

        const handleReposition = () => updatePosition();
        const handleOutsidePress = (e) => {
            if (
                triggerRef.current &&
                !triggerRef.current.contains(e.target) &&
                tooltipRef.current &&
                !tooltipRef.current.contains(e.target)
            ) {
                setOpen(false);
            }
        };

        window.addEventListener('resize', handleReposition);
        window.addEventListener('scroll', handleReposition, true);
        document.addEventListener('pointerdown', handleOutsidePress);

        return () => {
            window.removeEventListener('resize', handleReposition);
            window.removeEventListener('scroll', handleReposition, true);
            document.removeEventListener('pointerdown', handleOutsidePress);
        };
    }, [open]);

    if (!text) return null;

    return (
        <span
            ref={triggerRef}
            className="relative inline-flex items-center"
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
            onClick={(e) => {
                e.stopPropagation();
                setOpen((prev) => !prev);
            }}
        >
      <button
          type="button"
          aria-label="상세 정보 보기"
          className="inline-flex h-4 w-4 shrink-0 cursor-help items-center justify-center rounded-full border border-slate-500/60 bg-[#151824] text-[10px] font-bold text-slate-300 transition hover:border-slate-300 hover:text-white"
      >
        i
      </button>

            {open &&
                createPortal(
                    <span
                        ref={tooltipRef}
                        role="tooltip"
                        style={{
                            position: 'fixed',
                            top: `${coords.top}px`,
                            left: `${coords.left}px`,
                            visibility: coords.ready ? 'visible' : 'hidden',
                        }}
                        className="pointer-events-none z-50 w-max max-w-[calc(100vw-24px)] break-keep rounded-lg border border-[#3a425e] bg-[#10131d]/95 px-3 py-2 text-left text-xs font-normal leading-relaxed text-slate-100 shadow-2xl sm:max-w-[300px]"
                    >
            {text}
          </span>,
                    document.body
                )}
    </span>
    );
}