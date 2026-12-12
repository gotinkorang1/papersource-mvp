import type { Metadata } from "next";
import Link from "next/link";
import { RfqForm } from "@/components/quotes/rfq-form";
import { readCustomerActor } from "@/lib/customer/require";
import { getCustomerOrganisation } from "@/features/account/organisation";
import { listCustomerAddresses } from "@/features/account/addresses";
import { listQuoteLines } from "@/features/quotations/repository";
import { isDatabaseConfigured } from "@/lib/db/client";
import { readCommerceIdentity } from "@/lib/customer/commerce";
import { pageMetadata } from "@/lib/seo";
import { paperButton } from "@/components/commerce/paper-button";

// Reads the visitor's basket session, so it is rendered for each request.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { ...pageMetadata({ title: "Request a stationery quote", description: "Send PaperSource Ghana your product list, quantities and delivery requirements for a tailored quotation.", path: "/request-quote" }), robots: { index: false, follow: true } };

export default async function RequestQuotePage() {
  const databaseConfigured = isDatabaseConfigured();
  const [sessionId, customer] = databaseConfigured
    ? await Promise.all([readCommerceIdentity(), readCustomerActor()])
    : [null, null] as const;
  const [lines, organization, saved] = await Promise.all([
    sessionId ? listQuoteLines(sessionId) : Promise.resolve([]),
    customer ? getCustomerOrganisation(customer.profileId) : Promise.resolve(null),
    customer ? listCustomerAddresses(customer.profileId) : Promise.resolve([]),
  ]);
  const preferred = saved.find((address) => address.isDefault) ?? saved[0];

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 md:py-16 lg:px-8">
      <div className="max-w-3xl rounded-3xl border border-border bg-muted/30 p-6 sm:p-10">
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-paper-green">Tailored pricing</p>
      <h1 className="mt-3 font-heading text-4xl font-semibold tracking-tight text-ink md:text-5xl">Request a quote</h1>
      <p className="mt-4 text-lg leading-8 text-slate">
        Guests can submit. Organisation, phone and email are required. Optional
        PDF, Excel, Word or image attachments stay private.
      </p>
      </div>
      {lines.length === 0 ? (
        <div className="mt-8 space-y-4">
          <p className="text-slate">Add products to your quote list before requesting a tailored quotation.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/quote" className={paperButton({ variant: "quote" })}>Open quote list</Link>
            <Link href="/quick-order" className={paperButton({ variant: "secondary" })}>Use Quick Order</Link>
          </div>
        </div>
      ) : (
        <>
          <ul className="mt-8 rounded-2xl border border-border bg-card p-5 text-sm text-ink shadow-sm">
            {lines.map((line) => (
              <li key={line.id}>
                {line.name} × {line.quantity}
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <RfqForm customer={customer ?? undefined} organization={organization}
              defaultAddress={preferred ? {
                fullName: preferred.fullName, phone: preferred.phone,
                region: preferred.region, cityTown: preferred.cityTown,
                areaSuburb: preferred.areaSuburb ?? "", streetLandmark: preferred.streetLandmark ?? "",
                ghanapostGps: preferred.ghanapostGps ?? "", deliveryInstructions: preferred.deliveryInstructions ?? "",
                deliveryArea: preferred.deliveryArea === "tema" || preferred.deliveryArea === "other" || preferred.deliveryArea === "pickup" ? preferred.deliveryArea : "accra",
              } : undefined} />
          </div>
        </>
      )}
    </main>
  );
}
