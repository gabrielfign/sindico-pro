export interface KPIStats {
  occupancyRate: number; // %
  activeCompanies: number;
  dailyFixedPop: number;
  dailyVisitors: number;
  leasableAreaM2: number;
  ordinaryBalanceBRL: number;
  waterConsumptionM3: number;
  waterSavingsPctYoY: number; // negative means saved vs previous
}

export interface OverviewInfo {
  location: string;
  floors: string;
  leasableArea: string;
  heliport: string;
  certification: string;
  garage: string;
}

export interface Tenant {
  floor: string;
  names: string;
}

export interface FinancialSummary {
  realizedBRL: string;
  deviationPct: string; // e.g. "-3,44%"
  accumulatedSavingsBRL: string;
  defaultsNote: string;
  observations: string;
}

export interface InvestmentItem {
  name: string;
  value: string;
}

export interface InvestmentsSection {
  completed: InvestmentItem[];
  inProgress: InvestmentItem[];
  totalInvestedBRL: string;
}

export interface UtilitySeries {
  previous: number;
  current: number;
  changePct: number;
  note?: string;
  costPrevious?: string;
  costCurrent?: string;
  savings?: string;
}

export interface ConsumptionSection {
  water: UtilitySeries;
  energy: UtilitySeries;
  source: string;
}

export interface ScheduledMaintenance {
  when: string;
  task: string;
}

export interface MaintenanceSection {
  executed: string[];
  scheduled2026: ScheduledMaintenance[];
}

export interface Recommendation {
  icon: "star" | "warning" | "check" | "leaf" | "water" | "energy";
  title: string;
  description: string;
  priority: "alta" | "media" | "baixa";
}

export interface ManagementReportData {
  kpis: KPIStats;
  overview: OverviewInfo;
  tenants: Tenant[];
  financial: FinancialSummary;
  investments: InvestmentsSection;
  consumption: ConsumptionSection;
  maintenance: MaintenanceSection;
  recommendations: Recommendation[];
}

export const MONTHS_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export const monthLabel = (m: number, y: number) =>
  `${MONTHS_PT[m - 1]}/${y}`;

