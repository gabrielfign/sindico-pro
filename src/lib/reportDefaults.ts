import type { ManagementReportData } from "./managementReport";

export const blankReport: ManagementReportData = {
  kpis: {
    occupancyRate: 0,
    activeCompanies: 0,
    dailyFixedPop: 0,
    dailyVisitors: 0,
    leasableAreaM2: 0,
    ordinaryBalanceBRL: 0,
    waterConsumptionM3: 0,
    waterSavingsPctYoY: 0,
  },
  overview: {
    location: "",
    floors: "",
    leasableArea: "",
    heliport: "",
    certification: "",
    garage: "",
  },
  tenants: [],
  financial: {
    realizedBRL: "",
    deviationPct: "",
    accumulatedSavingsBRL: "",
    defaultsNote: "",
    observations: "",
  },
  investments: {
    completed: [],
    inProgress: [],
    totalInvestedBRL: "",
  },
  consumption: {
    water: { previous: 0, current: 0, changePct: 0 },
    energy: { previous: 0, current: 0, changePct: 0 },
    source: "",
  },
  maintenance: {
    executed: [],
    scheduled2026: [],
  },
  recommendations: [],
};
