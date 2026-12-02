/** 🔧 The shop's time zone: order times and "Today" use London time, wherever the server runs. */
export const SHOP_TIME_ZONE = "Europe/London";

const DAY_MS = 86_400_000;

const dayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: SHOP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const clock = new Intl.DateTimeFormat("en-GB", {
  timeZone: SHOP_TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
});
const shortDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: SHOP_TIME_ZONE,
  day: "numeric",
  month: "short",
});
const fullParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: SHOP_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** "Today 14:32", "Yesterday 09:10" or "3 Dec 18:05", in London time. */
export function formatOrderTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const day = dayKey.format(date);
  const time = clock.format(date);
  if (day === dayKey.format(now)) {
    return `Today ${time}`;
  }
  if (day === dayKey.format(new Date(now.getTime() - DAY_MS))) {
    return `Yesterday ${time}`;
  }
  return `${shortDate.format(date)} ${time}`;
}

/** How far London's clock is ahead of UTC at a moment (0 in winter, 1 hour in summer). */
function londonOffsetMs(date: Date): number {
  const p = Object.fromEntries(
    fullParts.formatToParts(date).map((part) => [part.type, part.value]),
  );
  const asUtc = Date.UTC(
    Number(p.year),
    Number(p.month) - 1,
    Number(p.day),
    Number(p.hour),
    Number(p.minute),
    Number(p.second),
  );
  return asUtc - date.getTime();
}

/** Midnight in London on a given date, as an ISO time (handles summer time). */
function londonMidnight(year: number, month: number, day: number): string {
  const utcMidnight = Date.UTC(year, month - 1, day);
  return new Date(utcMidnight - londonOffsetMs(new Date(utcMidnight))).toISOString();
}

/** Today's date in London as [year, month, day]. */
function londonToday(now: Date): [number, number, number] {
  const [year = 1970, month = 1, day = 1] = dayKey.format(now).split("-").map(Number);
  return [year, month, day];
}

/** Midnight at the start of today in London, as an ISO time. */
export function startOfShopDay(now: Date = new Date()): string {
  return londonMidnight(...londonToday(now));
}

/** Midnight on the 1st of this month in London, as an ISO time. */
export function startOfShopMonth(now: Date = new Date()): string {
  const [year, month] = londonToday(now);
  return londonMidnight(year, month, 1);
}

/** The moment exactly `days` days ago, as an ISO time. */
export function daysAgo(days: number, now: Date = new Date()): string {
  return new Date(now.getTime() - days * DAY_MS).toISOString();
}
