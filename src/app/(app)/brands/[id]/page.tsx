import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { BrandForm } from "../brand-form";

export default async function EditBrandPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const brand = await db.query.brandProfiles.findFirst({
    where: and(eq(schema.brandProfiles.id, id), eq(schema.brandProfiles.userId, user.id)),
  });
  if (!brand) notFound();
  return (
    <>
      <PageHeader title={brand.channelName} subtitle="Brand profile" />
      <BrandForm brand={brand} />
    </>
  );
}
