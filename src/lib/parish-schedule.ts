export interface ParishScheduleConfig {
  sundayMasses: string;
  weekdayMasses: string;
  saturdayMasses: string;
  officeHours: string;
}

export const DEFAULT_PARISH_PHONE =
  "9028094525 (Parish Priest's temporary number while serving at the parish)";

export const DEFAULT_PARISH_EMAIL = "sfxchinchwad1972@gmail.com";

export const DEFAULT_PARISH_SCHEDULE: ParishScheduleConfig = {
  sundayMasses: "7:00 AM · 8:15 AM · 9:30 AM · 6:30 PM",
  weekdayMasses: "7:00 AM · 6:30 PM",
  saturdayMasses: "7:00 AM · 6:30 PM (Anticipated Sunday Mass — Marathi)",
  officeHours: "Saturday: 9:30 AM – 12:00 PM\nSunday: 8:00 AM – 12:00 PM",
};

export function parseParishSchedule(raw: string | null | undefined): ParishScheduleConfig {
  if (!raw) return DEFAULT_PARISH_SCHEDULE;
  try {
    const parsed = JSON.parse(raw) as Partial<ParishScheduleConfig>;
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      (parsed.sundayMasses || parsed.weekdayMasses || parsed.saturdayMasses || parsed.officeHours)
    ) {
      return {
        sundayMasses: parsed.sundayMasses?.trim() || DEFAULT_PARISH_SCHEDULE.sundayMasses,
        weekdayMasses: parsed.weekdayMasses?.trim() || DEFAULT_PARISH_SCHEDULE.weekdayMasses,
        saturdayMasses: parsed.saturdayMasses?.trim() || DEFAULT_PARISH_SCHEDULE.saturdayMasses,
        officeHours: parsed.officeHours?.trim() || DEFAULT_PARISH_SCHEDULE.officeHours,
      };
    }
  } catch {
    // Legacy plain-text summary; fall back to structured defaults
  }
  return DEFAULT_PARISH_SCHEDULE;
}

export function serializeParishSchedule(cfg: ParishScheduleConfig): string {
  return JSON.stringify({
    sundayMasses: cfg.sundayMasses.trim(),
    weekdayMasses: cfg.weekdayMasses.trim(),
    saturdayMasses: cfg.saturdayMasses.trim(),
    officeHours: cfg.officeHours.trim(),
  });
}

export function resolveParishPhone(raw: string | null | undefined): string {
  const val = raw?.trim();
  if (!val || val === "020 2747 2862" || val === "To be updated by Parish Office") {
    return DEFAULT_PARISH_PHONE;
  }
  return val;
}

export function resolveParishEmail(raw: string | null | undefined): string {
  const val = raw?.trim();
  if (!val || val === "parish@sfxchinchwad.org" || val === "parish@example.org") {
    return DEFAULT_PARISH_EMAIL;
  }
  return val;
}
