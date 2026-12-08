"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/authClient";
import type { AiReportFillResult } from "@/lib/aiReportTypes";

type InputMode = "text" | "mic" | "audio" | "doc";

interface AiReportAssistantProps {
  propertyName: string;
  onApply: (draft: AiReportFillResult) => void;
  /** Texto do rascunho do assistente (controlado pela página). */
  draftText?: string;
  onDraftTextChange?: (text: string) => void;
}

/**
 * Assistente de IA do relatório de visita — texto livre, gravação de áudio
 * (MediaRecorder) e anexo de documento. Portado do SYNDIC-APP
 * (components/AiReportAssistant.tsx), rebrandeado para os tokens brand-* e com
 * degradação graciosa: sem OPENAI_API_KEY, mostra "IA não configurada" em
 * vez de falhar. O preenchimento só é aplicado ao formulário via onApply
 * após o usuário revisar os campos (nada é salvo automaticamente).
 */
export default function AiReportAssistant({
  propertyName,
  onApply,
  draftText: draftTextProp,
  onDraftTextChange,
}: AiReportAssistantProps) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [mode, setMode] = useState<InputMode>("text");
  const [draftTextInternal, setDraftTextInternal] = useState("");
  const draftText = draftTextProp !== undefined ? draftTextProp : draftTextInternal;
  const setDraftText = (value: string | ((prev: string) => string)) => {
    const next =
      typeof value === "function" ? value(draftText) : value;
    if (onDraftTextChange) onDraftTextChange(next);
    else setDraftTextInternal(next);
  };
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordSecs, setRecordSecs] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    apiFetch("/api/ai/status")
      .then((res) => (res.ok ? res.json() : { available: false }))
      .then((data) =>
        setEnabled(Boolean(data?.available ?? data?.enabled))
      )
      .catch(() => setEnabled(false));
  }, []);

  useEffect(() => {
    return () => {
      stopTimer();
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  if (enabled === null) {
    return (
      <div className="mb-8 rounded-2xl border border-gray-100 bg-gray-50/80 p-4 animate-pulse">
        <div className="h-4 w-48 bg-gray-200 rounded mb-2" />
        <div className="h-20 bg-gray-100 rounded-xl" />
      </div>
    );
  }

  // Sem chave OpenAI: o assistente aparece como indisponível, sem falhar.
  if (enabled === false) {
    return (
      <div className="mb-8 rounded-2xl border border-dashed border-gray-200 bg-gray-50/60 p-5 md:p-6">
        <div className="flex items-start gap-3">
          <div className="shrink-0 w-10 h-10 rounded-xl bg-gray-200 text-gray-500 flex items-center justify-center">
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wider uppercase text-gray-500">
              Assistente
            </p>
            <h2 className="text-lg font-semibold text-gray-900 leading-snug">
              Preencher com IA
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              IA não configurada — o preenchimento por texto, áudio ou
              documento está indisponível até que a chave da OpenAI
              (OPENAI_API_KEY) seja cadastrada. Por enquanto, preencha o
              formulário abaixo manualmente.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const runFill = async (text: string) => {
    setBusy(true);
    setBusyLabel("Preenchendo formulário…");
    setError("");
    try {
      const res = await apiFetch("/api/ai/fill-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, propertyName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível preencher com IA.");
        return;
      }
      onApply(data as AiReportFillResult);
      setHint("Formulário preenchido. Revise os campos abaixo antes de salvar.");
    } catch {
      setError("Erro de conexão ao preencher com IA.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const handleFillClick = async () => {
    const text = draftText.trim();
    if (text.length < 15) {
      setError("Escreva ou envie um pouco mais de contexto (mín. 15 caracteres).");
      return;
    }
    await runFill(text);
  };

  const startRecording = async () => {
    setError("");
    setHint("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const mime = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";
      const recorder = mime
        ? new MediaRecorder(stream, {
            mimeType: mime,
            audioBitsPerSecond: 128000,
          })
        : new MediaRecorder(stream, { audioBitsPerSecond: 128000 });

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        stopTimer();
        setRecording(false);
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        await transcribeBlob(blob, "gravacao.webm");
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setRecordSecs(0);
      timerRef.current = setInterval(() => {
        setRecordSecs((s) => s + 1);
      }, 1000);
    } catch {
      setError(
        "Não foi possível acessar o microfone. Verifique a permissão do navegador."
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  };

  const appendTranscription = (chunk: string) => {
    const next = chunk.trim();
    if (!next) return;
    setDraftText((prev) => {
      const base = prev.trim();
      return base ? `${base}\n\n${next}` : next;
    });
  };

  const transcribeBlob = async (blob: Blob, filename: string) => {
    setBusy(true);
    setBusyLabel("Transcrevendo e revisando áudio…");
    setError("");
    try {
      const form = new FormData();
      form.append("file", blob, filename);
      const res = await apiFetch("/api/ai/transcribe", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Falha na transcrição.");
        return;
      }
      appendTranscription(data.text || "");
      // Mantém na aba de áudio para gravar/enviar outro trecho
      setHint(
        "Áudio acrescentado ao rascunho. Pode gravar ou enviar outro áudio — o texto vai somando. Quando terminar, clique em “Preencher formulário”."
      );
    } catch {
      setError("Erro ao enviar o áudio.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const handleAudioFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await transcribeBlob(file, file.name);
  };

  const handleDocFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setBusy(true);
    setBusyLabel("Lendo documento…");
    setError("");
    setHint("");
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await apiFetch("/api/ai/extract-document", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível ler o documento.");
        return;
      }
      setDraftText(data.text || "");
      setMode("text");
      setHint(
        data.truncated
          ? "Documento lido (texto longo foi cortado). Confira e preencha o formulário."
          : `Documento “${data.filename || file.name}” lido. Confira o texto e clique em “Preencher formulário”.`
      );
    } catch {
      setError("Erro ao enviar o documento.");
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const tabs: { id: InputMode; label: string; icon: React.ReactNode }[] = [
    {
      id: "text",
      label: "Escrever",
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"
        />
      ),
    },
    {
      id: "mic",
      label: "Microfone",
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z"
        />
      ),
    },
    {
      id: "audio",
      label: "Áudio",
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
        />
      ),
    },
    {
      id: "doc",
      label: "Documento",
      icon: (
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z"
        />
      ),
    },
  ];

  const formatSecs = (s: number) => {
    const m = Math.floor(s / 60)
      .toString()
      .padStart(2, "0");
    const sec = (s % 60).toString().padStart(2, "0");
    return `${m}:${sec}`;
  };

  return (
    <div className="mb-8 rounded-2xl border border-brand-200/70 bg-gradient-to-br from-brand-50/80 via-white to-white p-5 md:p-6 shadow-sm">
      <div className="flex items-start gap-3 mb-4">
        <div className="shrink-0 w-10 h-10 rounded-xl bg-brand-500 text-white flex items-center justify-center shadow-sm">
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z"
            />
          </svg>
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wider uppercase text-brand-600">
            Assistente
          </p>
          <h2 className="text-lg font-semibold text-gray-900 leading-snug">
            Preencher com IA
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            Conte o que aconteceu na visita — em texto, áudio (pode enviar vários) ou
            documento. Depois revise o formulário abaixo.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            disabled={busy || recording}
            onClick={() => {
              setMode(tab.id);
              setError("");
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all disabled:opacity-50 ${
              mode === tab.id
                ? "border-brand-500 bg-white text-brand-700 ring-2 ring-brand-500/15"
                : "border-gray-200 bg-white/70 text-gray-600 hover:border-gray-300"
            }`}
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              {tab.icon}
            </svg>
            {tab.label}
          </button>
        ))}
      </div>

      {mode === "text" && (
        <textarea
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          disabled={busy}
          rows={5}
          placeholder="Ex.: Visitei o bloco B hoje. Elevador 2 parado, já acionei a manutenção. Portaria ok. Limpeza da área comum boa. Prazo da manutenção até sexta."
          className="w-full px-3.5 py-3 border border-gray-200 rounded-xl text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-400/25 focus:border-brand-400 resize-y min-h-[120px] disabled:opacity-60"
        />
      )}

      {mode === "mic" && (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white/80 p-6 flex flex-col items-center text-center gap-3">
          <p className="text-sm text-gray-600">
            Grave trechos curtos — pode gravar várias vezes; cada áudio é
            acrescentado ao rascunho.
          </p>
          {recording ? (
            <>
              <div className="flex items-center gap-2 text-red-600 font-semibold tabular-nums">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                Gravando {formatSecs(recordSecs)}
              </div>
              <button
                type="button"
                onClick={stopRecording}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-all"
              >
                Parar e transcrever
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={startRecording}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold transition-all disabled:opacity-60"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z"
                />
              </svg>
              {draftText.trim() ? "Gravar outro áudio" : "Começar gravação"}
            </button>
          )}
        </div>
      )}

      {mode === "audio" && (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white/80 p-6 flex flex-col items-center text-center gap-3">
          <p className="text-sm text-gray-600">
            Envie arquivos de áudio (MP3, M4A, WAV, WEBM — até 25 MB). Pode
            enviar vários; cada um soma no rascunho.
          </p>
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/*,.mp3,.m4a,.wav,.webm,.ogg,.mpeg"
            className="hidden"
            onChange={handleAudioFile}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => audioInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-sm font-semibold text-gray-700 transition-all disabled:opacity-60"
          >
            {draftText.trim()
              ? "Enviar outro arquivo de áudio"
              : "Escolher arquivo de áudio"}
          </button>
        </div>
      )}

      {(mode === "mic" || mode === "audio") && draftText.trim().length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-semibold text-text-soft mb-1.5">
            Rascunho acumulado (pode editar)
          </p>
          <textarea
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            disabled={busy || recording}
            rows={5}
            className="w-full px-3.5 py-3 border border-gray-200 rounded-xl text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-brand-400/25 focus:border-brand-400 resize-y min-h-[120px] disabled:opacity-60"
          />
        </div>
      )}

      {mode === "doc" && (
        <div className="rounded-xl border border-dashed border-gray-200 bg-white/80 p-6 flex flex-col items-center text-center gap-3">
          <p className="text-sm text-gray-600">
            Envie um esboço em <strong>TXT</strong>, <strong>DOCX</strong> ou{" "}
            <strong>PDF com texto</strong> (até 8 MB). PDF só-imagem não funciona.
          </p>
          <input
            ref={docInputRef}
            type="file"
            accept=".txt,.md,.docx,.pdf,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={handleDocFile}
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => docInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-sm font-semibold text-gray-700 transition-all disabled:opacity-60"
          >
            Escolher documento
          </button>
        </div>
      )}

      {(mode === "text" ||
        ((mode === "mic" || mode === "audio") &&
          draftText.trim().length >= 15)) && (
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-3">
          <button
            type="button"
            disabled={busy || recording || draftText.trim().length < 15}
            onClick={handleFillClick}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? busyLabel || "Processando…" : "Preencher formulário"}
          </button>
          <p className="text-[11px] text-gray-400">
            A IA só sugere. Nada é salvo até você clicar em Salvar no final.
          </p>
        </div>
      )}

      {busy && mode !== "text" && (
        <p className="mt-3 text-sm text-brand-700 font-medium">{busyLabel}</p>
      )}

      {error && (
        <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          {error}
        </div>
      )}
      {hint && !error && (
        <div className="mt-3 p-3 bg-brand-50 border border-brand-200 rounded-xl text-sm text-brand-800">
          {hint}
        </div>
      )}
    </div>
  );
}
