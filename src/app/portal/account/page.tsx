import { getCurrentUser } from "@/lib/auth";
import { ChangePasswordClient } from "@/components/ChangePasswordClient";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = (await getCurrentUser())!;

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Account & Security
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          {user.fullName}
        </h1>
        <p className="text-xs text-warmgrey mt-0.5">{user.email}</p>
      </header>

      <ChangePasswordClient />
    </div>
  );
}
