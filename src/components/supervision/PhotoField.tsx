import { useState } from "react";
import { compressImageFile } from "@/lib/compressImage";
import type { PhotoRef } from "@/lib/supervision";

export default function PhotoField({
  photos,
  onChange,
  uploadUrl,
  disabled,
  label = "Fotos",
}: {
  photos: PhotoRef[];
  onChange?: (next: PhotoRef[]) => void;
  uploadUrl?: string;
  disabled?: boolean;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handleFiles = async (list: FileList | null) => {
    if (!list?.length || !uploadUrl || disabled) return;
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      for (const file of Array.from(list)) {
        const compressed = await compressImageFile(file);
        form.append("files", compressed);
      }
      const res = await fetch(uploadUrl, { method: "POST", body: form });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Falha no envio da foto.");
        return;
      }
      const added = (data.files || []) as PhotoRef[];
      onChange?.([...photos, ...added]);
    } catch {
      setError("Erro de conexão ao enviar a foto.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-text-soft">{label}</span>
        {!disabled && uploadUrl && (
          <label className="text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-100 px-2.5 py-1.5 rounded-lg cursor-pointer">
            {busy ? "Enviando…" : "Tirar foto"}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              multiple
              className="sr-only"
              disabled={busy}
              onChange={(e) => {
                void handleFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>
      {error && <p className="text-xs text-critical">{error}</p>}
      {photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {photos.map((p) => (
            <div
              key={p.url}
              className="relative aspect-square rounded-xl overflow-hidden border border-bg-soft bg-bg-soft"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.url}
                alt={p.name}
                className="w-full h-full object-cover"
              />
              {!disabled && onChange && (
                <button
                  type="button"
                  onClick={() => onChange(photos.filter((x) => x.url !== p.url))}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-navy/80 text-white text-xs"
                  aria-label="Remover foto"
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
