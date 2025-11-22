import { useCallback, useEffect, useMemo, useState } from "react";

import { ApiError, useApi } from "./useApi";

export type MembershipRole = "owner" | "staff";

export type BusinessUser = {
  user_id: number;
  email: string;
  name?: string | null;
  membership_role: string;
  global_role: string;
  user_created_at: string;
  membership_created_at: string;
};

type BusinessUserListResponse = {
  items: BusinessUser[];
};

type UseBusinessUsersResult = {
  users: BusinessUser[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

function useBusinessUsersQuery(path: string | null): UseBusinessUsersResult {
  const api = useApi();
  const [users, setUsers] = useState<BusinessUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    if (!path) {
      setUsers([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await api.get<BusinessUserListResponse>(path);
      setUsers(response.items);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Unable to load users.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [api, path]);

  useEffect(() => {
    if (!path) {
      return;
    }
    fetchUsers().catch(() => {
      // errors handled within fetchUsers
    });
  }, [fetchUsers, path]);

  const refresh = useCallback(async () => {
    if (!path) {
      return;
    }
    await fetchUsers();
  }, [fetchUsers, path]);

  return useMemo(
    () => ({
      users,
      loading,
      error,
      refresh,
    }),
    [users, loading, error, refresh]
  );
}

export function useAdminBusinessUsers(businessId?: number) {
  const api = useApi();
  const path = typeof businessId === "number" ? `/admin/businesses/${businessId}/users` : null;
  const query = useBusinessUsersQuery(path);

  const updateRole = useCallback(
    async (userId: number, role: MembershipRole) => {
      if (!businessId) {
        return;
      }
      await api.patch<BusinessUser>(`/admin/businesses/${businessId}/users/${userId}/role`, {
        role,
      });
      await query.refresh();
    },
    [api, businessId, query]
  );

  return useMemo(
    () => ({
      ...query,
      updateRole,
    }),
    [query, updateRole]
  );
}

export function useOwnerBusinessUsers() {
  return useBusinessUsersQuery("/business/users");
}