export const cebFeb2026Report: ManagementReportData = {
  kpis: {
    occupancyRate: 98.2,
    activeCompanies: 19,
    dailyFixedPop: 1890,
    dailyVisitors: 423,
    leasableAreaM2: 23440,
    ordinaryBalanceBRL: 179000,
    waterConsumptionM3: 1654,
    waterSavingsPctYoY: -11.5,
  },
  overview: {
    location: "Botafogo, Rio de Janeiro – RJ",
    floors: "12 andares comerciais + térreo + sobreloja + CC",
    leasableArea: "23.440 m²",
    heliport: "Sim — em perfeitas condições operacionais",
    certification: "Green Building",
    garage: "Subsolo + Térreo + Sobreloja + 2º andar descoberto",
  },
  tenants: [
    { floor: "14º", names: "McKinsey" },
    { floor: "13º", names: "McKinsey / Mitsui / NorGás" },
    { floor: "12º", names: "Itaú Íon / Itaú BBA" },
    { floor: "11º", names: "Ecopetrol / Prudential" },
    { floor: "10º", names: "Oncoclínicas" },
    { floor: "9º", names: "CBRE / LIGHT / Performance" },
    { floor: "8º", names: "Equinix / SLK Advogados" },
    { floor: "7º", names: "LIGHT" },
    { floor: "6º", names: "Bradesco" },
    { floor: "5º", names: "Repsol" },
    { floor: "4º", names: "Oncoclínicas" },
    { floor: "3º", names: "VTEX / FIAP" },
    { floor: "2º", names: "VTEX" },
    { floor: "Térreo", names: "Albert Einstein / Miura / Rei do Mate" },
  ],
  financial: {
    realizedBRL: "R$ 1,45M",
    deviationPct: "-3,44%",
    accumulatedSavingsBRL: "R$ 66K",
    defaultsNote:
      "Oncoclínicas — 4º e 10º andares (em acompanhamento formal)",
    observations:
      "Economia acumulada 2026: R$ 66.009,70 (−2,20% sobre o previsto)",
  },
  investments: {
    completed: [
      { name: "Retrofit Recepção", value: "R$ 63K" },
      { name: "Fan-coils", value: "R$ 700K" },
      { name: "Moto-Gerador 450KVA", value: "R$ 519K" },
      { name: "LED Auditório", value: "R$ 71K" },
      { name: "Impermeabilização Cisternas", value: "R$ 41K" },
    ],
    inProgress: [
      { name: "Retrofit Estacionamento", value: "R$ 1,1M" },
      { name: "Ampliação Bicicletário", value: "R$ 57K" },
      { name: "Subestação Energia", value: "R$ 180K" },
    ],
    totalInvestedBRL: "R$ 2,93M",
  },
  consumption: {
    water: {
      previous: 1869,
      current: 1654,
      changePct: -11.5,
      savings: "R$ 6.893,66",
      note: "Redução de 215 m³ vs fev/2025",
    },
    energy: {
      previous: 353000,
      current: 366000,
      changePct: 3.7,
      costPrevious: "R$ 217K",
      costCurrent: "R$ 240K",
      note: "Monitorar eficiência dos equipamentos HVAC",
    },
    source: "Medições mensais — CBRE • Fevereiro/2026",
  },
  maintenance: {
    executed: [
      "Manutenção preventiva hidráulica, elétrica e HVAC",
      "Manutenção mensal do gerador",
      "Início da pintura do piso do estacionamento",
      "Instalação de placas de sinalização no estacionamento",
      "Manutenção preventiva do sistema de CFTV",
      "Substituição do registro da cisterna 03",
      "Pintura de portas de enrolar e portas de vidro",
    ],
    scheduled2026: [
      { when: "Mai/2026", task: "Parada Anual de Manutenção Elétrica" },
      { when: "Jun/2026", task: "Manutenção Anual do Gerador" },
      { when: "Mar e Set/2026", task: "Limpeza dos Reservatórios" },
      { when: "Dez/2026", task: "Recarga de Extintores" },
      { when: "Dez/2026", task: "Teste Hidrostático de Mangueiras" },
      { when: "Jan/2026", task: "Laudo de SPDA (concluído)" },
      { when: "Ano todo", task: "Pintura de Áreas Técnicas" },
    ],
  },
  recommendations: [
    {
      icon: "star",
      title: "Manter alta ocupação",
      description:
        "Taxa de 98,2% é excepcional. Priorizar renovação antecipada de contratos chave (McKinsey, Itaú, Ecopetrol) com ajuste IPCA.",
      priority: "alta",
    },
    {
      icon: "warning",
      title: "Regularizar inadimplência",
      description:
        "Oncoclínicas (4º+10º). Acionar garantia em 30 dias se não houver regularização. Risco de impacto no fluxo de caixa.",
      priority: "alta",
    },
    {
      icon: "check",
      title: "Aprovar quadros elétricos (NR-10)",
      description:
        "R$ 350K. Item de segurança obrigatória — risco de embargo em fiscalização. Prioridade máxima no orçamento 2026.",
      priority: "alta",
    },
    {
      icon: "water",
      title: "Individualização de água",
      description:
        "R$ 220K. Reduz inadimplência e aloca custos aos locatários. ROI positivo em 18–24 meses.",
      priority: "media",
    },
    {
      icon: "energy",
      title: "Monitorar consumo de energia",
      description:
        "Alta de 3,7% em fev/26. Avaliar eficiência dos fan-coils recém-instalados e calibrar os sistemas HVAC.",
      priority: "media",
    },
    {
      icon: "leaf",
      title: "Valorizar o Green Building",
      description:
        "Ampliar melhorias de sustentabilidade como diferencial competitivo crescente para locatários ESG.",
      priority: "baixa",
    },
  ],
};

