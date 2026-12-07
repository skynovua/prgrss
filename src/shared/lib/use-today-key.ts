import { useEffect, useState } from "react";

import { toDateKey } from "./calendar";

export function useTodayKey() {
  const [todayKey, setTodayKey] = useState(() => toDateKey(new Date()));

  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === "hidden") return;
      const next = toDateKey(new Date());
      setTodayKey((current) => (current === next ? current : next));
    };

    window.addEventListener("focus", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      window.removeEventListener("focus", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return todayKey;
}
