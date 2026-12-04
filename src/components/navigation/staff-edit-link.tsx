"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useCanEdit } from "@/features/preview/dual-path-preview";
import type { StorefrontEditArea } from "@/features/viewer/types";

/**
 * An inline admin shortcut shown only to staff who may edit this area. It is
 * resolved in the browser so the page itself can be served from the cache.
 */
export function StaffEditLink({ area, href, className, children = "Edit" }: { area: StorefrontEditArea; href: string; className?: string; children?: ReactNode }) {
  if (!useCanEdit(area)) return null;
  return <Link href={href} className={className}>{children}</Link>;
}
