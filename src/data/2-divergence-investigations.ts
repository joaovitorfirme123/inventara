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
