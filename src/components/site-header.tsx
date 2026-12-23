import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { ConnectionStatus } from "./offline/connection-status";
import { pageWidthClass } from "./page-main";

export function SiteHeader({ children }: { children?: ReactNode }) {
  const t = useTranslations("App");

  return (
    <header className="border-b border-line pt-[env(safe-area-inset-top)]">
      <div className={`flex h-15 items-center gap-10 ${pageWidthClass}`}>
        <Link href="/" className="inline-flex min-h-11 items-center text-xl font-bold">
          {t("name")}
        </Link>
        {children}
      </div>
      <ConnectionStatus />
    </header>
  );
}
