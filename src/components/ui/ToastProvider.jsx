"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

const ToastContext = createContext(null);
const listeners = new Set();
let nextId = 1;

export const toast = {
  success(message) { listeners.forEach(fn => fn({ id: nextId++, type: "success", message })); },
  error(message) { listeners.forEach(fn => fn({ id: nextId++, type: "error", message })); },
  info(message) { listeners.forEach(fn => fn({ id: nextId++, type: "info", message })); },
};

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside ToastProvider");
  return value;
}

export default function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    const listener = item => {
      setItems(current => [...current, item]);
      setTimeout(() => setItems(current => current.filter(x => x.id !== item.id)), 3500);
    };
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, []);
  const value = useMemo(() => ({ dismiss: id => setItems(current => current.filter(x => x.id !== id)) }), []);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div dir="rtl" className="pointer-events-none fixed inset-x-4 bottom-5 z-[100] flex flex-col items-end gap-3 sm:left-auto sm:right-5 sm:w-[360px]">
        {items.map(item => (
          <div key={item.id} className={`pointer-events-auto w-full rounded-2xl border bg-[var(--surface)] px-4 py-3 text-sm font-bold shadow-xl ${item.type === "success" ? "border-success-200 text-success-700" : item.type === "error" ? "border-danger-200 text-danger-700" : "border-neutral-200 text-neutral-700"}`}>
            {item.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
