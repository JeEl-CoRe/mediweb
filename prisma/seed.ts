import "dotenv/config";
import { randomBytes, scryptSync } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  AppointmentStatus,
  AppointmentType,
  BedStatus,
  BedType,
  HospitalApprovalStatus,
  PrescriptionStatus,
  PrismaClient,
  Role,
  StaffDepartment,
} from "../lib/generated/prisma/client";

// Minimal valid 1x1 cyan PNG sample used only for the seeded pending review demo record
const SAMPLE_LICENSE_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derivedKey}`;
}

interface HospitalSeed {
  name: string;
  slug: string;
  phone: string;
  email: string;
  description: string;
  specialties: string[];
  addressLine: string;
  area: string;
  city: string;
  state: string;
  postalCode: string;
  latitude: number;
  longitude: number;
}

const HOSPITALS: HospitalSeed[] = [
  {
    name: "Apollo Care Connected Hospital",
    slug: "apollo-care-navrangpura",
    phone: "+91-79-26401100",
    email: "desk@apollocare.mediweb.local",
    description:
      "24/7 multispeciality hospital connected to HMC with full ICU, cardiology, and emergency departments.",
    specialties: ["Cardiology", "General Medicine", "Orthopedics", "Emergency"],
    addressLine: "14 CG Road, Opposite Municipal Market",
    area: "Navrangpura",
    city: "Ahmedabad",
    state: "Gujarat",
    postalCode: "380009",
    latitude: 23.0365,
    longitude: 72.5611,
  },
  {
    name: "Medistar Multispeciality Hospital",
    slug: "medistar-satellite",
    phone: "+91-79-26762200",
    email: "care@medistar.mediweb.local",
    description:
      "Modern multispeciality care center specializing in neurology, pediatrics, and surgical inpatient care.",
    specialties: ["Neurology", "Pediatrics", "General Surgery", "Diagnostics"],
    addressLine: "202 Anandnagar Cross Road",
    area: "Satellite",
    city: "Ahmedabad",
    state: "Gujarat",
    postalCode: "380015",
    latitude: 23.0258,
    longitude: 72.507,
  },
  {
    name: "Lifeline Trauma & Heart Center",
    slug: "lifeline-gandhinagar",
    phone: "+91-79-23224400",
    email: "support@lifeline.mediweb.local",
    description:
      "Connected tertiary cardiac and trauma center serving the Gandhinagar metropolitan corridor (~22 km from central Ahmedabad).",
    specialties: ["Cardiology", "Trauma", "Critical Care", "Pulmonology"],
    addressLine: "Plot 48, Gh-4 Circle",
    area: "Sector 11",
    city: "Gandhinagar",
    state: "Gujarat",
    postalCode: "382011",
    latitude: 23.2156,
    longitude: 72.6369,
  },
  {
    name: "Horizon Regional Hospital",
    slug: "horizon-nadiad",
    phone: "+91-268-2523300",
    email: "info@horizon.mediweb.local",
    description:
      "Regional referral hospital located ~49 km from central Ahmedabad (outside the default 30 km radius for boundary testing).",
    specialties: ["General Medicine", "Maternity", "Orthopedics", "Emergency"],
    addressLine: "88 College Road, Near Santram Circle",
    area: "College Road",
    city: "Nadiad",
    state: "Gujarat",
    postalCode: "387001",
    latitude: 22.6916,
    longitude: 72.8634,
  },
];

interface BedTemplate {
  bedNumber: string;
  ward: string;
  type: BedType;
  pricePerDay: number;
  totalCount: number;
  status: BedStatus;
}

const BED_TEMPLATES: BedTemplate[] = [
  {
    bedNumber: "GENERAL",
    ward: "General Ward",
    type: BedType.GENERAL,
    pricePerDay: 1500,
    totalCount: 50,
    status: BedStatus.AVAILABLE,
  },
  {
    bedNumber: "SEMI_PRIVATE",
    ward: "Semi-Private Wing",
    type: BedType.SEMI_PRIVATE,
    pricePerDay: 3200,
    totalCount: 20,
    status: BedStatus.AVAILABLE,
  },
  {
    bedNumber: "PRIVATE",
    ward: "Private Suites",
    type: BedType.PRIVATE,
    pricePerDay: 5500,
    totalCount: 15,
    status: BedStatus.AVAILABLE,
  },
  {
    bedNumber: "ICU",
    ward: "Intensive Care Unit",
    type: BedType.ICU,
    pricePerDay: 9500,
    totalCount: 10,
    status: BedStatus.AVAILABLE,
  },
  {
    bedNumber: "EMERGENCY",
    ward: "Emergency Bay",
    type: BedType.EMERGENCY,
    pricePerDay: 4500,
    totalCount: 5,
    status: BedStatus.AVAILABLE,
  },
];

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is required to seed.");
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    // 1. Upsert connected hospitals & their beds
    const hospitalsBySlug = new Map<string, string>();
    for (const h of HOSPITALS) {
      const hospital = await prisma.hospital.upsert({
        where: { slug: h.slug },
        update: {
          name: h.name,
          phone: h.phone,
          email: h.email,
          description: h.description,
          specialties: h.specialties,
          addressLine: h.addressLine,
          area: h.area,
          city: h.city,
          state: h.state,
          postalCode: h.postalCode,
          latitude: h.latitude,
          longitude: h.longitude,
          isConnected: true,
          approvalStatus: HospitalApprovalStatus.APPROVED,
        },
        create: {
          ...h,
          isConnected: true,
          approvalStatus: HospitalApprovalStatus.APPROVED,
        },
      });
      hospitalsBySlug.set(hospital.slug, hospital.id);

      for (const bed of BED_TEMPLATES) {
        await prisma.bed.upsert({
          where: {
            hospitalId_type: {
              hospitalId: hospital.id,
              type: bed.type,
            },
          },
          update: {
            bedNumber: bed.bedNumber,
            ward: bed.ward,
            pricePerDay: bed.pricePerDay,
            totalCount: bed.totalCount,
          },
          create: {
            hospitalId: hospital.id,
            bedNumber: bed.bedNumber,
            ward: bed.ward,
            type: bed.type,
            pricePerDay: bed.pricePerDay,
            totalCount: bed.totalCount,
            occupiedCount: 0,
            maintenanceCount: 0,
            status: bed.status,
          },
        });
      }
    }

    const apolloId = hospitalsBySlug.get("apollo-care-navrangpura")!;
    const medistarId = hospitalsBySlug.get("medistar-satellite")!;

    // 2. Upsert active staff invite codes
    const inviteCodes = [
      { code: "DOC-APOLLO-2026", hospitalId: apolloId, role: Role.DOCTOR },
      { code: "REC-APOLLO-2026", hospitalId: apolloId, role: Role.RECEPTIONIST },
      { code: "PHM-APOLLO-2026", hospitalId: apolloId, role: Role.PHARMACY },
      { code: "DOC-MEDISTAR-2026", hospitalId: medistarId, role: Role.DOCTOR },
      { code: "REC-MEDISTAR-2026", hospitalId: medistarId, role: Role.RECEPTIONIST },
      { code: "PHM-MEDISTAR-2026", hospitalId: medistarId, role: Role.PHARMACY },
    ];

    for (const invite of inviteCodes) {
      await prisma.hospitalInviteCode.upsert({
        where: { code: invite.code },
        update: {
          isActive: true,
          maxUses: 25,
        },
        create: {
          code: invite.code,
          hospitalId: invite.hospitalId,
          role: invite.role,
          maxUses: 25,
          usedCount: 0,
          isActive: true,
        },
      });
    }

    // 3. Upsert demo accounts for all 4 roles (default password: Password@123)
    const demoPassword = "Password@123";

    const patientUser = await prisma.user.upsert({
      where: { email: "patient@mediweb.local" },
      update: { name: "Aarav Patel", phone: "+91-9876543210", isActive: true },
      create: {
        email: "patient@mediweb.local",
        passwordHash: hashPassword(demoPassword),
        name: "Aarav Patel",
        phone: "+91-9876543210",
        role: Role.PATIENT,
      },
    });

    await prisma.patientProfile.upsert({
      where: { userId: patientUser.id },
      update: {
        bloodGroup: "O+",
        gender: "Male",
        address: "12 Shastrinagar, Navrangpura, Ahmedabad",
        emergencyContact: "+91-9876500001",
        allergies: "None reported",
      },
      create: {
        userId: patientUser.id,
        dateOfBirth: new Date("1996-04-18T00:00:00.000Z"),
        gender: "Male",
        bloodGroup: "O+",
        address: "12 Shastrinagar, Navrangpura, Ahmedabad",
        emergencyContact: "+91-9876500001",
        allergies: "None reported",
      },
    });

    const doctorUser = await prisma.user.upsert({
      where: { email: "doctor@mediweb.local" },
      update: { name: "Dr. Meera Shah", phone: "+91-9876543211", isActive: true },
      create: {
        email: "doctor@mediweb.local",
        passwordHash: hashPassword(demoPassword),
        name: "Dr. Meera Shah",
        phone: "+91-9876543211",
        role: Role.DOCTOR,
      },
    });

    const doctorProfile = await prisma.doctorProfile.upsert({
      where: { userId: doctorUser.id },
      update: {
        hospitalId: apolloId,
        specialization: "Cardiology",
        qualification: "MD, DM Cardiology",
        consultationFee: 800,
        availableDays: ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
        availableSlots: ["09:30", "11:00", "14:00", "16:30"],
      },
      create: {
        userId: doctorUser.id,
        hospitalId: apolloId,
        specialization: "Cardiology",
        qualification: "MD, DM Cardiology",
        licenseNumber: "GJ-MED-2026-1001",
        consultationFee: 800,
        availableDays: ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
        availableSlots: ["09:30", "11:00", "14:00", "16:30"],
      },
    });

    const doctor2User = await prisma.user.upsert({
      where: { email: "doctor2@mediweb.local" },
      update: { name: "Dr. Rohan Mehta", phone: "+91-9876543214", isActive: true },
      create: {
        email: "doctor2@mediweb.local",
        passwordHash: hashPassword(demoPassword),
        name: "Dr. Rohan Mehta",
        phone: "+91-9876543214",
        role: Role.DOCTOR,
      },
    });

    await prisma.doctorProfile.upsert({
      where: { userId: doctor2User.id },
      update: {
        hospitalId: medistarId,
        specialization: "Neurology",
        qualification: "MD, DM Neurology",
        consultationFee: 950,
        availableDays: ["MON", "WED", "FRI"],
        availableSlots: ["10:00", "12:00", "15:30"],
      },
      create: {
        userId: doctor2User.id,
        hospitalId: medistarId,
        specialization: "Neurology",
        qualification: "MD, DM Neurology",
        licenseNumber: "GJ-MED-2026-2002",
        consultationFee: 950,
        availableDays: ["MON", "WED", "FRI"],
        availableSlots: ["10:00", "12:00", "15:30"],
      },
    });

    const receptionistUser = await prisma.user.upsert({
      where: { email: "receptionist@mediweb.local" },
      update: { name: "Priya Desai", phone: "+91-9876543212", isActive: true },
      create: {
        email: "receptionist@mediweb.local",
        passwordHash: hashPassword(demoPassword),
        name: "Priya Desai",
        phone: "+91-9876543212",
        role: Role.RECEPTIONIST,
      },
    });

    await prisma.staffProfile.upsert({
      where: { userId: receptionistUser.id },
      update: {
        hospitalId: apolloId,
        department: StaffDepartment.RECEPTION,
        employeeCode: "APL-REC-01",
      },
      create: {
        userId: receptionistUser.id,
        hospitalId: apolloId,
        department: StaffDepartment.RECEPTION,
        employeeCode: "APL-REC-01",
      },
    });

    const pharmacyUser = await prisma.user.upsert({
      where: { email: "pharmacy@mediweb.local" },
      update: { name: "Karan Joshi", phone: "+91-9876543213", isActive: true },
      create: {
        email: "pharmacy@mediweb.local",
        passwordHash: hashPassword(demoPassword),
        name: "Karan Joshi",
        phone: "+91-9876543213",
        role: Role.PHARMACY,
      },
    });

    await prisma.staffProfile.upsert({
      where: { userId: pharmacyUser.id },
      update: {
        hospitalId: apolloId,
        department: StaffDepartment.PHARMACY,
        employeeCode: "APL-PHM-01",
      },
      create: {
        userId: pharmacyUser.id,
        hospitalId: apolloId,
        department: StaffDepartment.PHARMACY,
        employeeCode: "APL-PHM-01",
      },
    });

    // 4. Sample appointments
    const apolloPrivateBed = await prisma.bed.findUniqueOrThrow({
      where: {
        hospitalId_type: {
          hospitalId: apolloId,
          type: BedType.PRIVATE,
        },
      },
    });

    const doctorAppointment = await prisma.appointment.upsert({
      where: { appointmentNumber: "APT-2026-0001" },
      update: {
        status: AppointmentStatus.ACCEPTED,
        handledById: receptionistUser.id,
      },
      create: {
        appointmentNumber: "APT-2026-0001",
        type: AppointmentType.DOCTOR,
        status: AppointmentStatus.ACCEPTED,
        patientId: patientUser.id,
        hospitalId: apolloId,
        doctorId: doctorProfile.id,
        scheduledAt: new Date("2026-12-15T11:00:00.000Z"),
        reason: "Routine blood pressure & ECG follow-up",
        notes: "Confirmed by front desk",
        handledById: receptionistUser.id,
        handledAt: new Date("2026-12-13T09:00:00.000Z"),
      },
    });

    await prisma.appointment.upsert({
      where: { appointmentNumber: "APT-2026-0002" },
      update: {
        status: AppointmentStatus.PENDING,
      },
      create: {
        appointmentNumber: "APT-2026-0002",
        type: AppointmentType.BED,
        status: AppointmentStatus.PENDING,
        patientId: patientUser.id,
        hospitalId: apolloId,
        bedId: apolloPrivateBed.id,
        scheduledAt: new Date("2026-12-18T08:00:00.000Z"),
        reason: "Planned 2-day observation admission",
      },
    });

    // 5. Sample doctor-written medical report
    await prisma.medicalReport.upsert({
      where: { id: "seed-report-cbc-001" },
      update: {
        uploadedById: doctorUser.id,
        title: "Cardiology Consultation & Blood Pressure Evaluation",
        reportType: "Consultation Report",
        summary:
          "Vitals stable (BP 126/82 mmHg, pulse 74 bpm). Resting ECG shows normal sinus rhythm with no ischemic changes. Continue low-sodium diet, daily 30-minute brisk walking, and follow up in 4 weeks.",
        fileUrl: null,
      },
      create: {
        id: "seed-report-cbc-001",
        patientId: patientUser.id,
        hospitalId: apolloId,
        uploadedById: doctorUser.id,
        title: "Cardiology Consultation & Blood Pressure Evaluation",
        reportType: "Consultation Report",
        summary:
          "Vitals stable (BP 126/82 mmHg, pulse 74 bpm). Resting ECG shows normal sinus rhythm with no ischemic changes. Continue low-sodium diet, daily 30-minute brisk walking, and follow up in 4 weeks.",
        fileUrl: null,
        recordedAt: new Date("2026-12-10T10:30:00.000Z"),
      },
    });

    // 6. Sample prescription with 2 structured medicines queued for Pharmacy
    const prescription = await prisma.prescription.upsert({
      where: { id: "seed-rx-001" },
      update: {
        diagnosis: "Mild upper respiratory infection & seasonal fever",
        status: PrescriptionStatus.PENDING_DISPENSE,
      },
      create: {
        id: "seed-rx-001",
        appointmentId: doctorAppointment.id,
        patientId: patientUser.id,
        hospitalId: apolloId,
        prescribedById: doctorUser.id,
        diagnosis: "Mild upper respiratory infection & seasonal fever",
        notes: "Rest and hydrate well. Follow up in 5 days if fever persists.",
        status: PrescriptionStatus.PENDING_DISPENSE,
      },
    });

    await prisma.prescriptionItem.upsert({
      where: { id: "seed-rx-item-001" },
      update: {
        quantity: 10,
      },
      create: {
        id: "seed-rx-item-001",
        prescriptionId: prescription.id,
        medicineName: "Amoxicillin 500mg",
        dosage: "500mg",
        frequency: "Twice daily",
        duration: "5 days",
        quantity: 10,
        instructions: "Take after meals",
        isDispensed: false,
      },
    });

    await prisma.prescriptionItem.upsert({
      where: { id: "seed-rx-item-002" },
      update: {
        quantity: 6,
      },
      create: {
        id: "seed-rx-item-002",
        prescriptionId: prescription.id,
        medicineName: "Paracetamol 650mg",
        dosage: "650mg",
        frequency: "SOS (max 3/day)",
        duration: "3 days",
        quantity: 6,
        instructions: "Take if temperature exceeds 100°F",
        isDispensed: false,
      },
    });

    // 7. Sample audit log entry
    await prisma.auditLog.upsert({
      where: { id: "seed-audit-001" },
      update: {},
      create: {
        id: "seed-audit-001",
        actorId: receptionistUser.id,
        actorRole: Role.RECEPTIONIST,
        action: "APPOINTMENT_ACCEPTED",
        entityType: "Appointment",
        entityId: doctorAppointment.id,
        metadata: { appointmentNumber: doctorAppointment.appointmentNumber },
      },
    });

    // 8. Hidden internal handler accounts (/me.reviewer & /me.admin)
    // Passwords are read exclusively from gitignored .env variables
    const reviewerPassword = process.env.REVIEWER_PASSWORD?.trim();
    if (reviewerPassword) {
      await prisma.user.upsert({
        where: { username: "/me.reviewer" },
        update: {
          name: "Hospital Verification Reviewer",
          role: Role.REVIEWER,
          isActive: true,
          passwordHash: hashPassword(reviewerPassword),
        },
        create: {
          email: "reviewer@internal.mediweb.local",
          username: "/me.reviewer",
          passwordHash: hashPassword(reviewerPassword),
          name: "Hospital Verification Reviewer",
          role: Role.REVIEWER,
          isActive: true,
        },
      });
    }

    const adminPassword = process.env.ADMIN_PASSWORD?.trim();
    if (adminPassword) {
      await prisma.user.upsert({
        where: { username: "/me.admin" },
        update: {
          name: "Platform Administrator",
          role: Role.ADMIN,
          isActive: true,
          passwordHash: hashPassword(adminPassword),
        },
        create: {
          email: "admin@internal.mediweb.local",
          username: "/me.admin",
          passwordHash: hashPassword(adminPassword),
          name: "Platform Administrator",
          role: Role.ADMIN,
          isActive: true,
        },
      });
    }

    // 9. Sample PENDING_REVIEW hospital with ephemeral license photo for Reviewer testing
    const existingPending = await prisma.hospital.findUnique({
      where: { slug: "sunrise-care-pending" },
      select: { id: true, approvalStatus: true },
    });

    if (!existingPending) {
      await prisma.hospital.create({
        data: {
          name: "Sunrise Heart & General Clinic",
          slug: "sunrise-care-pending",
          phone: "+91-79-27458800",
          email: "director@sunrisecare.mediweb.local",
          description:
            "Sample pending hospital onboarding application awaiting manual license verification.",
          specialties: ["Cardiology", "General Medicine", "Emergency"],
          addressLine: "22 Drive-In Road, Near Thaltej Cross",
          area: "Thaltej",
          city: "Ahmedabad",
          state: "Gujarat",
          postalCode: "380054",
          latitude: 23.0497,
          longitude: 72.5117,
          isConnected: false,
          approvalStatus: HospitalApprovalStatus.PENDING_REVIEW,
          submittedByName: "Dr. Vikram Joshi",
          submittedByEmail: "director@sunrisecare.mediweb.local",
          licenseNumber: "GJ-HOSP-2026-8841",
          beds: {
            create: [
              {
                bedNumber: "GENERAL",
                ward: "General Ward",
                type: BedType.GENERAL,
                pricePerDay: 1400,
                totalCount: 25,
                occupiedCount: 0,
                maintenanceCount: 0,
                status: BedStatus.AVAILABLE,
              },
              {
                bedNumber: "ICU",
                ward: "Cardiac ICU",
                type: BedType.ICU,
                pricePerDay: 8800,
                totalCount: 8,
                occupiedCount: 0,
                maintenanceCount: 0,
                status: BedStatus.AVAILABLE,
              },
            ],
          },
          licenseDocument: {
            create: {
              fileName: "sunrise-medical-license-sample.png",
              mimeType: "image/png",
              fileSize: SAMPLE_LICENSE_PNG.length,
              imageData: new Uint8Array(SAMPLE_LICENSE_PNG),
            },
          },
        },
      });
    }

    console.log("Seed completed successfully.");
    console.log(
      "Connected hospitals seeded: 4 (3 within 30 km of Ahmedabad center, 1 at ~49 km in Nadiad)."
    );
    console.log("Demo accounts (password: Password@123):");
    console.log("  PATIENT      -> patient@mediweb.local");
    console.log("  DOCTOR       -> doctor@mediweb.local (Apollo Care)");
    console.log("  DOCTOR 2     -> doctor2@mediweb.local (Medistar)");
    console.log("  RECEPTIONIST -> receptionist@mediweb.local (Apollo Care)");
    console.log("  PHARMACY     -> pharmacy@mediweb.local (Apollo Care)");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error("Failed to seed database:", err);
  process.exit(1);
});
