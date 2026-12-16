import type { Actor, Booking } from "@/shared/api";
import { BookingOrigin } from "@/features/dashboard/components/BookingOrigin";

export function BookingClientTab({ booking, users }: { booking: Booking; users: Actor[] }) {
  return (
    <div className="vehicle-detail-box booking-detail-client">
      <h3>{booking.customer}</h3>
      {booking.clientId != null && <p>Client #{booking.clientId}</p>}
      <BookingOrigin booking={booking} users={users} />
    </div>
  );
}
