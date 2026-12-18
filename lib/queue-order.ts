export interface QueueSortableAppointment {
  id: string;
  scheduledAt: Date | string;
  handledAt?: Date | string | null;
  createdAt: Date | string;
}

export function getQueueDateKey(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toISOString().slice(0, 10);
}

export function getQueueAdmissionMs(appt: QueueSortableAppointment): number {
  const raw = appt.handledAt ?? appt.createdAt;
  return (typeof raw === "string" ? new Date(raw) : raw).getTime();
}

/**
 * Single source of truth for strict FIFO ordering of active ACCEPTED doctor consultations:
 * 1. Appointment calendar day (YYYY-MM-DD ASC) — today's visits always come before future dates.
 * 2. Queue admission time (handledAt ?? createdAt ASC) — exact moment the patient entered
 *    the accepted queue (Walk-In registration or Receptionist Accept), preventing any new
 *    App or Walk-In booking from cutting ahead of earlier waiting or in-cabin patients.
 * 3. createdAt ASC, then id ASC — deterministic tiebreaker.
 */
export function compareAcceptedQueueOrder(
  a: QueueSortableAppointment,
  b: QueueSortableAppointment
): number {
  const dayDiff = getQueueDateKey(a.scheduledAt).localeCompare(
    getQueueDateKey(b.scheduledAt)
  );
  if (dayDiff !== 0) return dayDiff;

  const admDiff = getQueueAdmissionMs(a) - getQueueAdmissionMs(b);
  if (admDiff !== 0) return admDiff;

  const aCreated =
    typeof a.createdAt === "string"
      ? new Date(a.createdAt).getTime()
      : a.createdAt.getTime();
  const bCreated =
    typeof b.createdAt === "string"
      ? new Date(b.createdAt).getTime()
      : b.createdAt.getTime();
  if (aCreated !== bCreated) return aCreated - bCreated;

  return a.id.localeCompare(b.id);
}
