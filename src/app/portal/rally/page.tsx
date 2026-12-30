import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { RallyClient } from "@/components/RallyClient";
import { currentYearIST } from "@/lib/timezone";

export const dynamic = "force-dynamic";

export default async function PortalRallyPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-3">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Annual Event
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy">
          Annual Altar Servers Rally
        </h1>
      </header>

      <RallyClient initialYear={currentYearIST()} />
    </div>
  );
}
