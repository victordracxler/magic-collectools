import type { Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";

import { AccountMenu } from "@/components/account/account-menu";
import { KeepSession } from "@/components/account/keep-session";
import { DesktopNavigation, MobileNavigation } from "@/components/app-navigation";
import { CollectionSync } from "@/components/offline/collection-sync";
import { ThemeSync } from "@/components/offline/theme-sync";
import { PageMain } from "@/components/page-main";
import { SiteHeader } from "@/components/site-header";
import { barColors } from "@/lib/theme";
import { getUser, requireUser } from "@/server/session";
import { readTheme } from "@/server/theme";

export async function generateViewport(): Promise<Viewport> {
  const user = await getUser(await headers());
  return { themeColor: barColors(user && (await readTheme(user.id))) };
}

export default async function AppLayout({ children }: { children: ReactNode }) {
  // Só o que o navegador usa: o que vai para os componentes dele fica no código da página.
  const { id, username } = await requireUser();
  const user = { id, username };

  return (
    <ThemeSync key={user.id} account={{ id: user.id, theme: await readTheme(user.id) }}>
      <KeepSession />
      <SiteHeader>
        <DesktopNavigation />
        <AccountMenu user={user} />
      </SiteHeader>
      <PageMain>
        {children}
        <CollectionSync key={user.id} userId={user.id} />
      </PageMain>
      <MobileNavigation user={user} />
    </ThemeSync>
  );
}
