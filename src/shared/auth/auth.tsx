import { useCallback, useEffect, useMemo, useState } from "react";

import { supabase } from "@/shared/api";

import { AuthContext, INITIAL_AUTH_STATE } from "./auth-context";
import { type SessionState, subscribeToSession } from "./session-bootstrap";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionState>(INITIAL_AUTH_STATE);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    return subscribeToSession(supabase.auth, setState);
  }, [attempt]);

  const retry = useCallback(() => {
    setState(INITIAL_AUTH_STATE);
    setAttempt((value) => value + 1);
  }, []);

  const value = useMemo(() => ({ ...state, retry }), [state, retry]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
