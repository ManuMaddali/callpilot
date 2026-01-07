import type { PhoneOrder, PhoneOrderStatus } from "../../types/phone";

const formatDateParts = (value?: string | null) => {
  if (!value) {
    return { date: "", time: "" };
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { date: value, time: "" };
  }
  return {
    date: date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }),
    time: date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
  };
};

type PhoneOrdersTableProps = {
  orders: PhoneOrder[];
  loading?: boolean;
  updatingId: number | null;
  onRefresh: () => void;
  onUpdateStatus: (orderId: number, status: PhoneOrderStatus) => Promise<void>;
  onSelectOrder?: (order: PhoneOrder) => void;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
};

const formatMoney = (cents?: number | null) => {
  if (typeof cents !== "number") {
    return "—";
  }
  return `$${(cents / 100).toFixed(2)}`;
};

const STATUS_ACTIONS: PhoneOrderStatus[] = ["in_progress", "ready", "completed", "cancelled"];

const statusClassName: Record<string, string> = {
  new: "app-pill--accent",
  in_progress: "app-pill--warning",
  ready: "app-pill--success",
  completed: "bg-surface-alt text-muted",
  cancelled: "app-pill--danger",
  sent_to_pos: "bg-surface-alt text-muted",
};

export default function PhoneOrdersTable({
  orders,
  loading,
  updatingId,
  onRefresh,
  onUpdateStatus,
  onSelectOrder,
  page,
  totalPages,
  onPageChange,
}: PhoneOrdersTableProps) {
  const handlePrevPage = () => {
    if (page > 1) {
      onPageChange(page - 1);
    }
  };

  const handleNextPage = () => {
    if (page < totalPages) {
      onPageChange(page + 1);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          Showing {orders.length} order{orders.length === 1 ? "" : "s"}
        </p>
        <button type="button" className="text-sm text-accent hover:opacity-90" onClick={onRefresh} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs uppercase text-muted tracking-wide">
              <th className="py-2 pr-3 font-semibold whitespace-nowrap">Time</th>
              <th className="py-2 pr-3 font-semibold whitespace-nowrap">Customer</th>
              <th className="py-2 pr-3 font-semibold whitespace-nowrap">Type</th>
              <th className="py-2 pr-3 font-semibold whitespace-nowrap">Items</th>
              <th className="py-2 pr-3 font-semibold whitespace-nowrap">Total</th>
              <th className="py-2 pr-3 font-semibold whitespace-nowrap">Status</th>
              <th className="py-2 pl-3 font-semibold text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && !orders.length ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-muted bg-surface-alt">
                  Loading orders…
                </td>
              </tr>
            ) : !orders.length ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-muted bg-surface-alt">
                  No phone orders yet today.
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id} className="border-t border-border align-top hover:bg-surface-alt">
                  <td className="py-3 pr-3 whitespace-nowrap">
                    {(() => {
                      const { date, time } = formatDateParts(order.created_at);
                      return (
                        <div className="flex flex-col leading-tight">
                          <span className="text-xs text-muted">{date || "—"}</span>
                          <span className="text-sm font-medium text-text">{time || ""}</span>
                        </div>
                      );
                    })()}
                  </td>
                  <td className="py-3 pr-3 whitespace-nowrap">
                    <div className="font-medium text-text">{order.customer_name || "Unknown"}</div>
                    <div className="text-xs text-muted">{order.customer_phone || "—"}</div>
                  </td>
                  <td className="py-3 pr-3 capitalize whitespace-nowrap">
                    <span className="font-medium">{order.order_type}</span>
                    {order.delivery_address?.line1 && (
                      <p className="text-xs text-muted">{order.delivery_address.line1}</p>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <ul className="space-y-1 text-xs text-muted">
                      {order.items.slice(0, 3).map((item) => (
                        <li key={item.id}>
                          {item.quantity}× {item.menu_item_name}
                          {item.allergen_tags?.length ? (
                            <span className="ml-2 rounded-full bg-danger/10 px-2 py-0.5 text-[10px] text-danger">
                              {item.allergen_tags.join(", ")}
                            </span>
                          ) : null}
                        </li>
                      ))}
                      {order.items.length > 3 && <li>+{order.items.length - 3} more</li>}
                    </ul>
                  </td>
                  <td className="py-3 pr-3">{formatMoney(order.total_cents)}</td>
                  <td className="py-3 pr-3">
                    <span
                      className={`app-pill text-xs capitalize ${statusClassName[order.status] || "bg-surface-alt text-muted"}`}
                    >
                      {order.status.replaceAll("_", " ")}
                    </span>
                    {order.notification_status === "failed" && (
                      <p className="text-xs text-danger">Webhook failed</p>
                    )}
                    {order.allergies && (
                      <p className="text-xs text-danger mt-1">
                        Allergies: <span className="font-semibold">{order.allergies}</span>
                      </p>
                    )}
                  </td>
                  <td className="py-3 pl-3 text-right whitespace-nowrap">
                    <div className="flex flex-wrap justify-end gap-2">
                      {onSelectOrder && (
                        <button
                          type="button"
                          className="btn-ghost text-xs font-semibold hover:text-accent"
                          onClick={() => onSelectOrder(order)}
                        >
                          View
                        </button>
                      )}
                      {STATUS_ACTIONS.map((status) => (
                        <button
                          key={`${order.id}-${status}`}
                          type="button"
                          className="btn-ghost text-xs"
                          onClick={() => onUpdateStatus(order.id, status)}
                          disabled={updatingId === order.id || order.status === status}
                        >
                          {status.replaceAll("_", " ")}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-sm text-muted">
          <button type="button" className="btn-secondary" onClick={handlePrevPage} disabled={page === 1 || loading}>
            Previous
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleNextPage}
            disabled={page === totalPages || loading}
          >
            Next
          </button>
        </div>
        <p className="text-sm text-muted">
          Page {page} of {totalPages}
        </p>
      </div>
    </div>
  );
}

