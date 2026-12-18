import { prisma } from "@/lib/db";
import {
  computeAgeFromDob,
  dateOfBirthFromAge,
  mergeMatchingWalkInsIntoAppUser,
} from "@/lib/services/patient-identity";
import type { UpdatePatientProfileInput } from "@/lib/validators/patient-profile";
import { PATIENT_GENDER_OPTIONS } from "@/lib/validators/receptionist";
import { Role } from "@/lib/generated/prisma/client";

export interface PatientAboutMeProfile {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  age: number | null;
  gender: string | null;
  bloodGroup: string | null;
  allergies: string | null;
  emergencyContact: string | null;
  address: string | null;
  isComplete: boolean;
  createdAt: string;
}

const VALID_GENDER_SET = new Set<string>(PATIENT_GENDER_OPTIONS);

export function evaluateProfileCompleteness(data: {
  name: string;
  email: string;
  phone: string | null;
  age: number | null;
  gender: string | null;
}): boolean {
  const digits = (data.phone ?? "").replace(/\D/g, "");
  return (
    data.name.trim().length >= 2 &&
    data.email.trim().length > 0 &&
    digits.length >= 7 &&
    data.age !== null &&
    data.age >= 0 &&
    data.age <= 130 &&
    Boolean(data.gender) &&
    VALID_GENDER_SET.has(data.gender!)
  );
}

export async function getPatientAboutMeProfile(
  patientUserId: string
): Promise<PatientAboutMeProfile | null> {
  const user = await prisma.user.findFirst({
    where: { id: patientUserId, role: Role.PATIENT },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      createdAt: true,
      patientProfile: {
        select: {
          dateOfBirth: true,
          gender: true,
          bloodGroup: true,
          allergies: true,
          emergencyContact: true,
          address: true,
        },
      },
    },
  });

  if (!user) return null;

  const age = computeAgeFromDob(user.patientProfile?.dateOfBirth);
  const rawGender = user.patientProfile?.gender ?? null;
  // Normalize case (e.g. "male" -> "Male") if legacy data exists
  const normalizedGender = rawGender
    ? (PATIENT_GENDER_OPTIONS.find(
        (g) => g.toLowerCase() === rawGender.trim().toLowerCase()
      ) ?? rawGender)
    : null;

  const profileData = {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    age,
    gender: normalizedGender,
    bloodGroup: user.patientProfile?.bloodGroup ?? null,
    allergies: user.patientProfile?.allergies ?? null,
    emergencyContact: user.patientProfile?.emergencyContact ?? null,
    address: user.patientProfile?.address ?? null,
    createdAt: user.createdAt.toISOString(),
  };

  return {
    ...profileData,
    isComplete: evaluateProfileCompleteness(profileData),
  };
}

export async function updatePatientAboutMeProfile(params: {
  patientUserId: string;
  input: UpdatePatientProfileInput;
}): Promise<PatientAboutMeProfile> {
  const now = new Date();
  const computedDob = dateOfBirthFromAge(params.input.age, now);

  const bloodGroup = params.input.bloodGroup?.trim() || null;
  const allergies = params.input.allergies?.trim() || null;
  const emergencyContact = params.input.emergencyContact?.trim() || null;
  const address = params.input.address?.trim() || null;

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: params.patientUserId },
      data: {
        name: params.input.name,
        phone: params.input.phone,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        createdAt: true,
      },
    });

    const profile = await tx.patientProfile.upsert({
      where: { userId: params.patientUserId },
      create: {
        userId: params.patientUserId,
        dateOfBirth: computedDob,
        gender: params.input.gender,
        bloodGroup,
        allergies,
        emergencyContact,
        address,
      },
      update: {
        dateOfBirth: computedDob,
        gender: params.input.gender,
        bloodGroup,
        allergies,
        emergencyContact,
        address,
      },
      select: {
        dateOfBirth: true,
        gender: true,
        bloodGroup: true,
        allergies: true,
        emergencyContact: true,
        address: true,
      },
    });

    // If the patient had earlier walk-in visits under this name, unify them automatically
    await mergeMatchingWalkInsIntoAppUser(tx, {
      appUserId: user.id,
      name: user.name,
      phone: user.phone,
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        actorRole: Role.PATIENT,
        action: "PATIENT_PROFILE_UPDATED",
        entityType: "PatientProfile",
        entityId: user.id,
        metadata: {
          age: params.input.age,
          gender: params.input.gender,
          hasBloodGroup: Boolean(bloodGroup),
        },
      },
    });

    return { user, profile };
  });

  const age = computeAgeFromDob(updated.profile.dateOfBirth, now);
  const result = {
    id: updated.user.id,
    name: updated.user.name,
    email: updated.user.email,
    phone: updated.user.phone,
    age,
    gender: updated.profile.gender,
    bloodGroup: updated.profile.bloodGroup,
    allergies: updated.profile.allergies,
    emergencyContact: updated.profile.emergencyContact,
    address: updated.profile.address,
    createdAt: updated.user.createdAt.toISOString(),
  };

  return {
    ...result,
    isComplete: evaluateProfileCompleteness(result),
  };
}
