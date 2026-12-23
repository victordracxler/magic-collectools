import Link from "next/link";
import { useTranslations } from "next-intl";

import { PageMain, ReadingWidth } from "@/components/page-main";
import { SiteHeader } from "@/components/site-header";
import { textLinkClass } from "@/components/ui/button";
import { PageTitle } from "@/components/ui/page-title";

export default function NotFound() {
  const t = useTranslations("NotFound");

  return (
    <>
      <SiteHeader />
      <PageMain>
        <ReadingWidth>
          <PageTitle>{t("title")}</PageTitle>
          <p className="text-muted">{t("description")}</p>
          <Link href="/" className={textLinkClass}>
            {t("backHome")}
          </Link>
        </ReadingWidth>
      </PageMain>
    </>
  );
}
