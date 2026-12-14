import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { SettingsForms } from "./settings-forms";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Account settings" />
      <SettingsForms name={user.name} email={user.email} />
    </>
  );
}
