import type { Actor, Booking } from "@/shared/api";

const localTime = new Intl.DateTimeFormat("ro-RO", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Bucharest",
});

export function BookingOrigin({
  booking,
  users,
}: {
  booking: Booking;
  users: Actor[];
}) {
  const email =
    booking.creatorEmail ||
    users.find((user) => user.id === booking.owner)?.email;
  return (
    <small>
      Înregistrată de {email || "utilizatorul #" + booking.owner}
      {" · "}
      {booking.createdAt
        ? localTime.format(new Date(booking.createdAt))
        : "Ora înregistrării indisponibilă"}
    </small>
  );
}
