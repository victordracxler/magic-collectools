import type { ReactNode } from "react";

export function PageTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight text-balance sm:text-[2.125rem]">
      {children}
    </h1>
  );
}
