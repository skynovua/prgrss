import { Sparkles, Star } from "lucide-react";
import { useRef, useState } from "react";

import type { Achievement } from "@/entities/achievement";
import { cn } from "@/shared/lib";

import { RewardEmblem } from "./reward-emblem";

const RESTING_TRANSFORM = "perspective(600px) rotateX(0deg) rotateY(0deg)";

export function InteractiveReward({
  family,
  tier,
  isNew,
}: {
  family: string;
  tier?: Achievement["tier"];
  isNew: boolean;
}) {
  const [replay, setReplay] = useState(0);
  const [dragging, setDragging] = useState(false);
  const tiltRef = useRef<HTMLSpanElement>(null);
  const pointer = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  const resetTilt = () => {
    if (tiltRef.current) {
      tiltRef.current.style.transform = RESTING_TRANSFORM;
    }
  };

  const artwork = (animate: boolean) => (
    <span className="relative flex size-44 items-center justify-center" aria-hidden="true">
      <span className="border-border absolute inset-1 rounded-full border border-dashed" />
      <span className="bg-muted/70 absolute inset-5 rounded-full" />
      {animate && (
        <>
          <Sparkles className="text-primary motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in motion-safe:fill-mode-both absolute top-3 right-4 size-5 motion-safe:delay-300 motion-safe:duration-500" />
          <Star className="text-primary motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in motion-safe:fill-mode-both absolute bottom-5 left-3 size-3 fill-current motion-safe:delay-500 motion-safe:duration-500" />
          <span className="bg-primary motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in motion-safe:fill-mode-both absolute top-8 left-5 size-1.5 rounded-full motion-safe:delay-200 motion-safe:duration-500" />
        </>
      )}
      <RewardEmblem family={family} tier={tier} size="large" celebrate={animate} />
    </span>
  );

  if (!tier) return artwork(false);

  return (
    <>
      <button
        type="button"
        className="focus-visible:ring-ring touch-none rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-4 motion-reduce:hidden"
        aria-label="Відтворити анімацію нагороди"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          pointer.current = { x: event.clientX, y: event.clientY, moved: false };
          suppressClick.current = false;
          setDragging(true);
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!pointer.current || !tiltRef.current) return;
          const dx = event.clientX - pointer.current.x;
          const dy = event.clientY - pointer.current.y;
          if (Math.hypot(dx, dy) > 5) pointer.current.moved = true;
          const rotateX = Math.max(-22, Math.min(22, -dy / 3));
          const rotateY = Math.max(-22, Math.min(22, dx / 3));
          tiltRef.current.style.transform = `perspective(600px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
        }}
        onPointerUp={() => {
          suppressClick.current = pointer.current?.moved ?? false;
          pointer.current = null;
          setDragging(false);
          resetTilt();
        }}
        onPointerCancel={() => {
          pointer.current = null;
          setDragging(false);
          resetTilt();
        }}
        onClick={(event) => {
          if (event.detail !== 0 && suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          suppressClick.current = false;
          setReplay((count) => count + 1);
        }}
      >
        <span
          ref={tiltRef}
          className={cn("block", !dragging && "transition-transform duration-500 ease-out")}
          style={{ transform: RESTING_TRANSFORM }}
        >
          <span key={replay} className="block">
            {artwork(isNew || replay > 0)}
          </span>
        </span>
      </button>
      <span className="hidden motion-reduce:block">{artwork(false)}</span>
      <p className="text-muted-foreground text-xs motion-reduce:hidden">
        Перетягни, щоб повернути · натисни, щоб оживити
      </p>
    </>
  );
}
