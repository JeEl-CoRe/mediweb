import { prisma } from "@/lib/db";
import { compareAcceptedQueueOrder } from "@/lib/queue-order";
import {
  AppointmentStatus,
  AppointmentType,
  HospitalApprovalStatus,
} from "@/lib/generated/prisma/client";

export const AVG_CONSULTATION_MINUTES = 15;

export interface DoctorQueuePreview {
  date: string;
  aheadCount: number;
  expectedQueueNumber: number;
  avgMinutesPerPatient: number;
  estimatedWaitMinutes: number;
  estimatedTurnIso: string | null;
  isToday: boolean;
}

export interface AppointmentQueuePosition {
  aheadCount: number;
  queueNumber: number;
  avgMinutesPerPatient: number;
  estimatedWaitMinutes: number;
  estimatedTurnIso: string | null;
  isToday: boolean;
}

export function formatUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function getUtcDayBounds(dateInput: string | Date): {
  dateKey: string;
  start: Date;
  end: Date;
  isToday: boolean;
} {
  const dateKey =
    typeof dateInput === "string"
      ? dateInput.slice(0, 10)
      : formatUtcDateKey(dateInput);

  const start = new Date(`${dateKey}T00:00:00.000Z`);
  const end = new Date(`${dateKey}T23:59:59.999Z`);
  const todayKey = formatUtcDateKey(new Date());

  return {
    dateKey,
    start,
    end,
    isToday: dateKey === todayKey,
  };
}

/**
 * Returns ONLY numeric queue counts & ETA for a hospital doctor on a given date.
 * Never exposes other patients' identities or clinical details.
 */
export async function getDoctorQueuePreview(params: {
  hospitalId: string;
  doctorId: string;
  dateStr?: string;
}): Promise<DoctorQueuePreview | null> {
  const doctor = await prisma.doctorProfile.findFirst({
    where: {
      id: params.doctorId,
      hospitalId: params.hospitalId,
      user: { isActive: true },
      hospital: {
        isConnected: true,
        approvalStatus: HospitalApprovalStatus.APPROVED,
      },
    },
    select: { id: true },
  });

  if (!doctor) return null;

  const rawDate =
    params.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(params.dateStr)
      ? params.dateStr
      : formatUtcDateKey(new Date());

  const { dateKey, start, end, isToday } = getUtcDayBounds(rawDate);
  if (Number.isNaN(start.getTime())) return null;

  const aheadCount = await prisma.appointment.count({
    where: {
      hospitalId: params.hospitalId,
      doctorId: params.doctorId,
      type: AppointmentType.DOCTOR,
      status: {
        in: [AppointmentStatus.PENDING, AppointmentStatus.ACCEPTED],
      },
      scheduledAt: {
        gte: start,
        lte: end,
      },
    },
  });

  const estimatedWaitMinutes = aheadCount * AVG_CONSULTATION_MINUTES;
  const estimatedTurnIso = isToday
    ? new Date(Date.now() + estimatedWaitMinutes * 60_000).toISOString()
    : null;

  return {
    date: dateKey,
    aheadCount,
    expectedQueueNumber: aheadCount + 1,
    avgMinutesPerPatient: AVG_CONSULTATION_MINUTES,
    estimatedWaitMinutes,
    estimatedTurnIso,
    isToday,
  };
}

/**
 * Computes the live queue position for a specific active DOCTOR appointment
 * using the exact same FIFO ordering as the Doctor & Receptionist queues:
 * - ACCEPTED appointments on the same day ordered by (handledAt ?? createdAt) ASC
 * - PENDING appointments sit strictly behind all ACCEPTED appointments, ordered by createdAt ASC
 */
export async function computeAppointmentQueuePosition(params: {
  appointmentId: string;
  hospitalId: string;
  doctorId: string;
  scheduledAt: Date;
  createdAt: Date;
}): Promise<AppointmentQueuePosition> {
  const { start, end, isToday } = getUtcDayBounds(params.scheduledAt);

  const activeRows = await prisma.appointment.findMany({
    where: {
      hospitalId: params.hospitalId,
      doctorId: params.doctorId,
      type: AppointmentType.DOCTOR,
      status: {
        in: [AppointmentStatus.PENDING, AppointmentStatus.ACCEPTED],
      },
      scheduledAt: {
        gte: start,
        lte: end,
      },
    },
    select: {
      id: true,
      status: true,
      scheduledAt: true,
      handledAt: true,
      createdAt: true,
    },
  });

  const acceptedRows = activeRows
    .filter((r) => r.status === AppointmentStatus.ACCEPTED)
    .sort(compareAcceptedQueueOrder);

  const pendingRows = activeRows
    .filter((r) => r.status === AppointmentStatus.PENDING)
    .sort((a, b) => {
      const diff = a.createdAt.getTime() - b.createdAt.getTime();
      return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });

  const ordered = [...acceptedRows, ...pendingRows];
  const idx = ordered.findIndex((r) => r.id === params.appointmentId);
  const aheadCount = idx >= 0 ? idx : ordered.length;

  const estimatedWaitMinutes = aheadCount * AVG_CONSULTATION_MINUTES;
  const estimatedTurnIso = isToday
    ? new Date(Date.now() + estimatedWaitMinutes * 60_000).toISOString()
    : null;

  return {
    aheadCount,
    queueNumber: aheadCount + 1,
    avgMinutesPerPatient: AVG_CONSULTATION_MINUTES,
    estimatedWaitMinutes,
    estimatedTurnIso,
    isToday,
  };
}
