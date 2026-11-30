/**
 * A booking is "completed" only once the tour is over: after its last day has
 * finished in Bhutan (UTC+6). Dates are stored as midnight UTC of the calendar
 * day, so a booking ending on the 13th finishes at 00:00 Bhutan time on the 14th,
 * which is 18:00 UTC on the 13th.
 */
const END_OF_DAY_OFFSET_MS = 18 * 3_600_000;

export function completableFrom(endDate: Date): Date {
  return new Date(endDate.getTime() + END_OF_DAY_OFFSET_MS);
}

export function hasEnded(endDate: Date, now: Date = new Date()): boolean {
  return now.getTime() >= completableFrom(endDate).getTime();
}

/** Only a confirmed booking whose tour has ended can be marked completed. */
export function canMarkCompleted(status: string, endDate: Date, now: Date = new Date()): boolean {
  return status === "CONFIRMED" && hasEnded(endDate, now);
}

/** The refusal shown when someone tries to complete a booking too early. */
export function completeTooEarlyMessage(endDate: Date): string {
  const day = endDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return `A booking can only be marked completed after its last day (${day}).`;
}
