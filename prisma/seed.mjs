/**
 * Seed de demonstração do Sindico Pro — dados 100% FICTÍCIOS.
 *
 * Cria 1 organização demo ("Condomínio Demo") + 2 usuários + 3
 * empreendimentos fictícios + contatos + 2 documentos + 1 ata +
 * 2 ActivityLogs com AgendaItems.
 *
 * NUNCA usar os imóveis reais do seed original do SYNDIC-APP nem dados
 * da empresa original. Idempotente por e-mail/slug (pode rodar mais de
 * uma vez sem duplicar). Uso: `npm run seed` (DATABASE_URL direta, ver package.json).
 *
 * Senha dos usuários demo: `demo1234` (apenas para ambiente de teste).
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "demo1234";

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const org = await prisma.organization.upsert({
    where: { slug: "condominio-demo" },
    update: {},
    create: {
      name: "Condomínio Demo",
      slug: "condominio-demo",
      plan: "trial",
      trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  });

  const ana = await prisma.user.upsert({
    where: { email: "ana.demo@exemplo.com.br" },
    update: {},
    create: {
      name: "Ana Demo",
      email: "ana.demo@exemplo.com.br",
      passwordHash,
      jobTitle: "Síndica profissional",
      phone: "(21) 99999-0001",
      emailVerified: new Date(),
    },
  });

  const carlos = await prisma.user.upsert({
    where: { email: "carlos.demo@exemplo.com.br" },
    update: {},
    create: {
      name: "Carlos Demo",
      email: "carlos.demo@exemplo.com.br",
      passwordHash,
      jobTitle: "Supervisor predial",
      phone: "(21) 99999-0002",
      emailVerified: new Date(),
    },
  });

  for (const [user, role] of [
    [ana, "OWNER"],
    [carlos, "MEMBER"],
  ]) {
    await prisma.orgMember.upsert({
      where: {
        organizationId_userId: { organizationId: org.id, userId: user.id },
      },
      update: { role },
      create: { organizationId: org.id, userId: user.id, role },
    });
  }

  const propertiesData = [
    {
      name: "Edifício Vista Alegre",
      address: "Rua das Acácias, 100 — Centro",
      state: "RJ",
      type: "Residencial",
      area: "4.200 m²",
      units: "48",
      since: "2019",
      description: "Condomínio residencial fictício para demonstração.",
      sharePointFolderUrl: "",
    },
    {
      name: "Torre Comercial Horizonte",
      address: "Av. Fictícia, 500 — Bairro Novo",
      state: "SP",
      type: "Comercial",
      area: "12.000 m²",
      units: "120",
      since: "2021",
      description: "Edifício comercial fictício para demonstração.",
      sharePointFolderUrl: "",
    },
    {
      name: "Residencial Parque das Flores",
      address: "Rua Imaginária, 42 — Jardim Teste",
      state: "MG",
      type: "Misto",
      area: "8.500 m²",
      units: "96",
      since: "2018",
      description: "Condomínio misto fictício para demonstração.",
      sharePointFolderUrl: "",
    },
  ];

  const properties = [];
  for (const data of propertiesData) {
    const existing = await prisma.property.findFirst({
      where: { organizationId: org.id, name: data.name },
    });
    const property = existing
      ? await prisma.property.update({ where: { id: existing.id }, data })
      : await prisma.property.create({
          data: { ...data, organizationId: org.id },
        });
    properties.push(property);
  }
  const [vistaAlegre, horizonte] = properties;

  // Contatos (papéis do lib/propertyContacts.ts)
  const contactsData = [
    {
      propertyId: vistaAlegre.id,
      name: "Mariana Silva",
      email: "mariana.silva@exemplo.com.br",
      role: "SINDICO",
      isDefault: true,
    },
    {
      propertyId: vistaAlegre.id,
      name: "João Preposto",
      email: "joao.preposto@exemplo.com.br",
      role: "PREPOSTO",
      isDefault: false,
    },
    {
      propertyId: horizonte.id,
      name: "Paula Administradora",
      email: "paula.adm@exemplo.com.br",
      role: "ADMINISTRACAO",
      isDefault: true,
    },
  ];
  for (const c of contactsData) {
    const existing = await prisma.propertyContact.findFirst({
      where: { propertyId: c.propertyId, email: c.email },
    });
    if (!existing) await prisma.propertyContact.create({ data: c });
  }

  // Documentos (fileUrl fictícia — placeholder de Storage)
  const docsData = [
    {
      propertyId: vistaAlegre.id,
      kind: "contract",
      title: "Contrato de limpeza — Demo",
      notes: "Contrato fictício de demonstração.",
      fileUrl: "https://exemplo.com.br/demo/contrato-limpeza.pdf",
      fileName: "contrato-limpeza.pdf",
      fileType: "application/pdf",
      validUntil: new Date("2027-06-30"),
      uploadedById: ana.id,
    },
    {
      propertyId: vistaAlegre.id,
      kind: "document",
      title: "AVCB — Demo",
      notes: "Documento fictício de demonstração.",
      fileUrl: "https://exemplo.com.br/demo/avcb.pdf",
      fileName: "avcb.pdf",
      fileType: "application/pdf",
      validUntil: new Date("2027-03-15"),
      uploadedById: ana.id,
    },
  ];
  for (const d of docsData) {
    const existing = await prisma.propertyDocument.findFirst({
      where: { propertyId: d.propertyId, title: d.title },
    });
    if (!existing) await prisma.propertyDocument.create({ data: d });
  }

  // Ata
  const ataExisting = await prisma.propertyAta.findFirst({
    where: { propertyId: vistaAlegre.id, title: "Assembleia Geral — Demo" },
  });
  if (!ataExisting) {
    await prisma.propertyAta.create({
      data: {
        propertyId: vistaAlegre.id,
        title: "Assembleia Geral — Demo",
        meetingType: "Assembleia",
        meetingDate: new Date("2026-11-20"),
        notes: "Ata fictícia de demonstração.",
        fileUrl: "https://exemplo.com.br/demo/ata-assembleia.pdf",
        fileName: "ata-assembleia.pdf",
        fileType: "application/pdf",
        uploadedById: ana.id,
      },
    });
  }

  // ActivityLogs com AgendaItems
  const logsData = [
    {
      propertyId: vistaAlegre.id,
      userId: ana.id,
      date: new Date("2026-12-01"),
      title: "Visita de acompanhamento — Demo",
      summary: "Vistoria mensal fictícia para demonstração.",
      status: "GOOD",
      score: 100,
      needsAttention: false,
      isCritical: false,
      agendaType: "acompanhamento",
      meetingType: "",
      items: [
        {
          groupName: "Operação",
          category: "Limpeza",
          description: "Verificar limpeza do hall de entrada.",
          dueDate: new Date("2026-12-10"),
        },
        {
          groupName: "Infraestrutura",
          category: "Elevadores",
          description: "Revisão preventiva do elevador social.",
          dueDate: new Date("2026-12-15"),
        },
      ],
    },
    {
      propertyId: horizonte.id,
      userId: carlos.id,
      date: new Date("2026-12-03"),
      title: "Reunião com administração — Demo",
      summary: "Reunião fictícia para demonstração.",
      status: "GOOD",
      score: 95,
      needsAttention: false,
      isCritical: false,
      agendaType: "reuniao",
      meetingType: "Administração",
      items: [
        {
          groupName: "Administrativo",
          category: "Contratos",
          description: "Renovar contrato de portaria.",
          dueDate: new Date("2026-12-20"),
        },
      ],
    },
  ];
  for (const log of logsData) {
    const { items, ...logData } = log;
    const existing = await prisma.activityLog.findFirst({
      where: { propertyId: log.propertyId, title: log.title },
    });
    let activity = existing;
    if (!existing) {
      activity = await prisma.activityLog.create({
        data: { ...logData, agendaItems: { create: items } },
      });
    }
    void activity;
  }

  const counts = {
    organizations: await prisma.organization.count({
      where: { id: org.id },
    }),
    users: await prisma.user.count({
      where: { email: { in: ["ana.demo@exemplo.com.br", "carlos.demo@exemplo.com.br"] } },
    }),
    properties: await prisma.property.count({
      where: { organizationId: org.id },
    }),
    contacts: await prisma.propertyContact.count({
      where: { property: { organizationId: org.id } },
    }),
    documents: await prisma.propertyDocument.count({
      where: { property: { organizationId: org.id } },
    }),
    atas: await prisma.propertyAta.count({
      where: { property: { organizationId: org.id } },
    }),
    activityLogs: await prisma.activityLog.count({
      where: { property: { organizationId: org.id } },
    }),
    agendaItems: await prisma.agendaItem.count({
      where: { activity: { property: { organizationId: org.id } } },
    }),
  };
  console.log("Seed demo concluído:", JSON.stringify(counts, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
