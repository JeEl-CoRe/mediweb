import {
  BED_CATEGORIES,
  BED_CATEGORY_MAP,
  computeAvailableBedCount,
  deriveBedCategoryStatus,
  type BedCategoryType,
} from "@/lib/beds";
import { prisma } from "@/lib/db";
import {
  calculateDistanceKm,
  DEFAULT_SEARCH_RADIUS_KM,
  getBoundingBox,
} from "@/lib/geo";
import {
  AVG_CONSULTATION_MINUTES,
  getUtcDayBounds,
} from "@/lib/services/doctor-queue";
import {
  AppointmentStatus,
  AppointmentType,
  HospitalApprovalStatus,
} from "@/lib/generated/prisma/client";

export interface NearbyHospitalSummary {
  id: string;
  name: string;
  slug: string;
  phone: string;
  description: string | null;
  specialties: string[];
  addressLine: string;
  area: string;
  city: string;
  state: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  withinDefaultRadius: boolean;
  doctorCount: number;
  availableBedsCount: number;
  totalBedsCount: number;
  startingBedPrice: number | null;
}

export interface NearbySearchParams {
  latitude: number;
  longitude: number;
  radiusKm?: number;
  expand?: boolean;
  specialty?: string;
  query?: string;
}

export interface HospitalDetailData {
  id: string;
  name: string;
  slug: string;
  phone: string;
  email: string | null;
  description: string | null;
  specialties: string[];
  addressLine: string;
  area: string;
  city: string;
  state: string;
  postalCode: string;
  latitude: number;
  longitude: number;
  doctors: Array<{
    id: string;
    name: string;
    specialization: string;
    qualification: string;
    consultationFee: number;
    availableDays: string[];
    todayQueueCount: number;
    todayEstimatedWaitMinutes: number;
  }>;
  beds: Array<{
    id: string;
    bedNumber: string;
    label: string;
    ward: string | null;
    type: BedCategoryType;
    pricePerDay: number;
    totalCount: number;
    occupiedCount: number;
    maintenanceCount: number;
    availableCount: number;
    status: "AVAILABLE" | "OCCUPIED" | "MAINTENANCE";
  }>;
}

export async function findNearbyConnectedHospitals(
  params: NearbySearchParams
): Promise<{
  hospitals: NearbyHospitalSummary[];
  totalApprovedNetwork: number;
}> {
  const radiusKm = params.radiusKm ?? DEFAULT_SEARCH_RADIUS_KM;
  const expand = params.expand === true;
  const specialtyFilter = params.specialty?.trim().toLowerCase() ?? "";
  const queryFilter = params.query?.trim().toLowerCase() ?? "";

  const baseWhere = {
    isConnected: true,
    approvalStatus: HospitalApprovalStatus.APPROVED,
  };

  const bbox = expand
    ? null
    : getBoundingBox(params.latitude, params.longitude, radiusKm);

  const [candidates, totalApprovedNetwork] = await Promise.all([
    prisma.hospital.findMany({
      where: bbox
        ? {
            ...baseWhere,
            latitude: { gte: bbox.minLat, lte: bbox.maxLat },
            longitude: { gte: bbox.minLng, lte: bbox.maxLng },
          }
        : baseWhere,
      include: {
        _count: { select: { doctors: true } },
        beds: {
          select: {
            pricePerDay: true,
            totalCount: true,
            occupiedCount: true,
            maintenanceCount: true,
          },
        },
      },
    }),
    prisma.hospital.count({ where: baseWhere }),
  ]);

  const enriched: NearbyHospitalSummary[] = [];

  for (const h of candidates) {
    const distanceKm = calculateDistanceKm(
      params.latitude,
      params.longitude,
      h.latitude,
      h.longitude
    );

    if (!expand && distanceKm > radiusKm) {
      continue;
    }

    if (
      specialtyFilter &&
      !h.specialties.some((s) => s.toLowerCase().includes(specialtyFilter))
    ) {
      continue;
    }

    if (queryFilter) {
      const searchable = [
        h.name,
        h.area,
        h.city,
        h.addressLine,
        ...h.specialties,
      ]
        .join(" ")
        .toLowerCase();
      if (!searchable.includes(queryFilter)) {
        continue;
      }
    }

    const activeCategories = h.beds.filter((b) => b.totalCount > 0);
    const totalBedsCount = activeCategories.reduce(
      (sum, b) => sum + b.totalCount,
      0
    );
    const availableBedsCount = activeCategories.reduce(
      (sum, b) => sum + computeAvailableBedCount(b),
      0
    );
    const availableCategories = activeCategories.filter(
      (b) => computeAvailableBedCount(b) > 0
    );
    const prices = (
      availableCategories.length > 0 ? availableCategories : activeCategories
    ).map((b) => b.pricePerDay);
    const startingBedPrice = prices.length > 0 ? Math.min(...prices) : null;

    enriched.push({
      id: h.id,
      name: h.name,
      slug: h.slug,
      phone: h.phone,
      description: h.description,
      specialties: h.specialties,
      addressLine: h.addressLine,
      area: h.area,
      city: h.city,
      state: h.state,
      postalCode: h.postalCode,
      latitude: h.latitude,
      longitude: h.longitude,
      distanceKm,
      withinDefaultRadius: distanceKm <= radiusKm,
      doctorCount: h._count.doctors,
      availableBedsCount,
      totalBedsCount,
      startingBedPrice,
    });
  }

  enriched.sort((a, b) => a.distanceKm - b.distanceKm);

  return { hospitals: enriched, totalApprovedNetwork };
}

