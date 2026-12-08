"use server";

import { revalidatePath } from "next/cache";
import { clearRecountInterval, saveRecountInterval } from "@/data/recount";
import { requireOrganizationOwnerContext } from "@/lib/session";

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function updateRecountInterval(formData: FormData) {
  const session = await requireOrganizationOwnerContext();
  const days = Number.parseInt(text(formData, "days"), 10);
  if (!Number.isInteger(days) || days < 1 || days > 3650) return;

  const scope = {
    section: text(formData, "section"),
    group: text(formData, "group"),
    subgroup: text(formData, "subgroup"),
  };
  await saveRecountInterval(session.user.organizationId, scope, days);
  revalidatePath("/inventarios");
}

export async function resetRecountInterval(formData: FormData) {
  const session = await requireOrganizationOwnerContext();
  const scope = {
    section: text(formData, "section"),
    group: text(formData, "group"),
    subgroup: text(formData, "subgroup"),
  };
  if (!scope.subgroup) return;
  await clearRecountInterval(session.user.organizationId, scope);
  revalidatePath("/inventarios");
}
