import Link from "next/link";
import { useTranslations } from "next-intl";

import { ReadingWidth } from "@/components/page-main";
import { textLinkClass } from "@/components/ui/button";
import { PageTitle } from "@/components/ui/page-title";

export function NotFoundMessage() {
  const t = useTranslations("NotFound");

  return (
    <ReadingWidth>
      <PageTitle>{t("title")}</PageTitle>
      <p className="text-muted">{t("description")}</p>
      <Link href="/" className={textLinkClass}>
        {t("backHome")}
      </Link>
    </ReadingWidth>
  );
}
