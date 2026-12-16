import { UserManager } from "@repo/dashboard";
import { createUser, deleteUser, renameUser, setUserRole } from "@repo/platform/actions/admin";
import { hasServiceRole } from "@/lib/config";
import { getBrandOrders, getBrandUsers, getSessionProfile } from "@/lib/data";

export default async function UsersPage() {
  const [users, orders, profile] = await Promise.all([
    getBrandUsers(),
    getBrandOrders(),
    getSessionProfile(),
  ]);

  const lastOrderByEmail: Record<string, string> = {};
  for (const order of orders) {
    const key = order.email.trim().toLowerCase();
    if (!key) continue;
    if (!lastOrderByEmail[key]) {
      lastOrderByEmail[key] = order.createdAt;
    }
  }

  return (
    <>
      <div className="cms-head">
        <div>
          <h1>Users</h1>
          <p>Customers appear after they order or after you create them. Admins belong to this store.</p>
        </div>
      </div>
      <UserManager
        users={users}
        currentUserId={profile?.id ?? ""}
        lastOrderByEmail={lastOrderByEmail}
        renameAction={renameUser}
        roleAction={setUserRole}
        deleteAction={deleteUser}
        createAction={createUser}
        canManageAccounts={hasServiceRole()}
      />
    </>
  );
}
