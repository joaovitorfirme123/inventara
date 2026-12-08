"use server";

import { revalidatePath } from "next/cache";
import { createInvestigation } from "@/data/divergence-investigations";
import { requireOrganizationSessionContext } from "@/lib/session";

function text(formData: FormData, key: string, max: number) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function addInvestigation(formData: FormData) {
  const session = await requireOrganizationSessionContext();
  const productCod = text(formData, "cod", 100);
  const checkedInErp = text(formData, "checked", 2000);
  if (!productCod || !checkedInErp) return;

  await createInvestigation(session.user.organizationId, {
    productCod,
    productPlu: text(formData, "plu", 100) || null,
    description: text(formData, "desc", 300) || null,
    checkedInErp,
    confirmedReason: text(formData, "reason", 2000) || null,
  });
  revalidatePath("/divergencias/produto");
}
