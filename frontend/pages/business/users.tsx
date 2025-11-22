import { BusinessUserTable } from "../../components/BusinessUserTable";
import { withProtectedPage } from "../../components/ProtectedRoute";
import { useOwnerBusinessUsers } from "../../hooks/useBusinessUsers";

function BusinessUsersPage() {
  const { users, loading, error, refresh } = useOwnerBusinessUsers();
  const owners = users.filter((user) => user.membership_role === "owner").length;
  const staff = users.filter((user) => user.membership_role === "staff").length;

  return (
    <div className="admin-dashboard">
      <div className="admin-hero">
        <div>
          <h1>Team roster</h1>
          <p>Review who can access this workspace. Role changes require help from a platform admin.</p>
        </div>
        <div className="admin-hero__actions">
          <button type="button" onClick={() => refresh()}>
            Refresh roster
          </button>
        </div>
      </div>

      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <span>Total teammates</span>
          <strong>{users.length}</strong>
        </div>
        <div className="admin-kpi-card">
          <span>Owners</span>
          <strong>{owners}</strong>
        </div>
        <div className="admin-kpi-card">
          <span>Staff</span>
          <strong>{staff}</strong>
        </div>
      </div>

      <div className="admin-card">
        <div className="admin-card__header">
          <div>
            <h2>Roster details</h2>
            <p>Keep track of who has access and their responsibilities.</p>
          </div>
        </div>
        <BusinessUserTable users={users} loading={loading} error={error} onRefresh={refresh} />
      </div>
    </div>
  );
}

export default withProtectedPage(BusinessUsersPage);

