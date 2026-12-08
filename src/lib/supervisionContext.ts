import { prisma } from "@/lib/prisma";
import {
  extractOpenIssues,
  extractPreviousMeters,
  parsePayloadV2,
  type CarriedIssue,
  type PreviousMeter,
} from "@/lib/supervision";
import { parseTemplate, type SupervisionTemplate } from "@/lib/supervisionTemplate";

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export async function loadPreviousSupervisionContext(
  propertyId: string,
  template: SupervisionTemplate
): Promise<{ previousMeters: PreviousMeter[]; carriedIssues: CarriedIssue[] }> {
  const last = await prisma.supervisionReport.findFirst({
    where: { propertyId },
    orderBy: [{ reportDate: "desc" }, { createdAt: "desc" }],
  });
  if (!last) return { previousMeters: [], carriedIssues: [] };

  const lastTemplate = last.templateJson
    ? parseTemplate(safeJson(last.templateJson))
    : template;
  const payload = parsePayloadV2(safeJson(last.payload));
  return {
    previousMeters: extractPreviousMeters(
      lastTemplate,
      payload,
      last.reportDate.toISOString()
    ),
    carriedIssues: extractOpenIssues(lastTemplate, payload),
  };
}
