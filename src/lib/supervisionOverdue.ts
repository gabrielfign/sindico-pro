import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import {
  hourInSaoPaulo,
  reportDateKey,
  todayReportDate,
} from "@/lib/supervision";
import { buildSupervisionOverdueEmail } from "@/lib/supervisionEmail";
import { parseTemplate } from "@/lib/supervisionTemplate";

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** Avisa o criador da solicitação se o relatório do dia passou do horário e ainda não chegou. */
export async function notifyIfSupervisionOverdue(input: {
  propertyId: string;
  propertyName: string;
  portalUrl: string;
  logoUrl: string;
}): Promise<boolean> {
  const today = todayReportDate();
  const todayKey = reportDateKey(today);
  const hour = hourInSaoPaulo();

  const cfg = await prisma.supervisionConfig.findUnique({
    where: { propertyId: input.propertyId },
  });
  const deadline = cfg
    ? parseTemplate(safeJson(cfg.blocksJson)).deadlineHour
    : 20;
  if (hour < deadline) return false;

  const report = await prisma.supervisionReport.findFirst({
    where: { propertyId: input.propertyId, reportDate: today },
  });
  if (report) return false;

  const requestRow = await prisma.supervisionRequest.findFirst({
    where: {
      propertyId: input.propertyId,
      overdueNotifiedAt: null,
      submittedAt: null,
    },
    orderBy: { createdAt: "desc" },
    include: { createdBy: { select: { id: true, email: true } } },
  });
  if (!requestRow) return false;
  if (reportDateKey(requestRow.reportDate) !== todayKey) return false;

  const email = buildSupervisionOverdueEmail({
    propertyName: input.propertyName,
    reportDate: today,
    portalUrl: input.portalUrl,
    logoUrl: input.logoUrl,
    deadlineHour: deadline,
  });
  // Envio via Resend (D2); o cron que chama esta função fica para o Bloco 6.
  const sent = await sendEmail({
    to: requestRow.createdBy.email,
    subject: email.subject,
    html: email.html,
    // Reply-To = e-mail do usuário que criou a solicitação (D2).
    replyTo: requestRow.createdBy.email,
  });
  if (!sent) return false;
  await prisma.supervisionRequest.update({
    where: { id: requestRow.id },
    data: { overdueNotifiedAt: new Date() },
  });
  return true;
}
