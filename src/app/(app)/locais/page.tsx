import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { Locations } from "@/components/collection/locations";
import { listLocations } from "@/server/collection/locations";
import { requireUser } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Locations");
  return { title: t("title") };
}

export default async function LocationsPage() {
  const user = await requireUser();

  return <Locations locations={await listLocations(user.id)} />;
}
