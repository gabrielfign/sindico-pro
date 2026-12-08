"use client";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  danger = false,
  busy = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-navy/40 backdrop-blur-[2px]"
        aria-label={cancelLabel}
        onClick={busy ? undefined : onCancel}
      />
      <div className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-card border border-bg-soft p-5 sm:p-6">
        <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-brand-600">
          Confirmar
        </p>
        <h2
          id="confirm-dialog-title"
          className="text-lg font-bold text-navy tracking-tight mt-1"
        >
          {title}
        </h2>
        {description && (
          <p className="text-sm text-text-soft mt-2">{description}</p>
        )}
        {error && <p className="text-sm text-critical mt-3">{error}</p>}
        <div className="flex items-center justify-end gap-2 mt-5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-sm font-medium text-text-soft hover:bg-bg-soft transition-colors disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`px-4 py-2 rounded-xl text-sm font-medium text-white shadow-brand transition-colors disabled:opacity-60 ${
              danger
                ? "bg-critical hover:bg-red-700"
                : "bg-brand-500 hover:bg-brand-600"
            }`}
          >
            {busy ? "Aguarde…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