export async function getApprovedHospitalDetail(
  hospitalId: string
): Promise<HospitalDetailData | null> {
  const hospital = await prisma.hospital.findFirst({
    where: {
      id: hospitalId,
      isConnected: true,
      approvalStatus: HospitalApprovalStatus.APPROVED,
    },
    include: {
      doctors: {
        include: {
          user: { select: { name: true, isActive: true } },
        },
        orderBy: { consultationFee: "asc" },
      },
      beds: {
        orderBy: [{ type: "asc" }, { pricePerDay: "asc" }, { bedNumber: "asc" }],
      },
    },
  });

  if (!hospital) return null;

  const { start: todayStart, end: todayEnd } = getUtcDayBounds(new Date());
  const activeTodayCounts = await prisma.appointment.groupBy({
    by: ["doctorId"],
    where: {
      hospitalId: hospital.id,
      type: AppointmentType.DOCTOR,
      doctorId: { not: null },
      status: {
        in: [AppointmentStatus.PENDING, AppointmentStatus.ACCEPTED],
      },
      scheduledAt: {
        gte: todayStart,
        lte: todayEnd,
      },
    },
    _count: { _all: true },
  });

  const queueCountByDoctor = new Map<string, number>(
    activeTodayCounts
      .filter((row): row is typeof row & { doctorId: string } =>
        Boolean(row.doctorId)
      )
      .map((row) => [row.doctorId, row._count._all])
  );

  return {
    id: hospital.id,
    name: hospital.name,
    slug: hospital.slug,
    phone: hospital.phone,
    email: hospital.email,
    description: hospital.description,
    specialties: hospital.specialties,
    addressLine: hospital.addressLine,
    area: hospital.area,
    city: hospital.city,
    state: hospital.state,
    postalCode: hospital.postalCode,
    latitude: hospital.latitude,
    longitude: hospital.longitude,
    doctors: hospital.doctors
      .filter((d) => d.user.isActive)
      .map((d) => {
        const todayQueueCount = queueCountByDoctor.get(d.id) ?? 0;
        return {
          id: d.id,
          name: d.user.name,
          specialization: d.specialization,
          qualification: d.qualification,
          consultationFee: d.consultationFee,
          availableDays: d.availableDays,
          todayQueueCount,
          todayEstimatedWaitMinutes: todayQueueCount * AVG_CONSULTATION_MINUTES,
        };
      }),
    beds: BED_CATEGORIES.map((meta) =>
      hospital.beds.find((b) => b.type === meta.type && b.totalCount > 0)
    )
      .filter((b): b is (typeof hospital.beds)[number] => b !== undefined)
      .map((b) => {
        const meta = BED_CATEGORY_MAP[b.type as BedCategoryType];
        return {
          id: b.id,
          bedNumber: b.bedNumber,
          label: meta.label,
          ward: b.ward ?? meta.defaultWard,
          type: b.type as BedCategoryType,
          pricePerDay: b.pricePerDay,
          totalCount: b.totalCount,
          occupiedCount: b.occupiedCount,
          maintenanceCount: b.maintenanceCount,
          availableCount: computeAvailableBedCount(b),
          status: deriveBedCategoryStatus(b),
        };
      }),
  };
}
