-- Add category-level bed counters to Bed table
ALTER TABLE "Bed"
  ADD COLUMN "totalCount" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "occupiedCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "maintenanceCount" INTEGER NOT NULL DEFAULT 0;

-- Preserve existing row statuses as counts
UPDATE "Bed"
SET "occupiedCount" = CASE WHEN "status" = 'OCCUPIED' THEN 1 ELSE 0 END,
    "maintenanceCount" = CASE WHEN "status" = 'MAINTENANCE' THEN 1 ELSE 0 END;

-- Safely consolidate any duplicate (hospitalId, type) rows before adding unique constraint
WITH ranked AS (
  SELECT
    "id",
    "hospitalId",
    "type",
    ROW_NUMBER() OVER (PARTITION BY "hospitalId", "type" ORDER BY "createdAt" ASC, "id" ASC) AS rn,
    FIRST_VALUE("id") OVER (PARTITION BY "hospitalId", "type" ORDER BY "createdAt" ASC, "id" ASC) AS keep_id
  FROM "Bed"
),
agg AS (
  SELECT
    r.keep_id,
    SUM(b."totalCount")::INTEGER AS sum_total,
    SUM(b."occupiedCount")::INTEGER AS sum_occupied,
    SUM(b."maintenanceCount")::INTEGER AS sum_maintenance
  FROM ranked r
  JOIN "Bed" b ON b."id" = r."id"
  GROUP BY r.keep_id
)
UPDATE "Bed" b
SET "totalCount" = a.sum_total,
    "occupiedCount" = a.sum_occupied,
    "maintenanceCount" = a.sum_maintenance
FROM agg a
WHERE b."id" = a.keep_id;

WITH ranked AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (PARTITION BY "hospitalId", "type" ORDER BY "createdAt" ASC, "id" ASC) AS rn,
    FIRST_VALUE("id") OVER (PARTITION BY "hospitalId", "type" ORDER BY "createdAt" ASC, "id" ASC) AS keep_id
  FROM "Bed"
)
UPDATE "Appointment" ap
SET "bedId" = r.keep_id
FROM ranked r
WHERE ap."bedId" = r."id" AND r.rn > 1;

WITH ranked AS (
  SELECT
    "id",
    ROW_NUMBER() OVER (PARTITION BY "hospitalId", "type" ORDER BY "createdAt" ASC, "id" ASC) AS rn
  FROM "Bed"
)
DELETE FROM "Bed"
WHERE "id" IN (SELECT "id" FROM ranked WHERE rn > 1);

-- Normalize category bed code to match BedType
UPDATE "Bed"
SET "bedNumber" = "type"::TEXT;

-- Enforce one category counter row per (hospitalId, type)
CREATE UNIQUE INDEX "Bed_hospitalId_type_key" ON "Bed"("hospitalId", "type");
