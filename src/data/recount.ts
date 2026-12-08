import { prisma } from "@/lib/prisma";

export const DEFAULT_RECOUNT_DAYS = 90;

type RawRecountRow = {
  section: string;
  group_name: string;
  subgroup: string;
  total_skus: number;
  within_skus: number;
  no_date_skus: number;
  oldest_date: Date | null;
  newest_date: Date | null;
  interval_days: number;
  has_own_interval: boolean;
};

export type RecountStatus = "em-dia" | "precisa-contar";

export type RecountRow = {
  section: string;
  group: string;
  subgroup: string;
  totalSkus: number;
  withinSkus: number;
  overdueSkus: number;
  noDateSkus: number;
  oldestDate: Date | null;
  newestDate: Date | null;
  intervalDays: number;
  hasOwnInterval: boolean;
  status: RecountStatus;
};

export async function getDefaultRecountDays(organizationId: string) {
  const setting = await prisma.recountSetting.findUnique({
    where: {
      organizationId_section_group_subgroup: {
        organizationId,
        section: "",
        group: "",
        subgroup: "",
      },
    },
    select: { intervalDays: true },
  });
  return setting?.intervalDays ?? DEFAULT_RECOUNT_DAYS;
}

// Status por subgrupo, calculado item a item: cada produto carrega a própria
// data de última contagem (vinda do CSV). Um subgrupo está "em dia" quando
// todos os itens atuais dele foram contados dentro do prazo.
export async function getRecountRows(organizationId: string) {
  const defaultDays = await getDefaultRecountDays(organizationId);
  const rows = await prisma.$queryRaw<RawRecountRow[]>`
    WITH items AS (
      SELECT
        COALESCE(NULLIF(BTRIM("section"), ''), 'Sem seção') AS "section",
        COALESCE(NULLIF(BTRIM("group"), ''), 'Sem grupo') AS "group_name",
        COALESCE(NULLIF(BTRIM("subgroup"), ''), 'Sem subgrupo') AS "subgroup",
        "last_inventory"
      FROM "products"
      WHERE "organization_id" = ${organizationId}::uuid
    ),
    grouped AS (
      SELECT
        "section", "group_name", "subgroup",
        COUNT(*)::int AS "total_skus",
        COUNT(*) FILTER (WHERE "last_inventory" IS NULL)::int AS "no_date_skus",
        MIN("last_inventory") AS "oldest_date",
        MAX("last_inventory") AS "newest_date"
      FROM items
      GROUP BY 1, 2, 3
    )
    SELECT
      g."section",
      g."group_name",
      g."subgroup",
      g."total_skus",
      (
        SELECT COUNT(*)::int FROM items i
        WHERE i."section" = g."section"
          AND i."group_name" = g."group_name"
          AND i."subgroup" = g."subgroup"
          AND i."last_inventory" IS NOT NULL
          AND i."last_inventory" >= (CURRENT_DATE - COALESCE(s."interval_days", ${defaultDays}::int))
      ) AS "within_skus",
      g."no_date_skus",
      g."oldest_date",
      g."newest_date",
      COALESCE(s."interval_days", ${defaultDays}::int) AS "interval_days",
      (s."interval_days" IS NOT NULL) AS "has_own_interval"
    FROM grouped g
    LEFT JOIN "recount_settings" s
      ON s."organization_id" = ${organizationId}::uuid
     AND s."section" = g."section"
     AND s."group" = g."group_name"
     AND s."subgroup" = g."subgroup"
    ORDER BY g."section", g."group_name", g."subgroup"
  `;

  return rows.map((row) => ({
    section: row.section,
    group: row.group_name,
    subgroup: row.subgroup,
    totalSkus: row.total_skus,
    withinSkus: row.within_skus,
    overdueSkus: row.total_skus - row.within_skus,
    noDateSkus: row.no_date_skus,
    oldestDate: row.oldest_date,
    newestDate: row.newest_date,
    intervalDays: row.interval_days,
    hasOwnInterval: row.has_own_interval,
    status: row.within_skus === row.total_skus ? "em-dia" : "precisa-contar",
  }) satisfies RecountRow);
}

export async function saveRecountInterval(
  organizationId: string,
  scope: { section: string; group: string; subgroup: string },
  intervalDays: number,
) {
  await prisma.recountSetting.upsert({
    where: {
      organizationId_section_group_subgroup: { organizationId, ...scope },
    },
    create: { organizationId, ...scope, intervalDays },
    update: { intervalDays },
  });
}

export async function clearRecountInterval(
  organizationId: string,
  scope: { section: string; group: string; subgroup: string },
) {
  await prisma.recountSetting.deleteMany({
    where: { organizationId, ...scope },
  });
}
