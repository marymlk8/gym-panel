import React from "react";

export default function Field({ label, hint, error, required = false, children, className = "" }) {
  return (
    <div className={["space-y-2", className].join(" ")}>
      {label && (
        <label className="block text-sm font-bold text-text">
          {label}
          {required && <span className="mr-1 text-danger">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs font-medium text-danger">{error}</p>
      ) : hint ? (
        <p className="text-xs leading-5 text-text-muted">{hint}</p>
      ) : null}
    </div>
  );
}
