/**
 * Utilitários de período para filtros do Dashboard TrackFlow.
 * Calcula intervalo atual e intervalo anterior equivalente para comparação.
 */

export const DASHBOARD_PERIODS = {
  TODAY: "today",
  YESTERDAY: "yesterday",
  LAST_7_DAYS: "last7days",
  LAST_30_DAYS: "last30days",
  THIS_MONTH: "thisMonth",
  LAST_MONTH: "lastMonth",
  CUSTOM: "custom",
};

export const PERIOD_OPTIONS = [
  { id: DASHBOARD_PERIODS.TODAY, label: "Hoje" },
  { id: DASHBOARD_PERIODS.YESTERDAY, label: "Ontem" },
  { id: DASHBOARD_PERIODS.LAST_7_DAYS, label: "Últimos 7 dias" },
  { id: DASHBOARD_PERIODS.LAST_30_DAYS, label: "Últimos 30 dias" },
  { id: DASHBOARD_PERIODS.THIS_MONTH, label: "Este mês" },
  { id: DASHBOARD_PERIODS.LAST_MONTH, label: "Mês anterior" },
  { id: DASHBOARD_PERIODS.CUSTOM, label: "Personalizado" },
];

const DEFAULT_TIMEZONE =
  (typeof process !== "undefined" && process.env?.APP_TIMEZONE) ||
  "America/Sao_Paulo";

function getZonedDateParts(date, timeZone = DEFAULT_TIMEZONE) {
  const d = new Date(date);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(d);

  const map = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }

  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: map.hour === "24" ? 0 : Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

function getTimeZoneOffsetMs(date, timeZone = DEFAULT_TIMEZONE) {
  const p = getZonedDateParts(date, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const roundedOriginal = Math.floor(new Date(date).getTime() / 1000) * 1000;
  return asUtc - roundedOriginal;
}

function buildZonedDate(year, month, day, hour, minute, second, ms, timeZone = DEFAULT_TIMEZONE) {
  const approx = new Date(Date.UTC(year, month - 1, day, hour, minute, second, ms));
  const offset = getTimeZoneOffsetMs(approx, timeZone);
  return new Date(approx.getTime() - offset);
}

function startOfDay(date, timeZone = DEFAULT_TIMEZONE) {
  const { year, month, day } = getZonedDateParts(date, timeZone);
  return buildZonedDate(year, month, day, 0, 0, 0, 0, timeZone);
}

function endOfDay(date, timeZone = DEFAULT_TIMEZONE) {
  const { year, month, day } = getZonedDateParts(date, timeZone);
  return buildZonedDate(year, month, day, 23, 59, 59, 999, timeZone);
}

function addDays(date, days, timeZone = DEFAULT_TIMEZONE) {
  const { year, month, day } = getZonedDateParts(date, timeZone);
  const shifted = new Date(Date.UTC(year, month - 1, day + days, 12, 0, 0, 0));
  return startOfDay(shifted, timeZone);
}

/**
 * Resolve as datas de início e fim do período atual e do período anterior equivalente.
 */
export function resolvePeriodRange(period, customStart, customEnd, now = new Date()) {
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const nowParts = getZonedDateParts(now);

  let startDate = todayStart;
  let endDate = todayEnd;

  switch (period) {
    case DASHBOARD_PERIODS.YESTERDAY: {
      const yesterday = addDays(todayStart, -1);
      startDate = startOfDay(yesterday);
      endDate = endOfDay(yesterday);
      break;
    }
    case DASHBOARD_PERIODS.LAST_7_DAYS: {
      startDate = addDays(todayStart, -6);
      endDate = todayEnd;
      break;
    }
    case DASHBOARD_PERIODS.LAST_30_DAYS: {
      startDate = addDays(todayStart, -29);
      endDate = todayEnd;
      break;
    }
    case DASHBOARD_PERIODS.THIS_MONTH: {
      startDate = buildZonedDate(nowParts.year, nowParts.month, 1, 0, 0, 0, 0);
      endDate = todayEnd;
      break;
    }
    case DASHBOARD_PERIODS.LAST_MONTH: {
      const prevMonthRef = new Date(Date.UTC(nowParts.year, nowParts.month - 2, 1, 12, 0, 0));
      const lastDayPrevMonth = new Date(Date.UTC(nowParts.year, nowParts.month - 1, 0, 12, 0, 0));
      const startParts = getZonedDateParts(prevMonthRef);
      const endParts = getZonedDateParts(lastDayPrevMonth);
      startDate = buildZonedDate(startParts.year, startParts.month, 1, 0, 0, 0, 0);
      endDate = buildZonedDate(endParts.year, endParts.month, endParts.day, 23, 59, 59, 999);
      break;
    }
    case DASHBOARD_PERIODS.CUSTOM: {
      const startMatch = customStart ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(customStart).trim()) : null;
      const endMatch = customEnd ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(customEnd).trim()) : null;

      if (startMatch && endMatch) {
        const sY = Number(startMatch[1]);
        const sM = Number(startMatch[2]);
        const sD = Number(startMatch[3]);
        const eY = Number(endMatch[1]);
        const eM = Number(endMatch[2]);
        const eD = Number(endMatch[3]);
        const parsedStart = buildZonedDate(sY, sM, sD, 0, 0, 0, 0);
        const parsedEnd = buildZonedDate(eY, eM, eD, 23, 59, 59, 999);

        if (parsedStart <= parsedEnd) {
          startDate = parsedStart;
          endDate = parsedEnd;
        } else {
          startDate = buildZonedDate(eY, eM, eD, 0, 0, 0, 0);
          endDate = buildZonedDate(sY, sM, sD, 23, 59, 59, 999);
        }
      } else {
        startDate = addDays(todayStart, -6);
        endDate = todayEnd;
      }
      break;
    }
    case DASHBOARD_PERIODS.TODAY:
    default: {
      startDate = todayStart;
      endDate = todayEnd;
      break;
    }
  }

  // Período anterior com a mesma duração em dias para comparação justa
  const durationMs = Math.max(endDate.getTime() - startDate.getTime(), 1);
  const prevEndDate = new Date(startDate.getTime() - 1);
  const prevStartDate = startOfDay(new Date(prevEndDate.getTime() - durationMs + 1));

  return {
    startDate,
    endDate,
    prevStartDate,
    prevEndDate,
  };
}

