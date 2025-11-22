import { useMemo, useState } from "react";

import type { BusinessUser, MembershipRole } from "../hooks/useBusinessUsers";

type Props = {
  users: BusinessUser[];
  loading: boolean;
  error?: string | null;
  onRefresh?: () => void | Promise<void>;
  editable?: boolean;
  onRoleChange?: (userId: number, role: MembershipRole) => Promise<void>;
};

const ROLE_OPTIONS: { label: string; value: MembershipRole }[] = [
  { label: "Owner", value: "owner" },
  { label: "Staff", value: "staff" },
];

const ROLE_BADGE_CLASS: Record<string, string> = {
  owner: "bg-indigo-900 text-indigo-100 border border-indigo-700",
  staff: "bg-slate-800 text-slate-100 border border-slate-600",
  admin: "bg-emerald-900 text-emerald-100 border border-emerald-700",
  default: "bg-gray-800 text-gray-200 border border-gray-600",
};

function formatDate(value: string) {
  try {
    return new Date(value).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return value;
  }
}

function RoleBadge({ label, tone }: { label: string; tone: string }) {
  const className = ROLE_BADGE_CLASS[tone] ?? ROLE_BADGE_CLASS.default;
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${className}`}>
      {label}
    </span>
  );
}

export function BusinessUserTable({
  users,
  loading,
  error,
  onRefresh,
  editable = false,
  onRoleChange,
}: Props) {
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);
  const editableRoles = ROLE_OPTIONS.map((option) => option.value);

  const counts = useMemo(() => {
    const owners = users.filter((user) => user.membership_role === "owner").length;
    const staff = users.filter((user) => user.membership_role === "staff").length;
    return { total: users.length, owners, staff };
  }, [users]);

  const handleRoleChange = async (userId: number, role: MembershipRole) => {
    if (!onRoleChange) {
      return;
    }
    setUpdatingUserId(userId);
    try {
      await onRoleChange(userId, role);
    } finally {
      setUpdatingUserId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold">Team members</h3>
          <p className="muted text-sm">
            {editable
              ? "View and adjust per-business roles."
              : "Read-only roster of everyone with access to this workspace."}
          </p>
        </div>
        {onRefresh && (
          <button
            type="button"
            className="rounded border border-gray-700 bg-gray-900 px-3 py-1 text-sm font-medium text-white transition hover:bg-gray-800 disabled:opacity-60"
            disabled={loading}
            onClick={() => {
              const maybePromise = onRefresh();
              if (maybePromise instanceof Promise) {
                void maybePromise;
              }
            }}
          >
            Refresh
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-6 text-sm text-gray-300">
        <div>
          <span className="text-xl font-semibold text-white">{counts.total}</span> members
        </div>
        <div>
          <span className="text-lg font-semibold text-white">{counts.owners}</span> owners
        </div>
        <div>
          <span className="text-lg font-semibold text-white">{counts.staff}</span> staff
        </div>
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="overflow-hidden rounded-lg border border-gray-800">
        {loading ? (
          <p className="p-4 text-sm text-gray-400">Loading roster…</p>
        ) : users.length === 0 ? (
          <p className="p-4 text-sm text-gray-400">No users found for this business.</p>
        ) : (
          <table className="min-w-full text-sm">
            <thead className="bg-gray-900 text-xs uppercase text-gray-400">
              <tr>
                <th className="py-3 pl-4 pr-4 text-left">User</th>
                <th className="py-3 pr-4 text-left">Membership role</th>
                <th className="py-3 pr-4 text-left">Global role</th>
                <th className="py-3 pr-4 text-left">Joined business</th>
                <th className="py-3 pr-4 text-left">User created</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user, index) => (
                <tr
                  key={user.user_id}
                  className={index % 2 === 0 ? "bg-gray-950" : "bg-gray-900"}
                >
                  <td className="py-4 pl-4 pr-4 align-top">
                    <div className="font-medium text-white">{user.name || "Unnamed user"}</div>
                    <div className="text-xs text-gray-400">{user.email}</div>
                  </td>
                  <td className="py-4 pr-4 align-top">
                    {editable && editableRoles.includes(user.membership_role as MembershipRole) ? (
                      <select
                        className="w-full rounded border border-gray-700 bg-gray-950 px-2 py-1 text-sm"
                        value={user.membership_role as MembershipRole}
                        disabled={updatingUserId === user.user_id}
                        onChange={(event) =>
                          handleRoleChange(user.user_id, event.target.value as MembershipRole)
                        }
                      >
                        {ROLE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <RoleBadge label={user.membership_role} tone={user.membership_role} />
                    )}
                  </td>
                  <td className="py-4 pr-4 align-top">
                    <RoleBadge label={user.global_role} tone={user.global_role} />
                  </td>
                  <td className="py-4 pr-4 align-top text-gray-200">
                    {formatDate(user.membership_created_at)}
                  </td>
                  <td className="py-4 pr-4 align-top text-gray-200">
                    {formatDate(user.user_created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

