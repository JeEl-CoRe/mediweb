import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/db";
import { Prisma, Role } from "@/lib/generated/prisma/client";

export const WALKIN_EMAIL_DOMAIN = "@walkin.mediweb.local";

export function normalizePatientName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

export function normalizePhoneKey(phone: string | null | undefined): string {
  if (!phone) return "";
  const digits = phone.replace(/\D/g, "");
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

export function isWalkInEmail(email: string): boolean {
  return email.toLowerCase().endsWith(WALKIN_EMAIL_DOMAIN);
}

export function isWalkInAppointmentNumber(appointmentNumber: string): boolean {
  return appointmentNumber.toUpperCase().startsWith("WLK-");
}

export function isWalkInVisit(
  appointmentNumber: string,
  patientEmail?: string | null
): boolean {
  if (isWalkInAppointmentNumber(appointmentNumber)) return true;
  if (patientEmail && isWalkInEmail(patientEmail)) return true;
  return false;
}

export function dateOfBirthFromAge(
  ageYears: number,
  referenceDate: Date = new Date()
): Date {
  const safeAge = Math.max(0, Math.min(130, Math.floor(ageYears)));
  return new Date(
    Date.UTC(
      referenceDate.getUTCFullYear() - safeAge,
      referenceDate.getUTCMonth(),
      referenceDate.getUTCDate()
    )
  );
}

export function computeAgeFromDob(
  dob: Date | null | undefined,
  referenceDate: Date = new Date()
): number | null {
  if (!dob) return null;
  let age = referenceDate.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = referenceDate.getUTCMonth() - dob.getUTCMonth();
  if (
    monthDiff < 0 ||
    (monthDiff === 0 && referenceDate.getUTCDate() < dob.getUTCDate())
  ) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

/**
 * Resolves the canonical Patient User record when a receptionist registers a walk-in.
 *
 * Matching order (prevents duplicate cards between App and Walk-In visits):
 * 1. Existing active PATIENT with same normalized name + same normalized phone
 *    (prefers registered App account over placeholder walk-in account).
 * 2. Existing registered App PATIENT with same normalized name
 *    (prefers one who has already visited this hospital).
 * 3. Existing Walk-In PATIENT with same normalized name who already visited this hospital.
 * 4. Otherwise creates a new passwordless walk-in patient record.
 */
export async function resolveOrCreatePatientForWalkIn(
  tx: Prisma.TransactionClient,
  params: {
    hospitalId: string;
    patientName: string;
    patientPhone: string;
  }
): Promise<{
  patientId: string;
  matchedExisting: boolean;
  linkedAppAccount: boolean;
}> {
  const targetNameKey = normalizePatientName(params.patientName);
  const targetPhoneKey = normalizePhoneKey(params.patientPhone);

  const candidates = await tx.user.findMany({
    where: {
      role: Role.PATIENT,
      isActive: true,
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      patientAppointments: {
        where: { hospitalId: params.hospitalId },
        select: { id: true },
        take: 1,
      },
      patientReports: {
        where: { hospitalId: params.hospitalId },
        select: { id: true },
        take: 1,
      },
      patientPrescriptions: {
        where: { hospitalId: params.hospitalId },
        select: { id: true },
        take: 1,
      },
    },
  });

  const sameName = candidates.filter(
    (u) => normalizePatientName(u.name) === targetNameKey
  );

  if (sameName.length > 0) {
    const hasHospitalHistory = (u: (typeof sameName)[number]): boolean =>
      u.patientAppointments.length > 0 ||
      u.patientReports.length > 0 ||
      u.patientPrescriptions.length > 0;

    // Priority 1: Same name + same phone (App account preferred)
    if (targetPhoneKey.length >= 7) {
      const sameNameAndPhone = sameName.filter(
        (u) => normalizePhoneKey(u.phone) === targetPhoneKey
      );
      const appExact = sameNameAndPhone.find((u) => !isWalkInEmail(u.email));
      if (appExact) {
        return {
          patientId: appExact.id,
          matchedExisting: true,
          linkedAppAccount: true,
        };
      }
      const walkInExact = sameNameAndPhone[0];
      if (walkInExact) {
        return {
          patientId: walkInExact.id,
          matchedExisting: true,
          linkedAppAccount: false,
        };
      }
    }

    // Priority 2: Same normalized name matching a registered App patient
    // (prefer one who has already visited this hospital)
    const appSameName = sameName.filter((u) => !isWalkInEmail(u.email));
    if (appSameName.length > 0) {
      const hospitalAppMatch =
        appSameName.find((u) => hasHospitalHistory(u)) ?? appSameName[0];

      // Backfill phone on OAuth/App account if it currently has none
      if (!hospitalAppMatch.phone && params.patientPhone.trim()) {
        await tx.user.update({
          where: { id: hospitalAppMatch.id },
          data: { phone: params.patientPhone.trim() },
        });
      }

      return {
        patientId: hospitalAppMatch.id,
        matchedExisting: true,
        linkedAppAccount: true,
      };
    }

    // Priority 3: Existing Walk-In patient with same normalized name at this hospital
    const hospitalWalkIn =
      sameName.find((u) => hasHospitalHistory(u)) ?? sameName[0];
    if (hospitalWalkIn) {
      return {
        patientId: hospitalWalkIn.id,
        matchedExisting: true,
        linkedAppAccount: false,
      };
    }
  }

  // Fallback: Create a new passwordless walk-in patient record
  const digits = params.patientPhone.replace(/\D/g, "");
  const uniqueSuffix = randomBytes(4).toString("hex");
  const walkInUser = await tx.user.create({
    data: {
      name: params.patientName.trim(),
      phone: params.patientPhone.trim(),
      email: `walkin.${digits.slice(-10)}.${uniqueSuffix}${WALKIN_EMAIL_DOMAIN}`,
      passwordHash: null,
      role: Role.PATIENT,
      isActive: true,
      patientProfile: {
        create: {},
      },
    },
    select: { id: true },
  });

  return {
    patientId: walkInUser.id,
    matchedExisting: false,
    linkedAppAccount: false,
  };
}

/**
 * Merges any existing placeholder Walk-In patient records matching the newly
 * registered App patient's normalized name (preferring exact phone match when
 * multiple exist) into the new App user inside the same transaction.
 */
export async function mergeMatchingWalkInsIntoAppUser(
  tx: Prisma.TransactionClient,
  params: {
    appUserId: string;
    name: string;
    phone?: string | null;
  }
): Promise<number> {
  const targetNameKey = normalizePatientName(params.name);
  if (!targetNameKey) return 0;

  const walkInCandidates = await tx.user.findMany({
    where: {
      role: Role.PATIENT,
      id: { not: params.appUserId },
      email: { endsWith: WALKIN_EMAIL_DOMAIN },
    },
    include: {
      patientProfile: true,
    },
  });

  const matchingWalkIns = walkInCandidates.filter(
    (u) => normalizePatientName(u.name) === targetNameKey
  );

  if (matchingWalkIns.length === 0) return 0;

  const appUser = await tx.user.findUnique({
    where: { id: params.appUserId },
    include: { patientProfile: true },
  });
  if (!appUser) return 0;

  let mergedCount = 0;

  for (const walkIn of matchingWalkIns) {
    // Re-point appointments, reports, and prescriptions to the App user
    await tx.appointment.updateMany({
      where: { patientId: walkIn.id },
      data: { patientId: appUser.id },
    });

    await tx.medicalReport.updateMany({
      where: { patientId: walkIn.id },
      data: { patientId: appUser.id },
    });

    await tx.prescription.updateMany({
      where: { patientId: walkIn.id },
      data: { patientId: appUser.id },
    });

    // Backfill phone if the App user doesn't have one yet (e.g. Google/Facebook signup)
    if (!appUser.phone && walkIn.phone) {
      await tx.user.update({
        where: { id: appUser.id },
        data: { phone: walkIn.phone },
      });
      appUser.phone = walkIn.phone;
    }

    // Preserve any clinical profile fields (and latest vitals) recorded on the walk-in profile
    if (walkIn.patientProfile) {
      const targetProfile = appUser.patientProfile;
      const walkInVitalsNewer =
        Boolean(walkIn.patientProfile.vitalsRecordedAt) &&
        (!targetProfile?.vitalsRecordedAt ||
          walkIn.patientProfile.vitalsRecordedAt!.getTime() >
            targetProfile.vitalsRecordedAt.getTime());

      const patch = {
        dateOfBirth:
          targetProfile?.dateOfBirth ?? walkIn.patientProfile.dateOfBirth,
        gender: targetProfile?.gender ?? walkIn.patientProfile.gender,
        bloodGroup:
          targetProfile?.bloodGroup ?? walkIn.patientProfile.bloodGroup,
        address: targetProfile?.address ?? walkIn.patientProfile.address,
        emergencyContact:
          targetProfile?.emergencyContact ??
          walkIn.patientProfile.emergencyContact,
        allergies: targetProfile?.allergies ?? walkIn.patientProfile.allergies,
        ...(walkInVitalsNewer
          ? {
              vitalBp: walkIn.patientProfile.vitalBp,
              vitalPulse: walkIn.patientProfile.vitalPulse,
              vitalWeightKg: walkIn.patientProfile.vitalWeightKg,
              vitalSugar: walkIn.patientProfile.vitalSugar,
              vitalsRecordedAt: walkIn.patientProfile.vitalsRecordedAt,
              vitalsAppointmentId: walkIn.patientProfile.vitalsAppointmentId,
            }
          : {}),
      };

      await tx.patientProfile.upsert({
        where: { userId: appUser.id },
        create: { userId: appUser.id, ...patch },
        update: patch,
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: appUser.id,
        actorRole: Role.PATIENT,
        action: "WALKIN_PATIENT_LINKED_TO_APP_ACCOUNT",
        entityType: "User",
        entityId: appUser.id,
        metadata: {
          mergedWalkInUserId: walkIn.id,
          mergedWalkInEmail: walkIn.email,
          mergedWalkInPhone: walkIn.phone,
        },
      },
    });

    // Delete empty placeholder walk-in record
    await tx.patientProfile.deleteMany({ where: { userId: walkIn.id } });
    await tx.user.delete({ where: { id: walkIn.id } });
    mergedCount += 1;
  }

  return mergedCount;
}

/**
 * Finds any remaining legacy Walk-In User IDs sharing the same normalized name
 * as `primaryUser` at a given hospital so Clinical Timelines always display
 * both App and Walk-In visits together.
 */
export async function resolveLinkedHospitalPatientIds(params: {
  primaryUserId: string;
  primaryName: string;
  hospitalId: string;
}): Promise<string[]> {
  const targetNameKey = normalizePatientName(params.primaryName);
  const walkIns = await prisma.user.findMany({
    where: {
      role: Role.PATIENT,
      id: { not: params.primaryUserId },
      email: { endsWith: WALKIN_EMAIL_DOMAIN },
      OR: [
        { patientAppointments: { some: { hospitalId: params.hospitalId } } },
        { patientReports: { some: { hospitalId: params.hospitalId } } },
        { patientPrescriptions: { some: { hospitalId: params.hospitalId } } },
      ],
    },
    select: { id: true, name: true },
  });

  const linkedIds = [params.primaryUserId];
  for (const w of walkIns) {
    if (normalizePatientName(w.name) === targetNameKey) {
      linkedIds.push(w.id);
    }
  }
  return linkedIds;
}

export interface ConsolidatablePatientRow {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  bloodGroup: string | null;
  allergies?: string | null;
  gender?: string | null;
  appointmentsCount: number;
  reportsCount: number;
  prescriptionsCount: number;
  lastVisitAt: string | null;
  hasAppAccount: boolean;
  hasAppVisits: boolean;
  hasWalkInVisits: boolean;
}

/**
 * Consolidates Walk-In patient rows into their matching same-name App patient
 * card (or combines duplicate Walk-In cards with the same normalized name),
 * while strictly keeping distinct real App accounts separate.
 */
export function consolidatePatientDirectoryRows<
  T extends ConsolidatablePatientRow,
>(rows: T[]): T[] {
  const appRowsByName = new Map<string, T[]>();
  const walkInRowsByName = new Map<string, T[]>();

  for (const row of rows) {
    const key = normalizePatientName(row.name);
    if (!isWalkInEmail(row.email)) {
      const list = appRowsByName.get(key) ?? [];
      list.push(row);
      appRowsByName.set(key, list);
    } else {
      const list = walkInRowsByName.get(key) ?? [];
      list.push(row);
      walkInRowsByName.set(key, list);
    }
  }

  function mergeIntoPrimary(primary: T, secondary: T): T {
    const latestVisit =
      !primary.lastVisitAt
        ? secondary.lastVisitAt
        : !secondary.lastVisitAt
          ? primary.lastVisitAt
          : new Date(secondary.lastVisitAt).getTime() >
              new Date(primary.lastVisitAt).getTime()
            ? secondary.lastVisitAt
            : primary.lastVisitAt;

    return {
      ...primary,
      phone: primary.phone ?? secondary.phone,
      bloodGroup: primary.bloodGroup ?? secondary.bloodGroup,
      ...(primary.allergies !== undefined || secondary.allergies !== undefined
        ? { allergies: primary.allergies ?? secondary.allergies ?? null }
        : {}),
      ...(primary.gender !== undefined || secondary.gender !== undefined
        ? { gender: primary.gender ?? secondary.gender ?? null }
        : {}),
      appointmentsCount:
        primary.appointmentsCount + secondary.appointmentsCount,
      reportsCount: primary.reportsCount + secondary.reportsCount,
      prescriptionsCount:
        primary.prescriptionsCount + secondary.prescriptionsCount,
      lastVisitAt: latestVisit,
      hasAppAccount: primary.hasAppAccount || secondary.hasAppAccount,
      hasAppVisits: primary.hasAppVisits || secondary.hasAppVisits,
      hasWalkInVisits: primary.hasWalkInVisits || secondary.hasWalkInVisits,
    };
  }

  const result: T[] = [];
  const consumedWalkInKeys = new Set<string>();

  for (const [nameKey, appList] of appRowsByName.entries()) {
    const walkIns = walkInRowsByName.get(nameKey) ?? [];
    if (walkIns.length > 0) {
      consumedWalkInKeys.add(nameKey);
      // Merge walk-ins into the best matching App account (exact phone match preferred, else first)
      const updatedApps = appList.map((a) => ({ ...a }));
      for (const w of walkIns) {
        const wPhone = normalizePhoneKey(w.phone);
        const matchIdx =
          wPhone.length >= 7
            ? updatedApps.findIndex(
                (a) => normalizePhoneKey(a.phone) === wPhone
              )
            : -1;
        const targetIdx = matchIdx >= 0 ? matchIdx : 0;
        updatedApps[targetIdx] = mergeIntoPrimary(updatedApps[targetIdx], w);
      }
      result.push(...updatedApps);
    } else {
      result.push(...appList);
    }
  }

  for (const [nameKey, walkIns] of walkInRowsByName.entries()) {
    if (consumedWalkInKeys.has(nameKey)) continue;
    let combined = { ...walkIns[0] };
    for (let i = 1; i < walkIns.length; i += 1) {
      combined = mergeIntoPrimary(combined, walkIns[i]);
    }
    result.push(combined);
  }

  result.sort((a, b) => a.name.localeCompare(b.name));
  return result;
}