/**
 * Gera lista contínua de chaves YYYY-MM-DD entre startDate e endDate.
 */
export function buildDailyKeys(startDate, endDate) {
  const keys = [];
  let cursor = startOfDay(startDate);
  const limit = startOfDay(endDate);

  // Limite de segurança de 366 dias para evitar loops excessivos
  let guard = 0;
  while (cursor <= limit && guard < 366) {
    const { year, month, day } = getZonedDateParts(cursor);
    const mm = String(month).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    keys.push({
      key: `${year}-${mm}-${dd}`,
      label: `${dd}/${mm}`,
    });
    cursor = addDays(cursor, 1);
    guard += 1;
  }

  return keys;
}

export function toDateKey(dateValue) {
  const { year, month, day } = getZonedDateParts(dateValue);
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

export const CHART_GRANULARITIES = {
  DAILY: "daily",
  WEEKLY: "weekly",
  MONTHLY: "monthly",
};

function startOfWeekMonday(date) {
  const { year, month, day } = getZonedDateParts(date);
  const utcMidday = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const dayOfWeek = utcMidday.getUTCDay(); // 0 = Dom, 1 = Seg...
  const diff = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  return addDays(utcMidday, diff);
}

export function toBucketKey(dateValue, granularity = CHART_GRANULARITIES.DAILY) {
  if (granularity === CHART_GRANULARITIES.MONTHLY) {
    const { year, month } = getZonedDateParts(dateValue);
    return `${year}-${String(month).padStart(2, "0")}`;
  }
  if (granularity === CHART_GRANULARITIES.WEEKLY) {
    return toDateKey(startOfWeekMonday(dateValue));
  }
  return toDateKey(dateValue);
}

/**
 * Gera lista contínua de buckets (diário, semanal ou mensal) entre startDate e endDate.
 */
export function buildTimeBuckets(
  startDate,
  endDate,
  granularity = CHART_GRANULARITIES.DAILY
) {
  if (granularity === CHART_GRANULARITIES.MONTHLY) {
    const buckets = [];
    const s = getZonedDateParts(startDate);
    const e = getZonedDateParts(endDate);
    let y = s.year;
    let m = s.month;
    let guard = 0;
    while ((y < e.year || (y === e.year && m <= e.month)) && guard < 60) {
      const mm = String(m).padStart(2, "0");
      buckets.push({
        key: `${y}-${mm}`,
        label: `${mm}/${y}`,
      });
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
      guard += 1;
    }
    return buckets;
  }

  if (granularity === CHART_GRANULARITIES.WEEKLY) {
    const buckets = [];
    let cursor = startOfWeekMonday(startDate);
    const limit = startOfWeekMonday(endDate);
    let guard = 0;
    while (cursor <= limit && guard < 104) {
      const key = toDateKey(cursor);
      const { month, day } = getZonedDateParts(cursor);
      const dd = String(day).padStart(2, "0");
      const mm = String(month).padStart(2, "0");
      buckets.push({
        key,
        label: `Sem ${dd}/${mm}`,
      });
      cursor = addDays(cursor, 7);
      guard += 1;
    }
    return buckets;
  }

  return buildDailyKeys(startDate, endDate);
}
