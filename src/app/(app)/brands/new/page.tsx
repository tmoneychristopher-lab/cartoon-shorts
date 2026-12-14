import { PageHeader } from "@/components/ui";
import { BrandForm } from "../brand-form";

export const metadata = { title: "New brand profile" };

export default function NewBrandPage() {
  return (
    <>
      <PageHeader title="New brand profile" />
      <BrandForm />
    </>
  );
}
