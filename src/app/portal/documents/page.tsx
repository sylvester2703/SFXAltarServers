import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { documents } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { hasAnyRole, hasPermission } from "@/lib/rbac";
import { createSignedDocumentDownloadToken } from "@/lib/storage";
import { DocumentsClient } from "@/components/DocumentsClient";

export const dynamic = "force-dynamic";

export default async function DocumentsPage() {
  const user = (await getCurrentUser())!;
  const db = await getDb();

  const allDocs = await db.select().from(documents).orderBy(desc(documents.createdAt));
  const isStaff = hasAnyRole(user.roles, ["super_admin", "animator"]);
  const isPriest = user.roles.includes("parish_priest");

  const visible = allDocs
    .filter((d) => {
      if (isStaff) return true;
      if (d.visibility === "priest_animators") return isPriest;
      if (d.visibility === "animators_only") return false;
      return true;
    })
    .map((d) => ({
      ...d,
      downloadUrl: `/api/documents?download=${d.id}&token=${createSignedDocumentDownloadToken(
        d.id,
        user.id
      )}`,
    }));

  return (
    <div className="space-y-6">
      <header className="border-b border-charcoal pb-4">
        <p className="text-xs uppercase tracking-widest text-gold-dark font-semibold">
          Secure File Repository
        </p>
        <h1 className="font-serif text-3xl font-semibold text-burgundy mt-1">
          Documents & Liturgical Resources
        </h1>
      </header>

      <DocumentsClient
        initialDocs={visible}
        canManage={hasPermission(user.roles, "documents:manage")}
        canDelete={hasAnyRole(user.roles, ["super_admin", "animator", "parish_priest"])}
      />
    </div>
  );
}
