import NumberFlow, { NumberFlowGroup } from "@number-flow/react";

import { cn } from "@/shared/lib";

import { formatElapsedDuration } from "../model/workout-duration";

interface WorkoutDurationDisplayProps {
  seconds: number;
  className?: string;
  ariaLabel?: string;
}

export function WorkoutDurationDisplay({
  seconds,
  className,
  ariaLabel,
}: WorkoutDurationDisplayProps) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainingSeconds = safeSeconds % 60;

  return (
    <NumberFlowGroup>
      <span
        className={cn("inline-flex items-baseline font-medium tabular-nums", className)}
        aria-label={ariaLabel ?? formatElapsedDuration(safeSeconds)}
      >
        {hours > 0 && <NumberFlow trend={1} value={hours} />}
        <NumberFlow
          prefix={hours > 0 ? ":" : ""}
          trend={1}
          value={minutes}
          digits={{ 1: { max: hours > 0 ? 5 : 9 } }}
          format={{ minimumIntegerDigits: 2 }}
        />
        <NumberFlow
          prefix=":"
          trend={1}
          value={remainingSeconds}
          digits={{ 1: { max: 5 } }}
          format={{ minimumIntegerDigits: 2 }}
        />
      </span>
    </NumberFlowGroup>
  );
}
