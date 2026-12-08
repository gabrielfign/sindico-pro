export interface AiFilledAgendaItem {
  groupName: string;
  category: string;
  description: string;
  dueDate: string | null;
}

export interface AiFilledMeetingAction {
  category: string;
  description: string;
  dueDate: string | null;
}

export interface AiReportFillResult {
  agendaType: "" | "acompanhamento" | "reuniao";
  meetingType: string;
  title: string;
  summary: string;
  visitDate: string | null;
  agendaItems: AiFilledAgendaItem[];
  meetingActions: AiFilledMeetingAction[];
}
