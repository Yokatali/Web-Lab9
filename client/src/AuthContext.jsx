import { useEffect, useState } from "react";
import * as authApi from "./api/auth.js";
import { setAuthToken, setUnauthorizedHandler } from "./api/request.js";
import { AuthContext } from "./useAuth.js";

const STORAGE_KEY = "readingListSession";

function readSession() {
  try {
    const session = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (session && typeof session.token === "string" && session.user) {
      return { token: session.token, user: session.user };
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
  return null;
}

const initialSession = readSession();
setAuthToken(initialSession ? initialSession.token : null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(initialSession);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthToken(null);
      localStorage.removeItem(STORAGE_KEY);
      setSession(null);
      setSessionExpired(true);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  function saveSession(nextSession) {
    setAuthToken(nextSession ? nextSession.token : null);
    if (nextSession) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSession));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
    setSession(nextSession);
  }

  async function login(email, password) {
    const data = await authApi.login(email, password);
    saveSession({ token: data.token, user: data.user });
    setSessionExpired(false);
  }

  async function register(email, password) {
    await authApi.register(email, password);
    await login(email, password);
  }

  function logout() {
    saveSession(null);
    setSessionExpired(false);
  }

  const value = {
    user: session ? session.user : null,
    token: session ? session.token : null,
    login,
    register,
    logout,
    sessionExpired,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
