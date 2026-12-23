import type { ReactNode } from "react";

import { AccountMenu } from "@/components/account/account-menu";
import { KeepSession } from "@/components/account/keep-session";
import { DesktopNavigation, MobileNavigation } from "@/components/app-navigation";
import { CollectionSync } from "@/components/offline/collection-sync";
import { PageMain } from "@/components/page-main";
import { SiteHeader } from "@/components/site-header";
import { requireUser } from "@/server/session";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();

  return (
    <>
      <KeepSession />
      <SiteHeader>
        <DesktopNavigation />
        <AccountMenu username={user.username} />
      </SiteHeader>
      <PageMain>
        {children}
        <CollectionSync key={user.id} userId={user.id} />
      </PageMain>
      <MobileNavigation username={user.username} />
    </>
  );
}
