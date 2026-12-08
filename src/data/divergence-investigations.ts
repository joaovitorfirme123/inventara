import { prisma } from "@/lib/prisma";

export function listInvestigations(organizationId: string, productCod: string) {
  return prisma.divergenceInvestigation.findMany({
    where: { organizationId, productCod },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export function createInvestigation(
  organizationId: string,
  data: {
    productCod: string;
    productPlu: string | null;
    description: string | null;
    checkedInErp: string;
    confirmedReason: string | null;
  },
) {
  return prisma.divergenceInvestigation.create({ data: { organizationId, ...data } });
}

// Investigações em aberto: produtos com registro no ERP e nenhum motivo confirmado.
export async function getOpenInvestigations(organizationId: string) {
  const rows = await prisma.divergenceInvestigation.findMany({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
    select: { productCod: true, productPlu: true, description: true, confirmedReason: true, createdAt: true },
    take: 500,
  });
  const byCod = new Map<string, typeof rows>();
  for (const row of rows) {
    byCod.set(row.productCod, [...(byCod.get(row.productCod) ?? []), row]);
  }
  const open = [...byCod.values()]
    .filter((list) => list.every((item) => !item.confirmedReason?.trim()))
    .map((list) => ({ ...list[0], entries: list.length }));
  return { total: open.length, items: open.slice(0, 6) };
}
