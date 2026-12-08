import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { sendEmail } from "@/lib/email";
import {
  MAX_MAIL_ATTACHMENT_BYTES,
  MAX_MAIL_ATTACHMENTS_COUNT,
  MAX_MAIL_ATTACHMENTS_TOTAL_BYTES,
} from "@/lib/mailLimits";

export const dynamic = "force-dynamic";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

/**
 * POST /api/me/mail/send — envia e-mail via Resend (D2: remetente fixo,
 * Reply-To = e-mail do usuário logado). Substitui o envio via Graph da
 * origem; mesmo path e mesmo contrato de body.
 *
 * Body JSON:
 * {
 *   to: string[], cc?: string[], subject: string, body: string,
 *   bodyContentType?: "Text" | "HTML",
 *   attachments?: { name, contentType, contentBase64 }[]
 * }
 *
 * Limites (lib/mailLimits.ts): 3 MB/arquivo, 3 MB total, máx. 10 anexos.
 */
export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "JSON inválido.", code: "rejected" },
      { status: 400 }
    );
  }

  if (!payload || typeof payload !== "object") {
    return NextResponse.json(
      { error: "Corpo da requisição inválido.", code: "rejected" },
      { status: 400 }
    );
  }

  const body = payload as {
    to?: unknown;
    cc?: unknown;
    subject?: unknown;
    body?: unknown;
    bodyContentType?: unknown;
    attachments?: unknown;
  };

  const to = Array.isArray(body.to)
    ? body.to.filter((e): e is string => typeof e === "string")
    : [];
  if (to.length === 0 || !to.every(isEmail)) {
    return NextResponse.json(
      { error: "Informe ao menos um destinatário válido.", code: "rejected" },
      { status: 400 }
    );
  }
  const cc = Array.isArray(body.cc)
    ? body.cc.filter((e): e is string => typeof e === "string")
    : undefined;
  if (cc && !cc.every(isEmail)) {
    return NextResponse.json(
      { error: "E-mail em cópia inválido.", code: "rejected" },
      { status: 400 }
    );
  }

  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const text = typeof body.body === "string" ? body.body : "";
  if (!subject || !text.trim()) {
    return NextResponse.json(
      { error: "Assunto e corpo não podem ficar vazios.", code: "rejected" },
      { status: 400 }
    );
  }
  const bodyContentType =
    body.bodyContentType === "HTML" ? "HTML" : "Text";

  let attachments:
    | { filename: string; contentType?: string; contentBase64: string }[]
    | undefined;
  if (body.attachments !== undefined) {
    if (!Array.isArray(body.attachments)) {
      return NextResponse.json(
        { error: "attachments deve ser uma lista.", code: "rejected" },
        { status: 400 }
      );
    }
    if (body.attachments.length > MAX_MAIL_ATTACHMENTS_COUNT) {
      return NextResponse.json(
        {
          error: `No máximo ${MAX_MAIL_ATTACHMENTS_COUNT} anexos.`,
          code: "too_large",
          limits: {
            maxAttachmentBytes: MAX_MAIL_ATTACHMENT_BYTES,
            maxTotalBytes: MAX_MAIL_ATTACHMENTS_TOTAL_BYTES,
          },
        },
        { status: 413 }
      );
    }
    attachments = [];
    let totalBytes = 0;
    for (const raw of body.attachments) {
      if (!raw || typeof raw !== "object") {
        return NextResponse.json(
          { error: "Anexo inválido.", code: "rejected" },
          { status: 400 }
        );
      }
      const att = raw as Record<string, unknown>;
      if (
        typeof att.name !== "string" ||
        typeof att.contentBase64 !== "string"
      ) {
        return NextResponse.json(
          {
            error: "Cada anexo precisa de name e contentBase64.",
            code: "rejected",
          },
          { status: 400 }
        );
      }
      const size = Buffer.from(att.contentBase64, "base64").length;
      if (size > MAX_MAIL_ATTACHMENT_BYTES) {
        return NextResponse.json(
          {
            error: `"${att.name}" excede 3 MB.`,
            code: "too_large",
            limits: {
              maxAttachmentBytes: MAX_MAIL_ATTACHMENT_BYTES,
              maxTotalBytes: MAX_MAIL_ATTACHMENTS_TOTAL_BYTES,
            },
          },
          { status: 413 }
        );
      }
      totalBytes += size;
      if (totalBytes > MAX_MAIL_ATTACHMENTS_TOTAL_BYTES) {
        return NextResponse.json(
          {
            error: "Anexos somam mais de 3 MB (limite do envio).",
            code: "too_large",
            limits: {
              maxAttachmentBytes: MAX_MAIL_ATTACHMENT_BYTES,
              maxTotalBytes: MAX_MAIL_ATTACHMENTS_TOTAL_BYTES,
            },
          },
          { status: 413 }
        );
      }
      attachments.push({
        filename: att.name,
        contentType:
          typeof att.contentType === "string"
            ? att.contentType
            : "application/octet-stream",
        contentBase64: att.contentBase64,
      });
    }
  }

  const html =
    bodyContentType === "HTML"
      ? text
      : `<div style="font-family: Inter, sans-serif; white-space: pre-wrap; line-height: 1.6;">${escapeHtml(text)}</div>`;

  const ok = await sendEmail({
    to,
    ...(cc && cc.length > 0 ? { cc } : {}),
    subject,
    html,
    text,
    replyTo: auth.user!.email,
    attachments,
  });

  if (!ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Serviço de e-mail indisponível no momento. Verifique a configuração do Resend e tente novamente.",
        code: "unavailable",
        limits: {
          maxAttachmentBytes: MAX_MAIL_ATTACHMENT_BYTES,
          maxTotalBytes: MAX_MAIL_ATTACHMENTS_TOTAL_BYTES,
        },
      },
      { status: 503 }
    );
  }

  return NextResponse.json({ ok: true, message: "E-mail enviado." });
}
