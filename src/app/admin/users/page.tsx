import { UsersControlTable } from "@/components/admin/users-control-table";
import { PageHeader } from "@/components/shared/page-header";
import { isSuperAdmin, requireAdminPage } from "@/lib/admin-auth";
import { serializeForClient } from "@/lib/utils";
import { userListQuerySchema } from "@/lib/validators/admin";
import { listUsers } from "@/services/admin-user.service";

interface PageProps {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminUsersPage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const query = userListQuerySchema.parse({
    search: typeof sp.search === "string" ? sp.search : undefined,
    role: typeof sp.role === "string" ? sp.role : undefined,
    page: typeof sp.page === "string" ? sp.page : undefined,
  });

  const [ctx, result] = await Promise.all([
    requireAdminPage(),
    listUsers(query),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Users & Roles"
        description={
          isSuperAdmin(ctx.role)
            ? "Manage platform accounts, change roles, and suspend or reactivate users."
            : "View platform user accounts."
        }
      />
      <UsersControlTable
        data={serializeForClient(result)}
        currentUserId={ctx.userId}
        canEdit={isSuperAdmin(ctx.role)}
      />
    </div>
  );
}
