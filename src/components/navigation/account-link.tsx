"use client";

import Link from "next/link";
import { useViewer } from "@/features/preview/dual-path-preview";

const accountLinkClass = "hidden min-h-11 items-center rounded-md px-2 text-sm text-graphite hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink lg:inline-flex";

/** "Sign in", or the signed-in customer's name once the visitor has loaded. */
export function AccountLink() {
  const customer = useViewer()?.customer;
  if (customer) {
    return (
      <Link href="/account" className={accountLinkClass}>
        {customer.fullName}
      </Link>
    );
  }
  return (
    <Link href="/login" className={accountLinkClass}>
      Sign in
    </Link>
  );
}