/** Relatório gerencial O2 Corporate & Offices — Junho/2026 (fonte: CBRE TEC.AD.16). */
export const o2Jun2026Report: ManagementReportData = {
  kpis: {
    occupancyRate: 90.66,
    activeCompanies: 8,
    dailyFixedPop: 0,
    dailyVisitors: 0,
    leasableAreaM2: 66607,
    ordinaryBalanceBRL: 864019,
    waterConsumptionM3: 0,
    waterSavingsPctYoY: 0,
  },
  overview: {
    location:
      "Av. Paisagista José Silva de Azevedo Neto, 200 — Barra da Tijuca, Rio de Janeiro – RJ",
    floors:
      "9 blocos (5 corporativos, 3 offices e 1 de serviço) · 728 unidades",
    leasableArea: "66.607 m² privativa · 121.861 m² construída · terreno 70.050 m²",
    heliport: "Não informado no relatório CBRE",
    certification:
      "Usina fotovoltaica em operação · relatório ambiental mensal Ambiente Verde",
    garage:
      "1.757 vagas (1.407 cobertas no subsolo + 350 descobertas no térreo)",
  },
  tenants: [
    { floor: "Bl. 1", names: "Evolution II — 27/28 unidades (96,43%)" },
    { floor: "Bl. 2", names: "Evolution III — 28/28 unidades (100%)" },
    { floor: "Bl. 3", names: "Evolution IV — 27/28 unidades (96,43%)" },
    { floor: "Bl. 4", names: "Evolution V — 26/28 unidades (92,86%)" },
    { floor: "Bl. 5", names: "Nature — 172/187 unidades (91,98%)" },
    { floor: "Bl. 6", names: "Forest — 171/187 unidades (90,91%)" },
    { floor: "Bl. 7", names: "Ecology — 170/187 unidades (89,30%)" },
    { floor: "Bl. 8", names: "Evolution I — 18/28 unidades (64,29%)" },
    { floor: "Bl. 9", names: "Oxigen — 19/25 unidades (76,00%)" },
    { floor: "Quiosques", names: "Bloco 10 e 11 — 2/2 ocupados (100%)" },
    {
      floor: "Destaques",
      names:
        "Body Tech, Bradesco, Calçada, Estapar, Farmoquímica, OMNI Táxi Aéreo, Regus, Som Livre",
    },
  ],
  financial: {
    realizedBRL: "R$ 1,44M",
    deviationPct: "-9,92%",
    accumulatedSavingsBRL: "R$ 410K",
    defaultsNote:
      "Posição consolidada atualizada até 30/06/2026. O detalhamento por unidade está nos gráficos de inadimplência do PDF CBRE (mês e acumulado).",
    observations:
      "Conta ordinária junho: previsto R$ 1.602.738,24 vs realizado R$ 1.443.727,92 (−9,92% / R$ 159.010,32). Acumulado 2026: previsto R$ 9.306.701,37 vs realizado R$ 8.896.571,12 (−4,41% / economia R$ 410.130,25). Saldo total do condomínio: R$ 1.631.130,37 → R$ 1.702.401,54. Saldo ordinário consolidado (CC + aplicações Bradesco/Itaú): R$ 864.019,49.",
  },
  investments: {
    completed: [
      { name: "Retrofit do controle de acesso (todos os blocos)", value: "R$ 731K" },
      {
        name: "Tratamento anticorrosivo das estruturas da usina solar (Bloco 9)",
        value: "R$ 183K",
      },
      { name: "Fechamento das catracas swing (inox/vidro)", value: "R$ 33K" },
      { name: "Pisos de mármore nos halls dos elevadores corporativos", value: "R$ 16K" },
    ],
    inProgress: [
      {
        name: "Retrofit de detecção e alarme de incêndio (software pendente)",
        value: "R$ 94K",
      },
      {
        name: "Modernização da rede dos sistemas de segurança",
        value: "R$ 60K",
      },
      {
        name: "Bombas submersíveis no grupo gerador (suspenso pelo Conselho)",
        value: "R$ 90K",
      },
    ],
    totalInvestedBRL: "R$ 963K",
  },
  consumption: {
    water: {
      previous: 0,
      current: 0,
      changePct: 0,
      note: "A equipe verifica o hidrômetro diariamente. Os totais mensais constam só em gráfico no PDF CBRE e não foram extraídos numericamente.",
    },
    energy: {
      previous: 0,
      current: 0,
      changePct: 0,
      note: "Medição terceirizada com alerta por e-mail em desvio de padrão. SLA de energia no mês: 98% (houve falta de abastecimento). Totais kWh só no gráfico do PDF.",
    },
    source:
      "Relatório gerencial CBRE TEC.AD.16 — O2 Corporate & Offices · Junho/2026",
  },
  maintenance: {
    executed: [
      "OS corretivas 01–30/06: 131 abertas, 129 fechadas, 2 pendentes (98% de efetividade) — Civil 48, Elétrica 61, Hidráulica 20, Ar-condicionado 2",
      "OS preventivas no mês: 590 (Elétrica 280, Ar-condicionado 216, Hidráulica 94)",
      "ROTEC: limpeza de vidros e esquadrias da fachada do Bloco 03",
      "ROTEC: vedações pontuais (claraboia da academia, Bl. 05/109, Bl. 06/107, ACM/fachada Bl. 07/103)",
      "ROTEC: pintura da testa do Bloco 09 (1ª e 2ª demão) e hidrofugante interno/externo",
      "ROTEC: troca de gaxeta Bl. 07/114 e Bl. 06/301; limpeza semanal das claraboias",
      "Retrofit do controle de acesso concluído em todos os blocos (Sigschindler)",
      "Centrais de incêndio substituídas (CompaSSS); resta instalar o software em todos os blocos",
    ],
    scheduled2026: [
      {
        when: "Pendente",
        task: "Controle de acesso nos ônibus por reconhecimento facial",
      },
      {
        when: "Pendente",
        task: "Instalação do software do novo sistema de alarme em todos os blocos",
      },
      {
        when: "Renovação",
        task: "Contratos em negociação: Vitel, D4Sign e Eletromidia",
      },
      {
        when: "Sugestão",
        task: "Embelezamento dos elevadores e retrofit da comunicação visual",
      },
      {
        when: "Sugestão",
        task: "Fechamento/climatização da praça de alimentação e mobiliário padrão",
      },
      {
        when: "Sugestão",
        task: "Pinturas (refeitório das docas, subsolo e térreo do Bloco 8) e irrigação automática",
      },
    ],
  },
  recommendations: [
    {
      icon: "warning",
      title: "Concluir o software do alarme de incêndio",
      description:
        "As centrais novas já foram instaladas. Sem o software em todos os blocos o retrofit fica incompleto e a integração com o CFTV não fecha.",
      priority: "alta",
    },
    {
      icon: "check",
      title: "Fechar o controle de acesso nos ônibus",
      description:
        "O retrofit das catracas nos blocos está concluído. Falta o reconhecimento facial nos ônibus — último gap do sistema novo.",
      priority: "alta",
    },
    {
      icon: "star",
      title: "Tratar a vacância do Bloco 8",
      description:
        "Ocupação geral em 90,66% (660/728), mas o Evolution I está em 64,29% (18/28). É o principal ponto de atenção comercial do mês.",
      priority: "alta",
    },
    {
      icon: "energy",
      title: "Investigar a falha de energia",
      description:
        "SLA de energia elétrica em 98% no mês — houve falta de abastecimento. Elevadores também em 98%. Água, acesso, gerador e ar-condicionado em 100%.",
      priority: "media",
    },
    {
      icon: "warning",
      title: "Renovar Vitel, D4Sign e Eletromidia",
      description:
        "Três contratos vigentes estão em fase de renovação/negociação. Evitar lapso operacional ou comercial na virada.",
      priority: "media",
    },
    {
      icon: "leaf",
      title: "Manter o saving da usina solar",
      description:
        "O tratamento anticorrosivo das estruturas do Bloco 9 foi concluído. Seguir acompanhando o Saving Plan mensal das usinas fotovoltaicas.",
      priority: "baixa",
    },
  ],
};

