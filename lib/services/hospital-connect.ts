import { randomBytes } from "node:crypto";
import { BED_CATEGORY_MAP } from "@/lib/beds";
import { prisma } from "@/lib/db";
import { geocodeAddress } from "@/lib/geo";
import type { ConnectHospitalInput } from "@/lib/validators/hospital";
import type { ValidatedLicenseImage } from "@/lib/validators/license-image";
import {
  BedStatus,
  HospitalApprovalStatus,
} from "@/lib/generated/prisma/client";

export interface SubmittedHospitalApplication {
  referenceId: string;
  hospital: {
    id: string;
    name: string;
    slug: string;
    area: string;
    city: string;
    state: string;
    postalCode: string;
    latitude: number;
    longitude: number;
    isConnected: boolean;
    approvalStatus: "PENDING_REVIEW";
    licenseNumber: string | null;
  };
  bedCount: number;
  geocodedSource: "manual" | "nominatim";
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

/**
 * Creates a PENDING_REVIEW hospital onboarding application with its ephemeral license photo.
 * Hospital remains disconnected (`isConnected = false`) and NO staff invite codes are issued
 * until a Reviewer manually inspects the license photo and approves the request.
 */
export async function submitHospitalForReview(
  input: ConnectHospitalInput,
  licenseImage: ValidatedLicenseImage
): Promise<SubmittedHospitalApplication> {
  let latitude = input.latitude;
  let longitude = input.longitude;
  let geocodedSource: "manual" | "nominatim" = "manual";

  if (latitude === undefined || longitude === undefined) {
    const fullAddress = `${input.addressLine}, ${input.area}, ${input.city}, ${input.state}, ${input.postalCode}`;
    const broadAddress = `${input.area}, ${input.city}, ${input.state}, ${input.postalCode}`;

    const geocoded =
      (await geocodeAddress(fullAddress)) ??
      (await geocodeAddress(broadAddress)) ??
      (await geocodeAddress(`${input.city}, ${input.state}, ${input.postalCode}`));

    if (!geocoded) {
      throw new Error("GEOCODE_FAILED");
    }

    latitude = geocoded.latitude;
    longitude = geocoded.longitude;
    geocodedSource = "nominatim";
  }

  const baseSlug = slugify(`${input.name}-${input.area}`) || "hospital";
  const existingSlug = await prisma.hospital.findUnique({
    where: { slug: baseSlug },
    select: { id: true },
  });
  const slug = existingSlug
    ? `${baseSlug}-${randomBytes(2).toString("hex")}`
    : baseSlug;

  const configuredCategories = input.beds.filter((b) => b.totalCount > 0);
  const totalBedCount = configuredCategories.reduce(
    (sum, b) => sum + b.totalCount,
    0
  );

  const hospital = await prisma.hospital.create({
    data: {
      name: input.name,
      slug,
      phone: input.phone,
      email: input.email || input.submittedByEmail,
      description: input.description || null,
      specialties: input.specialties,
      addressLine: input.addressLine,
      area: input.area,
      city: input.city,
      state: input.state,
      postalCode: input.postalCode,
      latitude,
      longitude,
      isConnected: false,
      approvalStatus: HospitalApprovalStatus.PENDING_REVIEW,
      submittedByName: input.submittedByName,
      submittedByEmail: input.submittedByEmail,
      licenseNumber: input.licenseNumber,
      beds: {
        create: configuredCategories.map((bed) => ({
          bedNumber: bed.type,
          ward: bed.ward || BED_CATEGORY_MAP[bed.type].defaultWard,
          type: bed.type,
          pricePerDay: bed.pricePerDay,
          totalCount: bed.totalCount,
          occupiedCount: 0,
          maintenanceCount: 0,
          status: BedStatus.AVAILABLE,
        })),
      },
      licenseDocument: {
        create: {
          fileName: licenseImage.fileName,
          mimeType: licenseImage.mimeType,
          fileSize: licenseImage.fileSize,
          imageData: licenseImage.bytes,
        },
      },
    },
  });

  return {
    referenceId: `REQ-${hospital.id.slice(-8).toUpperCase()}`,
    hospital: {
      id: hospital.id,
      name: hospital.name,
      slug: hospital.slug,
      area: hospital.area,
      city: hospital.city,
      state: hospital.state,
      postalCode: hospital.postalCode,
      latitude: hospital.latitude,
      longitude: hospital.longitude,
      isConnected: hospital.isConnected,
      approvalStatus: "PENDING_REVIEW",
      licenseNumber: hospital.licenseNumber,
    },
    bedCount: totalBedCount,
    geocodedSource,
  };
}
