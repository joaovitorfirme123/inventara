-- CreateTable
CREATE TABLE "recount_settings" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "section" TEXT NOT NULL DEFAULT '',
    "group" TEXT NOT NULL DEFAULT '',
    "subgroup" TEXT NOT NULL DEFAULT '',
    "interval_days" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recount_settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "recount_settings_organization_id_section_group_subgroup_key" ON "recount_settings"("organization_id", "section", "group", "subgroup");

-- AddForeignKey
ALTER TABLE "recount_settings" ADD CONSTRAINT "recount_settings_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
