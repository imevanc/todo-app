import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ErrorToast } from "./ErrorToast.tsx";

interface ToastValue {
  showError: (message: string) => void;
}

const ToastCtx = createContext<ToastValue | null>(null);

export function useToast(): ToastValue {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast must be used within a ToastProvider");
  return ctx;
}

const AUTO_DISMISS_MS = 5000;

// UI-only state (per architecture: never in TanStack Query). One toast at a time —
// a new error replaces the current one and resets the auto-dismiss timer. The `key`
// bumps on every showError so an identical consecutive message still remounts and
// re-announces via aria-live.
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; key: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextKey = useRef(0);

  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setToast(null);
  }, []);

  const showError = useCallback((message: string) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ message, key: nextKey.current++ });
    timer.current = setTimeout(() => setToast(null), AUTO_DISMISS_MS);
  }, []);

  // Clear any pending timer if the provider unmounts (no setState-after-unmount).
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <ToastCtx.Provider value={{ showError }}>
      {children}
      {toast ? <ErrorToast key={toast.key} message={toast.message} onClose={dismiss} /> : null}
    </ToastCtx.Provider>
  );
}
