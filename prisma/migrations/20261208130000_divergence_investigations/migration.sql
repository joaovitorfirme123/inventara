-- CreateTable
CREATE TABLE "divergence_investigations" (
    "id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "product_cod" TEXT NOT NULL,
    "product_plu" TEXT,
    "description" TEXT,
    "checked_in_erp" TEXT NOT NULL,
    "confirmed_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "divergence_investigations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "divergence_investigations_organization_id_product_cod_created_at_idx" ON "divergence_investigations"("organization_id", "product_cod", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "divergence_investigations" ADD CONSTRAINT "divergence_investigations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
