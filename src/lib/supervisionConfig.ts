import { prisma } from "@/lib/prisma";
import {
  defaultSupervisionTemplate,
  parseTemplate,
  type SupervisionTemplate,
} from "@/lib/supervisionTemplate";

export async function getOrCreateSupervisionTemplate(
  propertyId: string
): Promise<SupervisionTemplate> {
  const row = await prisma.supervisionConfig.findUnique({
    where: { propertyId },
  });
  if (row) {
    try {
      return parseTemplate(JSON.parse(row.blocksJson));
    } catch {
      return defaultSupervisionTemplate();
    }
  }
  const template = defaultSupervisionTemplate();
  await prisma.supervisionConfig.create({
    data: {
      propertyId,
      deadlineHour: template.deadlineHour,
      blocksJson: JSON.stringify(template),
    },
  });
  return template;
}

export async function saveSupervisionTemplate(
  propertyId: string,
  template: SupervisionTemplate
): Promise<SupervisionTemplate> {
  const parsed = parseTemplate(template);
  await prisma.supervisionConfig.upsert({
    where: { propertyId },
    create: {
      propertyId,
      deadlineHour: parsed.deadlineHour,
      blocksJson: JSON.stringify(parsed),
    },
    update: {
      deadlineHour: parsed.deadlineHour,
      blocksJson: JSON.stringify(parsed),
    },
  });
  return parsed;
}
