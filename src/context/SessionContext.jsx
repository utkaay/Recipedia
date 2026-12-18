import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
} from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { request } from "../api/request";

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [passwordReset, setPasswordReset] = useState(null);
  const [session, setSession] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const operationInProgress = useRef(false);
  const token = session && session.token;

  async function submitAccount(path, body) {
    if (operationInProgress.current) {
      throw new Error("Another account action is already in progress.");
    }
    operationInProgress.current = true;
    setIsSubmitting(true);
    try {
      const result = await request(path, { method: "POST", body });
      setSession(result);
    } finally {
      operationInProgress.current = false;
      setIsSubmitting(false);
    }
  }

  async function login(email, password) {
    await submitAccount("/auth/login", { email, password });
  }

  async function register(name, email, password) {
    await submitAccount("/auth/register", { name, email, password });
  }

  const authorizedRequest = useCallback(
    async function (path, options) {
      try {
        return await request(path, { ...options, token });
      } catch (error) {
        if (error.status === 401) {
          setSession(function (current) {
            if (!token || !current || current.token !== token) return current;
            return { expired: true };
          });
        }
        throw error;
      }
    },
    [token]
  );

  async function changePassword(resetToken, newPassword) {
    if (operationInProgress.current) {
      throw new Error("Another account action is already in progress.");
    }
    operationInProgress.current = true;
    setIsSubmitting(true);
    try {
      const updated = await authorizedRequest("/auth/password", {
        method: "PATCH",
        body: { resetToken, newPassword },
      });
      setSession(function (current) {
        if (!current || current.token !== token) return current;
        return updated;
      });
    } finally {
      operationInProgress.current = false;
      setIsSubmitting(false);
    }
  }

  async function deleteAccount(currentPassword) {
    if (operationInProgress.current)
      throw new Error("Please wait for the other account action.");
    operationInProgress.current = true;
    setIsSubmitting(true);
    try {
      await authorizedRequest("/auth/me", {
        method: "DELETE",
        body: { currentPassword },
      });
      try {
        await AsyncStorage.removeItem(
          "recipedia.theme.v1." + session.account.id
        );
      } catch {
        console.warn("Could not remove the saved theme.");
      }
      setSession({ deleted: true });
    } finally {
      operationInProgress.current = false;
      setIsSubmitting(false);
    }
  }

  function logout() {
    setSession(null);
  }

  return (
    <SessionContext.Provider
      value={{
        passwordReset,
        setPasswordReset,
        account: session && session.account,
        accountDeleted: Boolean(session && session.deleted),
        sessionExpired: Boolean(session && session.expired),
        token,
        isSubmitting,
        login,
        register,
        authorizedRequest,
        changePassword,
        deleteAccount,
        logout,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used inside SessionProvider.");
  }
  return context;
}
