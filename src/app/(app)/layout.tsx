import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { SignOutButton } from "@/components/account/sign-out-button";
import { CollectionSync } from "@/components/offline/collection-sync";
import { PageMain } from "@/components/page-main";
import { SiteHeader } from "@/components/site-header";
import { requireUser } from "@/server/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const t = await getTranslations("Header");

  return (
    <>
      <SiteHeader>
        <span className="truncate">{user.username}</span>
        <SignOutButton />
      </SiteHeader>
      <nav aria-label={t("nav")} className="border-b border-zinc-200 dark:border-zinc-800">
        <div className="mx-auto flex w-full max-w-5xl gap-6 px-4 text-sm font-medium sm:px-6">
          <Link href="/colecao" className="inline-flex min-h-11 items-center">
            {t("collection")}
          </Link>
          <Link href="/locais" className="inline-flex min-h-11 items-center">
            {t("locations")}
          </Link>
        </div>
      </nav>
      <PageMain>
        {children}
        <CollectionSync key={user.id} userId={user.id} />
      </PageMain>
    </>
  );
}