/** Relatório gerencial Vista Guanabara — Maio/2026 (fonte: CBRE, Felipe Rocha). */
export const vgMay2026Report: ManagementReportData = {
  kpis: {
    occupancyRate: 60.33,
    activeCompanies: 11,
    dailyFixedPop: 1226,
    dailyVisitors: 30,
    leasableAreaM2: 30324,
    ordinaryBalanceBRL: 738878,
    waterConsumptionM3: 0,
    waterSavingsPctYoY: 0,
  },
  overview: {
    location:
      "Av. Barão de Tefé, 34 (esquina com Av. Venezuela) — Saúde, Rio de Janeiro – RJ",
    floors:
      "2 torres · 17 andares privativos (5º–21º) · 1 térreo · 4 embasamentos · 4 subsolos · operação 24h",
    leasableArea: "30.324 m² privativa (BOMA) · 51.791 m² construída",
    heliport: "Sim — em fase de homologação",
    certification: "LEED CS Gold · LEED O&M Gold · Fitwel",
    garage:
      "382 vagas (227 no subsolo + 155 no térreo) · repasse Net Park em maio: R$ 9.781",
  },
  tenants: [
    { floor: "5º", names: "AMIL (UHG Brasil) — 1.758 m² · GTIS" },
    { floor: "6º", names: "COMPUTER (A) 224 m² · restante vago (GTIS)" },
    { floor: "7º", names: "Vago — 1.762 m² (GTIS)" },
    { floor: "8º", names: "AMIL (UHG Brasil) — 1.752 m² · GTIS" },
    { floor: "9º", names: "MULTICOM (A) · restante vago (Autonomy)" },
    { floor: "10º", names: "Vago — 1.740 m² (Autonomy)" },
    { floor: "11º", names: "AGEA – REGENERA (1101A/1102A) · restante vago (Autonomy)" },
    { floor: "12º", names: "AMIL (UHG Brasil) — 1.724 m² · Autonomy" },
    { floor: "13º", names: "INVEST RIO (A) · restante vago (Autonomy)" },
    { floor: "14º–15º", names: "CASA GRANADO (lajes inteiras · Autonomy)" },
    { floor: "16º", names: "GENERALI · fração vaga Autonomy (B)" },
    { floor: "17º", names: "CASA GRANADO (GTIS + Autonomy)" },
    { floor: "18º", names: "ÉVORA (1801) · 1802 vago (GTIS)" },
    { floor: "19º", names: "BAHIA HOLDING — 1.811 m² · GTIS" },
    { floor: "20º–21º", names: "BBM BOCOM — lajes inteiras · GTIS" },
    { floor: "Loja 101", names: "Saint Pierre / Deguster Prime — 406 m² (Autonomy)" },
  ],
  financial: {
    realizedBRL: "R$ 1,62M",
    deviationPct: "-4,4%",
    accumulatedSavingsBRL: "R$ 77K",
    defaultsNote:
      "Março: boleto pago só em 01/04/2026. Abril: pago só em 04/05/2026. Maio: emissões ordinária/fundos bateram 100% o previsto (R$ 1.579.931,46).",
    observations:
      "Conta ordinária Bradesco 3380/3743-5. Emissões maio: ordinária R$ 738.878, contingência R$ 14.778, proprietário R$ 54.098, privativo/reembolsável R$ 772.178. Ordinária realizada: crédito R$ 739.739 vs débito R$ 772.411 (−4,4%). Consolidado 3 meses — mar despesa R$ 1,49M / receita R$ 1,47M; abr R$ 1,55M / R$ 1,60M; mai R$ 1,55M / R$ 1,62M (folga R$ 77K). Mix ordinária: manutenção 39%, segurança 33%, limpeza 10%, admin 9%. Repasse Net Park maio R$ 9.781.",
  },
  investments: {
    completed: [
      { name: "Substituição de lâmpadas na garagem G4", value: "—" },
      { name: "Lâmpada na escada de emergência 02 (3º subsolo)", value: "—" },
      { name: "Reparo da maçaneta — corredor do banheiro feminino (15º)", value: "—" },
      { name: "Reparo da dobradiça magnética — banheiro masculino (19º)", value: "—" },
      { name: "Lâmpada LED 12 W — banheiro masculino (15º)", value: "—" },
      { name: "Retirada de entulho da garagem SS4", value: "—" },
      { name: "Reparo da caixa de escoamento dos vidros (lateral L'Oréal, térreo)", value: "—" },
      { name: "Limpeza da caixa de gordura — térreo Av. Venezuela", value: "—" },
      { name: "Limpeza do terraço técnico da garagem G4", value: "—" },
    ],
    inProgress: [
      { name: "Homologação do heliponto", value: "Em andamento" },
      { name: "Contratos aguardando retorno jurídico", value: "8" },
      { name: "11 documentos OK em renovação", value: "11 docs" },
    ],
    totalInvestedBRL: "Benfeitorias do mês sem valor no PDF",
  },
  consumption: {
    water: {
      previous: 0,
      current: 0,
      changePct: 0,
      note: "Histórico 12 meses ~1.000–1.300 m³/mês, com sanitário de reúso como maior fatia. WUI em alta de jul/25 a mai/26. Total exato de maio só no gráfico.",
    },
    energy: {
      previous: 0,
      current: 0,
      changePct: 0,
      note: "Mercado Livre. Barras de 12 meses (AC + sala + CAC); EUI sobe de ~55 em 2025 para ~80 em 2026. Pico horário 10h–17h. kWh de maio só no gráfico.",
    },
    source:
      "Relatório gerencial CBRE — Cond. Vista Guanabara · Maio/2026 · Felipe Rocha",
  },
  maintenance: {
    executed: [
      "Corretivas Temon em maio: 121 (elétrica 54, civil 54, hidráulica 13)",
      "Preventivas Temon: elétrica 42/42 e hidráulica 42/42 (100%)",
      "Elevadores (abr/26): 9 chamados — G2 3, G3 2, serviço 2, A3 1, B1 1; falhas em porta 33% e caixa de corrida 22%",
      "A3 ficou meses fora e ainda puxa o índice; tendência de melhora com a operação normalizada",
      "Benfeitorias: iluminação G4 e escada 3º SS, ferragens 15º/19º, LED 15º, entulho SS4, escoamento L'Oréal, caixa de gordura e terraço G4",
      "Documentos: 225 no total, 164 aplicáveis, 214 OK, 11 em renovação, 0 vencido",
      "Contratos: 38 assinados, 0 em assinatura, 8 aguardando jurídico",
      "Ativações: flores na recepção, treino de limpeza, treino geral, ação do Dia das Mães e comunicados de maio",
    ],
    scheduled2026: [
      { when: "Pendente", task: "Concluir a homologação do heliponto" },
      {
        when: "Jurídico",
        task: "Destravar 8 contratos aguardando retorno jurídico",
      },
      {
        when: "Docs",
        task: "Fechar a renovação dos 11 documentos OK / em renovação",
      },
      {
        when: "Acompanhar",
        task: "Índice do elevador A3 após o retorno à operação",
      },
      {
        when: "Comercial",
        task: "11.499 m² vagos (37,9%) — 7º, 10º e frações no 6º, 9º, 11º, 13º, 16º e 18º",
      },
    ],
  },
  recommendations: [
    {
      icon: "star",
      title: "Atacar a vacância de 37,9%",
      description:
        "Só 60,33% da área privativa está locada (18.294 de 30.324 m²). Andares inteiros vagos no 7º e 10º, mais frações no 6º, 9º, 11º, 13º, 16º e 18º. É o principal gap do ativo.",
      priority: "alta",
    },
    {
      icon: "warning",
      title: "Disciplinar boletos e fechar o jurídico",
      description:
        "Março e abril entraram atrasados. Há 8 contratos parados no jurídico e 11 documentos em renovação. Ordinária de maio fechou débito R$ 772K vs crédito R$ 740K.",
      priority: "alta",
    },
    {
      icon: "check",
      title: "Fechar a homologação do heliponto",
      description:
        "O equipamento existe e ainda está em homologação. Concluir libera um diferencial operacional do ativo.",
      priority: "media",
    },
    {
      icon: "energy",
      title: "Acompanhar A3, EUI e WUI",
      description:
        "O A3 puxou o índice por meses parado (9 chamados em abril, portas 33%). EUI de energia ~80 e WUI de água em alta — vale cruzar com o Mercado Livre e o reúso.",
      priority: "media",
    },
    {
      icon: "leaf",
      title: "Valorizar LEED, Fitwel e a base locada",
      description:
        "AMIL, Granado, Generali, BBM Bocom e Bahia Holding já sustentam o prédio. LEED CS/O&M Gold e Fitwel ajudam na conversa para preencher os 11,5 mil m² vagos.",
      priority: "baixa",
    },
  ],
};
