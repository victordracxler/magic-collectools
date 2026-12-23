import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { ReadingWidth } from "@/components/page-main";
import { buttonClass } from "@/components/ui/button";
import { PageTitle } from "@/components/ui/page-title";
import { getUser } from "@/server/session";

export default async function HomePage() {
  if (await getUser(await headers())) redirect("/colecao");

  const app = await getTranslations("App");
  const t = await getTranslations("Home");

  return (
    <ReadingWidth>
      <PageTitle>{t("title")}</PageTitle>
      <p className="text-muted">{app("description")}</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/criar-conta" className={buttonClass("primary")}>
          {t("signUp")}
        </Link>
        <Link href="/entrar" className={buttonClass("outline")}>
          {t("signIn")}
        </Link>
      </div>
    </ReadingWidth>
  );
}
