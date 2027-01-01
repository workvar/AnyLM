// Stops a turn when this machine runs out of memory for the model.
import { effectiveMaxParallel, isOverKillLimit, createInFlightMonitor } from "../load-guard/guard";
import { systemRamUsedPercent } from "../load-guard/system-memory";

interface Limits {
  enabled: boolean;
  killPercent: number;
}

function createLoadProtection(limits: Limits, stopTurn: () => void) {
  let tripped = false;
  let warned = false;

  const sample = (): number | null => {
    if (!limits.enabled) return null;
    const percent = systemRamUsedPercent();
    if (percent == null && !warned) {
      warned = true;
      console.warn("[load-guard] system RAM sample failed; failing open");
    }
    return percent;
  };

  const trip = () => {
    tripped = true;
    stopTurn();
  };

  /** Sample now, and stop the turn when over the limit. */
  const check = (): boolean => {
    const over = isOverKillLimit(sample(), limits.killPercent);
    if (over) trip();
    return over;
  };

  const monitor = createInFlightMonitor({ ...limits, sample, onTrip: trip });

  /** How many agent steps may run at once in the next wave. */
  const beforeWave = (maxParallel: number) => {
    const overKill = check();
    return {
      maxParallel: effectiveMaxParallel(maxParallel, { enabled: limits.enabled, overKill }),
      softStop: overKill,
    };
  };

  return {
    check,
    beforeWave,
    start: monitor.start,
    stop: monitor.stop,
    /** Extra fields for chat:done when memory pressure ended the turn. */
    stopDetails: () =>
      tripped ? { stopReason: "memory" as const, killPercent: limits.killPercent } : {},
  };
}

type LoadProtection = ReturnType<typeof createLoadProtection>;

export { createLoadProtection };
export type { LoadProtection };
