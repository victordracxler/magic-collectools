import { NotFoundMessage } from "@/components/not-found-message";
import { PageMain } from "@/components/page-main";
import { SiteHeader } from "@/components/site-header";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <PageMain>
        <NotFoundMessage />
      </PageMain>
    </>
  );
}
