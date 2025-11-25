import { useMemo, useState } from "react";

import type { BusinessUser, MembershipRole } from "../hooks/useBusinessUsers";

type Props = {
  users: BusinessUser[];
  loading: boolean;
  error?: string | null;
  onRefresh?: () => void | Promise<void>;
  editable?: boolean;
  onRoleChange?: (userId: number, role: MembershipRole) => Promise<void>;
  hideMeta?: boolean;
};

const ROLE_OPTIONS: { label: string; value: MembershipRole }[] = [
  { label: "Owner", value: "owner" },
  { label: "Staff", value: "staff" },
];

const ROLE_BADGE_CLASS: Record<string, string> = {
  owner: "bg-accent-soft text-accent-strong",
  staff: "bg-surface-alt text-text",
  admin: "bg-success/10 text-success",
  default: "bg-surface-alt text-text",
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
  hideMeta = false,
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
      {!hideMeta && (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-text">Team members</h3>
              <p className="muted text-sm">
                {editable
                  ? "View and adjust per-business roles."
                  : "Read-only roster of everyone with access to this workspace."}
              </p>
            </div>
            {onRefresh && (
              <button
                type="button"
                className="secondary text-xs font-semibold"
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

          <div className="grid gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3">
              <p className="text-xs uppercase tracking-wide text-muted">Total members</p>
              <p className="text-lg font-semibold text-text">{counts.total}</p>
            </div>
            <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3">
              <p className="text-xs uppercase tracking-wide text-muted">Owners</p>
              <p className="text-lg font-semibold text-text">{counts.owners}</p>
            </div>
            <div className="rounded-2xl border border-border bg-surface-alt px-4 py-3">
              <p className="text-xs uppercase tracking-wide text-muted">Staff</p>
              <p className="text-lg font-semibold text-text">{counts.staff}</p>
            </div>
          </div>
        </>
      )}

      {error && <p className="text-sm text-danger">{error}</p>}

      <div className="rounded-2xl border border-border">
        {loading ? (
          <p className="p-4 text-sm text-muted">Loading roster…</p>
        ) : users.length === 0 ? (
          <p className="p-4 text-sm text-muted">No users found for this business.</p>
        ) : (
          <div className="divide-y divide-border">
            {users.map((user) => (
              <div
                key={user.user_id}
                className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between"
              >
                <div>
                  <p className="font-semibold text-text">{user.name || "Unnamed user"}</p>
                  <p className="text-sm text-muted">{user.email}</p>
                </div>
                <div className="grid w-full gap-2 md:w-auto md:grid-cols-2 md:items-center">
                  <div className="flex flex-col gap-1 text-sm">
                    <span className="text-xs uppercase tracking-wide text-muted">Membership role</span>
                    {editable && editableRoles.includes(user.membership_role as MembershipRole) ? (
                      <select
                        className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-text"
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
                  </div>
                  <div className="flex flex-col gap-1 text-sm">
                    <span className="text-xs uppercase tracking-wide text-muted">Global role</span>
                    <RoleBadge label={user.global_role} tone={user.global_role} />
                  </div>
                </div>
                <div className="grid gap-2 text-sm text-text md:grid-cols-2">
                  <div>
                    <span className="text-xs uppercase tracking-wide text-muted">Joined business</span>
                    <p>{formatDate(user.membership_created_at)}</p>
                  </div>
                  <div>
                    <span className="text-xs uppercase tracking-wide text-muted">User created</span>
                    <p>{formatDate(user.user_created_at)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

