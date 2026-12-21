import { statuses, type Booking } from "@/shared/api";
import { Plate } from "@/features/fleet/components/Plate";

export function BookingDetailHeader({
  booking,
  busy,
  primaryAction,
  onBack,
}: {
  booking: Booking;
  busy: boolean;
  primaryAction: { label: string; onClick: () => void; disabled?: boolean } | null;
  onBack: () => void;
}) {
  return (
    <div className="vehicle-detail-header booking-detail-header">
      <button type="button" className="secondary vehicle-detail-back" onClick={onBack} aria-label="Înapoi la rezervări">
        ← Înapoi
      </button>
      <div className="vehicle-detail-title">
        <h2>
          Contract #{booking.id} · {booking.customer}
        </h2>
        <p>
          {booking.name || `${booking.make} ${booking.model}`} {booking.plate ? <Plate value={booking.plate} /> : null}
        </p>
      </div>
      <span className={`status status-${booking.status}`}>{statuses[booking.status] || booking.status}</span>
      {primaryAction && (
        <button disabled={busy || primaryAction.disabled} onClick={primaryAction.onClick}>
          {primaryAction.label}
        </button>
      )}
    </div>
  );
}
