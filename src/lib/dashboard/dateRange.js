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

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/**
 * Resolve as datas de início e fim do período atual e do período anterior equivalente.
 */
export function resolvePeriodRange(period, customStart, customEnd, now = new Date()) {
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);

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
      startDate = startOfDay(addDays(todayStart, -6));
      endDate = todayEnd;
      break;
    }
    case DASHBOARD_PERIODS.LAST_30_DAYS: {
      startDate = startOfDay(addDays(todayStart, -29));
      endDate = todayEnd;
      break;
    }
    case DASHBOARD_PERIODS.THIS_MONTH: {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      endDate = todayEnd;
      break;
    }
    case DASHBOARD_PERIODS.LAST_MONTH: {
      startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      endDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
      break;
    }
    case DASHBOARD_PERIODS.CUSTOM: {
      const parsedStart = customStart ? new Date(`${customStart}T00:00:00`) : null;
      const parsedEnd = customEnd ? new Date(`${customEnd}T23:59:59.999`) : null;

      if (
        parsedStart &&
        parsedEnd &&
        !Number.isNaN(parsedStart.getTime()) &&
        !Number.isNaN(parsedEnd.getTime())
      ) {
        if (parsedStart <= parsedEnd) {
          startDate = parsedStart;
          endDate = parsedEnd;
        } else {
          startDate = startOfDay(parsedEnd);
          endDate = endOfDay(parsedStart);
        }
      } else {
        startDate = startOfDay(addDays(todayStart, -6));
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
  const cursor = startOfDay(startDate);
  const limit = startOfDay(endDate);

  // Limite de segurança de 366 dias para evitar loops excessivos
  let guard = 0;
  while (cursor <= limit && guard < 366) {
    const year = cursor.getFullYear();
    const month = String(cursor.getMonth() + 1).padStart(2, "0");
    const day = String(cursor.getDate()).padStart(2, "0");
    keys.push({
      key: `${year}-${month}-${day}`,
      label: `${day}/${month}`,
    });
    cursor.setDate(cursor.getDate() + 1);
    guard += 1;
  }

  return keys;
}

export function toDateKey(dateValue) {
  const d = new Date(dateValue);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export const CHART_GRANULARITIES = {
  DAILY: "daily",
  WEEKLY: "weekly",
  MONTHLY: "monthly",
};

function startOfWeekMonday(date) {
  const d = startOfDay(date);
  const day = d.getDay(); // 0 = Dom, 1 = Seg...
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export function toBucketKey(dateValue, granularity = CHART_GRANULARITIES.DAILY) {
  const d = new Date(dateValue);
  if (granularity === CHART_GRANULARITIES.MONTHLY) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    return `${year}-${month}`;
  }
  if (granularity === CHART_GRANULARITIES.WEEKLY) {
    return toDateKey(startOfWeekMonday(d));
  }
  return toDateKey(d);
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
    const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
    const limit = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
    let guard = 0;
    while (cursor <= limit && guard < 60) {
      const year = cursor.getFullYear();
      const month = String(cursor.getMonth() + 1).padStart(2, "0");
      buckets.push({
        key: `${year}-${month}`,
        label: `${month}/${year}`,
      });
      cursor.setMonth(cursor.getMonth() + 1);
      guard += 1;
    }
    return buckets;
  }

  if (granularity === CHART_GRANULARITIES.WEEKLY) {
    const buckets = [];
    const cursor = startOfWeekMonday(startDate);
    const limit = startOfWeekMonday(endDate);
    let guard = 0;
    while (cursor <= limit && guard < 104) {
      const key = toDateKey(cursor);
      const day = String(cursor.getDate()).padStart(2, "0");
      const month = String(cursor.getMonth() + 1).padStart(2, "0");
      buckets.push({
        key,
        label: `Sem ${day}/${month}`,
      });
      cursor.setDate(cursor.getDate() + 7);
      guard += 1;
    }
    return buckets;
  }

  return buildDailyKeys(startDate, endDate);
}
