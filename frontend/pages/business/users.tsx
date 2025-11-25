import { BusinessUserTable } from "../../components/BusinessUserTable";
import { withProtectedPage } from "../../components/ProtectedRoute";
import { useOwnerBusinessUsers } from "../../hooks/useBusinessUsers";

function BusinessUsersPage() {
  const { users, loading, error, refresh } = useOwnerBusinessUsers();
  const owners = users.filter((user) => user.membership_role === "owner").length;
  const staff = users.filter((user) => user.membership_role === "staff").length;

  const handleInviteClick = () => {
    const subject = encodeURIComponent("Join our Local AI Growth Suite workspace");
    const body = encodeURIComponent(
      `We use Local AI Growth Suite to manage reviews, social content, and AI phone agents.\n\nCreate your account here: ${
        typeof window !== "undefined" ? window.location.origin : ""
      }/signup`
    );
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1 mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Team</h1>
          <p className="muted">Manage who has access to this account.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="secondary" onClick={() => refresh()}>
            Refresh roster
          </button>
          <button type="button" className="primary" onClick={handleInviteClick}>
            Invite teammate
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card space-y-1">
          <p className="text-xs uppercase tracking-wide text-muted">Total teammates</p>
          <p className="text-2xl font-semibold text-text">{users.length}</p>
        </div>
        <div className="card space-y-1">
          <p className="text-xs uppercase tracking-wide text-muted">Owners</p>
          <p className="text-2xl font-semibold text-text">{owners}</p>
        </div>
        <div className="card space-y-1">
          <p className="text-xs uppercase tracking-wide text-muted">Staff</p>
          <p className="text-2xl font-semibold text-text">{staff}</p>
        </div>
      </div>

      <section className="card space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-text">Roster details</h2>
          <p className="muted text-sm">Keep track of who has access and their responsibilities.</p>
        </div>
        <BusinessUserTable users={users} loading={loading} error={error} onRefresh={refresh} hideMeta />
      </section>
    </div>
  );
}

export default withProtectedPage(BusinessUsersPage);

