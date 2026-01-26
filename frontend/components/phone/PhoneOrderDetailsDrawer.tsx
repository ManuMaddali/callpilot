import type { PhoneOrder, PhoneOrderStatus } from "../../types/phone";

type PhoneOrderDetailsDrawerProps = {
  order: PhoneOrder | null;
  onClose: () => void;
  onUpdateStatus: (orderId: number, status: PhoneOrderStatus) => Promise<void>;
  updatingId: number | null;
};

const STATUS_ACTIONS: PhoneOrderStatus[] = ["in_progress", "ready", "completed", "cancelled"];

const DetailRow = ({ label, value }: { label: string; value: string | null | undefined }) => (
  <div>
    <p className="text-xs uppercase text-muted">{label}</p>
    <p className="text-sm text-text">{value || "—"}</p>
  </div>
);

export default function PhoneOrderDetailsDrawer({
  order,
  onClose,
  onUpdateStatus,
  updatingId,
}: PhoneOrderDetailsDrawerProps) {
  if (!order) {
    return null;
  }

  const handleStatusClick = async (status: PhoneOrderStatus) => {
    await onUpdateStatus(order.id, status);
  };

  return (
    <div className="rounded-2xl border border-border bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-text">Order #{order.id}</h3>
          <p className="text-sm text-muted">
            {new Date(order.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
          </p>
        </div>
        <button type="button" className="btn-ghost text-sm" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <DetailRow label="Customer" value={order.customer_name} />
        <DetailRow label="Phone" value={order.customer_phone} />
        <DetailRow label="Order type" value={order.order_type} />
        <DetailRow label="Scheduled" value={order.scheduled_for || "ASAP"} />
        <DetailRow label="Allergies" value={order.allergies} />
        <DetailRow label="Notes" value={order.notes} />
        {order.delivery_address?.line1 && (
          <DetailRow
            label="Delivery address"
            value={`${order.delivery_address.line1}${
              order.delivery_address.line2 ? `, ${order.delivery_address.line2}` : ""
            }`}
          />
        )}
        {order.delivery_instructions && (
          <DetailRow label="Instructions" value={order.delivery_instructions} />
        )}
      </div>

      <div className="mt-4 space-y-2">
        <p className="text-xs uppercase text-muted">Items</p>
        <div className="space-y-2 rounded-2xl border border-border bg-surface-alt p-3">
          {order.items.map((item) => (
            <div key={item.id} className="flex flex-col gap-1 border-b border-border pb-2 last:border-none last:pb-0">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-text">
                  {item.quantity}× {item.menu_item_name}
                </p>
                <p className="text-sm text-text">{item.total_price_cents ? `$${(item.total_price_cents / 100).toFixed(2)}` : "—"}</p>
              </div>
              {item.special_instructions && (
                <p className="text-xs text-muted">Notes: {item.special_instructions}</p>
              )}
              {item.allergen_tags?.length ? (
                <div className="flex flex-wrap gap-1">
                  {item.allergen_tags.map((tag) => (
                    <span key={tag} className="app-pill app-pill--warning text-[10px]">
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <p className="text-xs uppercase text-muted">Status</p>
        <div className="flex flex-wrap gap-2">
          {STATUS_ACTIONS.map((status) => (
            <button
              key={status}
              type="button"
              className="btn-secondary text-xs"
              onClick={() => handleStatusClick(status)}
              disabled={updatingId === order.id || order.status === status}
            >
              {status.replaceAll("_", " ")}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}






