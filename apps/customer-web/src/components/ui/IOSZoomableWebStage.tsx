'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

function rubberBand(overshoot: number, dimension: number, c = 0.55): number {
  const abs = Math.abs(overshoot);
  const sign = overshoot < 0 ? -1 : 1;
  return sign * ((1 - 1 / ((abs * c) / Math.max(1, dimension) + 1)) * dimension);
}

function clampWithRubberBand(val: number, min: number, max: number, dimension: number): number {
  if (val < min) return min + rubberBand(val - min, dimension);
  if (val > max) return max + rubberBand(val - max, dimension);
  return val;
}

function clampValue(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), max);
}

const CRITICALLY_DAMPED_EASE = 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)';

export interface ExternalZoomCommand {
  id: number;
  targetScale: number;
}

export interface IOSZoomableWebStageProps {
  src: string;
  alt: string;
  resetKey: string | number;
  externalZoomCommand?: ExternalZoomCommand | null;
  maxScale?: number;
  doubleClickScale?: number;
  onZoomChange?: (zoomed: boolean, scale: number) => void;
  onSingleClick?: () => void;
  className?: string;
  imgClassName?: string;
}

export const IOSZoomableWebStage: React.FC<IOSZoomableWebStageProps> = ({
  src,
  alt,
  resetKey,
  externalZoomCommand,
  maxScale = 4,
  doubleClickScale = 2.5,
  onZoomChange,
  onSingleClick,
  className = '',
  imgClassName = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const transformRef = useRef({ scale: 1, tx: 0, ty: 0 });
  const lastFocalRef = useRef({ x: 0, y: 0 });
  const naturalSizeRef = useRef({ width: 0, height: 0 });
  const isZoomedRef = useRef(false);
  const [isZoomedCursor, setIsZoomedCursor] = useState(false);
  const [isDraggingCursor, setIsDraggingCursor] = useState(false);

  const dragRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startTx: 0,
    startTy: 0,
    lastX: 0,
    lastY: 0,
    lastTime: 0,
    vx: 0,
    vy: 0,
    movedPx: 0,
  });

  const rafRef = useRef<number | null>(null);
  const wheelSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const singleClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const transitionClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastClickAtRef = useRef(0);

  const onZoomChangeRef = useRef(onZoomChange);
  onZoomChangeRef.current = onZoomChange;
  const onSingleClickRef = useRef(onSingleClick);
  onSingleClickRef.current = onSingleClick;

  const stopInertia = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const clearTimers = useCallback(() => {
    if (wheelSettleTimerRef.current !== null) {
      clearTimeout(wheelSettleTimerRef.current);
      wheelSettleTimerRef.current = null;
    }
    if (singleClickTimerRef.current !== null) {
      clearTimeout(singleClickTimerRef.current);
      singleClickTimerRef.current = null;
    }
    if (transitionClearTimerRef.current !== null) {
      clearTimeout(transitionClearTimerRef.current);
      transitionClearTimerRef.current = null;
    }
  }, []);

  const notifyZoom = useCallback((nextScale: number) => {
    const nextZoomed = nextScale > 1.05;
    if (nextZoomed !== isZoomedRef.current) {
      isZoomedRef.current = nextZoomed;
      setIsZoomedCursor(nextZoomed);
    }
    onZoomChangeRef.current?.(nextZoomed, nextScale);
  }, []);

  const getBounds = useCallback((scale: number) => {
    const container = containerRef.current;
    const img = imgRef.current;
    if (!container) return { maxX: 0, maxY: 0, width: 0, height: 0 };

    const rect = container.getBoundingClientRect();
    const cw = rect.width;
    const ch = rect.height;
    if (cw <= 0 || ch <= 0) return { maxX: 0, maxY: 0, width: cw, height: ch };

    let baseW = cw * 0.9;
    let baseH = ch * 0.8;

    const nw = naturalSizeRef.current.width || img?.naturalWidth || 0;
    const nh = naturalSizeRef.current.height || img?.naturalHeight || 0;
    const boxW = img ? img.clientWidth || cw : cw;
    const boxH = img ? img.clientHeight || ch : ch;

    if (nw > 0 && nh > 0 && boxW > 0 && boxH > 0) {
      const imgRatio = nw / nh;
      const boxRatio = boxW / boxH;
      if (imgRatio > boxRatio) {
        baseW = boxW;
        baseH = boxW / imgRatio;
      } else {
        baseH = boxH;
        baseW = boxH * imgRatio;
      }
    } else if (boxW > 0 && boxH > 0) {
      baseW = boxW;
      baseH = boxH;
    }

    const maxX = Math.max(0, (baseW * scale - cw) / 2);
    const maxY = Math.max(0, (baseH * scale - ch) / 2);
    return { maxX, maxY, width: cw, height: ch };
  }, []);

  const applyTransform = useCallback(
    (scale: number, tx: number, ty: number, animated: boolean) => {
      transformRef.current = { scale, tx, ty };
      const el = targetRef.current;
      if (!el) return;

      if (transitionClearTimerRef.current !== null) {
        clearTimeout(transitionClearTimerRef.current);
        transitionClearTimerRef.current = null;
      }

      if (animated) {
        el.style.transition = CRITICALLY_DAMPED_EASE;
        transitionClearTimerRef.current = setTimeout(() => {
          transitionClearTimerRef.current = null;
          if (targetRef.current) {
            targetRef.current.style.transition = 'none';
          }
        }, 340);
      } else {
        el.style.transition = 'none';
      }

      el.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
    },
    []
  );

  const settleWithinBounds = useCallback(
    (animated = true) => {
      const { scale, tx, ty } = transformRef.current;
      if (scale <= 1.05) {
        applyTransform(1, 0, 0, animated);
        notifyZoom(1);
        return;
      }
      const targetScale = clampValue(scale, 1, maxScale);
      const ratio = scale > maxScale ? targetScale / scale : 1;
      const { maxX, maxY } = getBounds(targetScale);
      const focalTx = lastFocalRef.current.x - (lastFocalRef.current.x - tx) * ratio;
      const focalTy = lastFocalRef.current.y - (lastFocalRef.current.y - ty) * ratio;
      const targetTx = clampValue(focalTx, -maxX, maxX);
      const targetTy = clampValue(focalTy, -maxY, maxY);
      applyTransform(targetScale, targetTx, targetTy, animated);
      notifyZoom(targetScale);
    },
    [applyTransform, getBounds, maxScale, notifyZoom]
  );

  // Reset cleanly on slide change
  useEffect(() => {
    stopInertia();
    clearTimers();
    dragRef.current.active = false;
    setIsDraggingCursor(false);
    naturalSizeRef.current = { width: 0, height: 0 };
    applyTransform(1, 0, 0, false);
    if (isZoomedRef.current) {
      notifyZoom(1);
    } else {
      isZoomedRef.current = false;
      setIsZoomedCursor(false);
    }
  }, [resetKey, src, applyTransform, clearTimers, notifyZoom, stopInertia]);

  // Handle external toolbar zoom button commands
  useEffect(() => {
    if (!externalZoomCommand) return;
    stopInertia();
    const target = clampValue(externalZoomCommand.targetScale, 1, maxScale);
    if (target <= 1.05) {
      applyTransform(1, 0, 0, true);
      notifyZoom(1);
    } else {
      const { maxX, maxY } = getBounds(target);
      const prevScale = transformRef.current.scale;
      const ratio = prevScale > 1 ? target / prevScale : 1;
      const nextTx = clampValue(transformRef.current.tx * ratio, -maxX, maxX);
      const nextTy = clampValue(transformRef.current.ty * ratio, -maxY, maxY);
      applyTransform(target, nextTx, nextTy, true);
      notifyZoom(target);
    }
  }, [externalZoomCommand, applyTransform, getBounds, maxScale, notifyZoom, stopInertia]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopInertia();
      clearTimers();
    };
  }, [stopInertia, clearTimers]);

  // Focal-point wheel & trackpad pinch zooming (non-passive)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      stopInertia();

      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const { scale: prevScale, tx: prevTx, ty: prevTy } = transformRef.current;
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.003));
      const rawScale = prevScale * factor;

      let nextScale = rawScale;
      if (rawScale > maxScale) {
        nextScale = maxScale + rubberBand(rawScale - maxScale, 1.0, 0.55);
      } else if (rawScale < 1) {
        nextScale = 1 + rubberBand(rawScale - 1, 0.3, 0.55);
      }

      const focalX = e.clientX - rect.left - rect.width / 2;
      const focalY = e.clientY - rect.top - rect.height / 2;
      lastFocalRef.current = { x: focalX, y: focalY };
      const ratio = nextScale / Math.max(0.01, prevScale);

      const rawTx = focalX - (focalX - prevTx) * ratio;
      const rawTy = focalY - (focalY - prevTy) * ratio;

      const { maxX, maxY } = getBounds(nextScale);
      const nextTx =
        nextScale <= 1
          ? 0
          : clampWithRubberBand(rawTx, -maxX, maxX, Math.max(80, rect.width * 0.25));
      const nextTy =
        nextScale <= 1
          ? 0
          : clampWithRubberBand(rawTy, -maxY, maxY, Math.max(80, rect.height * 0.25));

      applyTransform(nextScale, nextTx, nextTy, false);
      notifyZoom(nextScale);

      if (wheelSettleTimerRef.current !== null) {
        clearTimeout(wheelSettleTimerRef.current);
      }
      wheelSettleTimerRef.current = setTimeout(() => {
        wheelSettleTimerRef.current = null;
        settleWithinBounds(true);
      }, 140);
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [applyTransform, getBounds, maxScale, notifyZoom, settleWithinBounds, stopInertia]);

  const handleFocalToggleZoom = useCallback(
    (clientX: number, clientY: number) => {
      stopInertia();
      const container = containerRef.current;
      const { scale } = transformRef.current;

      if (scale > 1.08) {
        applyTransform(1, 0, 0, true);
        notifyZoom(1);
        return;
      }

      if (!container) {
        applyTransform(doubleClickScale, 0, 0, true);
        notifyZoom(doubleClickScale);
        return;
      }

      const rect = container.getBoundingClientRect();
      const tapX = clientX - rect.left - rect.width / 2;
      const tapY = clientY - rect.top - rect.height / 2;
      const { maxX, maxY } = getBounds(doubleClickScale);
      const targetTx = clampValue(-tapX * (doubleClickScale - 1), -maxX, maxX);
      const targetTy = clampValue(-tapY * (doubleClickScale - 1), -maxY, maxY);

      applyTransform(doubleClickScale, targetTx, targetTy, true);
      notifyZoom(doubleClickScale);
    },
    [applyTransform, doubleClickScale, getBounds, notifyZoom, stopInertia]
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      stopInertia();

      const now = performance.now();
      dragRef.current = {
        active: transformRef.current.scale > 1.02,
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startTx: transformRef.current.tx,
        startTy: transformRef.current.ty,
        lastX: e.clientX,
        lastY: e.clientY,
        lastTime: now,
        vx: 0,
        vy: 0,
        movedPx: 0,
      };

      if (dragRef.current.active) {
        setIsDraggingCursor(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture failures in headless/synthetic environments
        }
      }
    },
    [stopInertia]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (drag.pointerId !== e.pointerId) return;

      const dxTotal = e.clientX - drag.startX;
      const dyTotal = e.clientY - drag.startY;
      drag.movedPx = Math.max(drag.movedPx, Math.hypot(dxTotal, dyTotal));

      if (!drag.active) return;

      const now = performance.now();
      const dt = Math.max(4, now - drag.lastTime);
      drag.vx = (e.clientX - drag.lastX) / dt;
      drag.vy = (e.clientY - drag.lastY) / dt;
      drag.lastX = e.clientX;
      drag.lastY = e.clientY;
      drag.lastTime = now;

      const { scale } = transformRef.current;
      const { maxX, maxY, width, height } = getBounds(scale);
      const nextTx = clampWithRubberBand(
        drag.startTx + dxTotal,
        -maxX,
        maxX,
        Math.max(80, width * 0.28)
      );
      const nextTy = clampWithRubberBand(
        drag.startTy + dyTotal,
        -maxY,
        maxY,
        Math.max(80, height * 0.28)
      );

      applyTransform(scale, nextTx, nextTy, false);
    },
    [applyTransform, getBounds]
  );

  const startInertiaCoast = useCallback(
    (initialVx: number, initialVy: number) => {
      stopInertia();
      let vx = initialVx;
      let vy = initialVy;
      let lastFrame = performance.now();

      const step = (now: number) => {
        const dt = Math.min(32, Math.max(4, now - lastFrame));
        lastFrame = now;
        const decay = Math.pow(0.92, dt / 16.67);
        vx *= decay;
        vy *= decay;

        const { scale, tx, ty } = transformRef.current;
        const { maxX, maxY } = getBounds(scale);

        const nextTx = clampValue(tx + vx * dt, -maxX, maxX);
        const nextTy = clampValue(ty + vy * dt, -maxY, maxY);
        if (nextTx !== tx + vx * dt) vx = 0;
        if (nextTy !== ty + vy * dt) vy = 0;

        applyTransform(scale, nextTx, nextTy, false);

        if (Math.hypot(vx, vy) > 0.03) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          rafRef.current = null;
        }
      };

      rafRef.current = requestAnimationFrame(step);
    },
    [applyTransform, getBounds, stopInertia]
  );

  const handlePointerUpOrCancel = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (drag.pointerId !== e.pointerId) return;
      const wasActive = drag.active;
      const movedPx = drag.movedPx;
      const vx = drag.vx;
      const vy = drag.vy;

      drag.active = false;
      drag.pointerId = -1;
      setIsDraggingCursor(false);

      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }

      if (wasActive && movedPx >= 6) {
        const { scale, tx, ty } = transformRef.current;
        const { maxX, maxY } = getBounds(scale);
        if (tx < -maxX || tx > maxX || ty < -maxY || ty > maxY) {
          settleWithinBounds(true);
        } else if (Math.hypot(vx, vy) > 0.14) {
          startInertiaCoast(vx, vy);
        }
      }
    },
    [getBounds, settleWithinBounds, startInertiaCoast]
  );

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (dragRef.current.movedPx >= 6) return;

      const now = performance.now();
      if (now - lastClickAtRef.current < 240) {
        if (singleClickTimerRef.current !== null) {
          clearTimeout(singleClickTimerRef.current);
          singleClickTimerRef.current = null;
        }
        lastClickAtRef.current = 0;
        handleFocalToggleZoom(e.clientX, e.clientY);
        return;
      }

      lastClickAtRef.current = now;
      if (singleClickTimerRef.current !== null) {
        clearTimeout(singleClickTimerRef.current);
      }
      singleClickTimerRef.current = setTimeout(() => {
        singleClickTimerRef.current = null;
        onSingleClickRef.current?.();
      }, 240);
    },
    [handleFocalToggleZoom]
  );

  const cursorClass = isZoomedCursor
    ? isDraggingCursor
      ? 'cursor-grabbing'
      : 'cursor-grab'
    : 'cursor-zoom-in';

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUpOrCancel}
      onPointerCancel={handlePointerUpOrCancel}
      onClick={handleClick}
      className={`relative w-full h-full flex items-center justify-center overflow-hidden touch-none select-none ${cursorClass} ${className}`}
    >
      <div
        ref={targetRef}
        className="flex items-center justify-center will-change-transform origin-center"
      >
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          draggable={false}
          onLoad={(e) => {
            const img = e.currentTarget;
            naturalSizeRef.current = {
              width: img.naturalWidth,
              height: img.naturalHeight,
            };
          }}
          className={`max-w-[92vw] max-h-[82vh] object-contain rounded-xl shadow-[0_0_80px_rgba(0,0,0,0.9)] border border-white/10 pointer-events-none ${imgClassName}`}
        />
      </div>
    </div>
  );
};

export default IOSZoomableWebStage;
