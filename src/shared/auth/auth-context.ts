import { createContext, useContext } from "react";

import type { SessionState } from "./session-bootstrap";

export interface AuthContextType extends SessionState {
  retry: () => void;
}

export const INITIAL_AUTH_STATE: SessionState = { user: null, loading: true, error: null };

export const AuthContext = createContext<AuthContextType>({
  ...INITIAL_AUTH_STATE,
  retry: () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}
