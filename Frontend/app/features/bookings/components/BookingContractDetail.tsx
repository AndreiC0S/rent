"use client";
import { useEffect, useState } from "react";
import { day, localDateTime, type Actor, type Booking, type Car, type DamagePoint } from "@/shared/api";
import { updateBooking } from "@/features/bookings/api";
import { BookingDetailHeader } from "./booking-detail/BookingDetailHeader";
import { BookingDetailsTab } from "./booking-detail/BookingDetailsTab";
import { BookingVehicleTab } from "./booking-detail/BookingVehicleTab";
import { BookingClientTab } from "./booking-detail/BookingClientTab";
import { BookingDamagesTab } from "./booking-detail/BookingDamagesTab";
import { BookingDocumentsTab } from "./booking-detail/BookingDocumentsTab";
import { BookingPayments } from "@/features/finance/components/BookingPayments";

export type Stage = "pickup" | "return" | "settle" | "done" | "cancelled" | "no_show";
export type HandoverForm = { km: string; fuel: string; notes: string; location: string };

type ContractTab = "detalii" | "plati" | "vehicul" | "client" | "avarii" | "document";

const tabs: { id: ContractTab; label: string }[] = [
  { id: "detalii", label: "Detalii" },
  { id: "plati", label: "Plăți" },
  { id: "vehicul", label: "Resursă" },
  { id: "client", label: "Client" },
  { id: "avarii", label: "Avarii" },
  { id: "document", label: "Document" },
];

const emptyForm = (): HandoverForm => ({ km: "", fuel: "100", notes: "", location: "" });

/** Doar câmpurile relevante pentru tip: km și combustibil la vehicule, contor de ore la utilaje, nimic la apartamente. */
function handoverPayload(kind: Booking["kind"], form: HandoverForm) {
  const out: Record<string, unknown> = { notes: form.notes, location: form.location };
  if (kind !== "apartment" && form.km !== "") out.km = Number(form.km);
  if (kind === "vehicle" && form.fuel !== "") out.fuel = Number(form.fuel);
  return out;
}

const actionLabels: Record<string, { pickup: string; picked: string; returned: string }> = {
  vehicle: { pickup: "Predă vehiculul clientului", picked: "Predarea vehiculului a fost confirmată.", returned: "Returnarea vehiculului a fost înregistrată." },
  apartment: { pickup: "Confirmă check-in", picked: "Check-in confirmat.", returned: "Check-out înregistrat." },
  equipment: { pickup: "Predă utilajul clientului", picked: "Predarea utilajului a fost confirmată.", returned: "Returnarea utilajului a fost înregistrată." },
};

export function BookingContractDetail({
  booking,
  cars,
  users,
  can,
  busy,
  run,
  onBack,
}: {
  booking: Booking;
  cars: Car[];
  users: Actor[];
  can: (permission: string) => boolean;
  busy: boolean;
  run: (action: () => Promise<unknown>, message: string, after?: () => void) => Promise<void>;
  onBack: () => void;
}) {
  const [tab, setTab] = useState<ContractTab>("detalii");
  const [pickupForm, setPickupForm] = useState<HandoverForm>(emptyForm());
  const [returnForm, setReturnForm] = useState<HandoverForm>(emptyForm());
  const [effectiveAt, setEffectiveAt] = useState(localDateTime());
  const [pickupDamagePoints, setPickupDamagePoints] = useState<DamagePoint[]>([]);
  const [returnDamagePoints, setReturnDamagePoints] = useState<DamagePoint[]>([]);

  const car = cars.find((c) => c.id === booking.vehicle);
  const kind = booking.kind ?? "vehicle";
  const labels = actionLabels[kind] ?? actionLabels.vehicle;
  const carMileage = kind === "equipment" ? car?.attributes?.hoursMeter : car?.details?.mileage;

  useEffect(() => {
    setTab("detalii");
    setPickupForm({ ...emptyForm(), km: carMileage != null ? String(carMileage) : "" });
    setReturnForm({
      km: booking.pickupKm != null ? String(booking.pickupKm) : "",
      fuel: booking.pickupFuel != null ? String(booking.pickupFuel) : "100",
      notes: "",
      location: "",
    });
    setEffectiveAt(localDateTime());
    setPickupDamagePoints([]);
    setReturnDamagePoints([]);
  }, [booking.id, booking.status, carMileage]);

  const stage: Stage =
    booking.status === "cancelled"
      ? "cancelled"
      : booking.status === "no_show"
        ? "no_show"
        : booking.status === "completed"
          ? "done"
          : booking.status === "returned"
            ? "settle"
            : booking.status === "active"
              ? "return"
              : "pickup";
  const pickupDue =
    booking.status === "confirmed" &&
    booking.start <= day() &&
    localDateTime() < (booking.endAt || `${booking.finish}T${booking.returnTime ?? "09:00"}`);
  const canManage = can("bookings.manage");

  function confirmPickup() {
    void run(
      () =>
        updateBooking(booking.id, {
          status: "active",
          pickupDetails: { ...handoverPayload(kind, pickupForm), effectiveAt, damagePoints: pickupDamagePoints },
        }),
      labels.picked,
    );
  }

  function confirmReturn() {
    void run(
      () =>
        updateBooking(booking.id, {
          status: "returned",
          returnDetails: { ...handoverPayload(kind, returnForm), effectiveAt, damagePoints: returnDamagePoints },
        }),
      labels.returned,
    );
  }

  function confirmComplete() {
    void run(
      () => updateBooking(booking.id, { status: "completed" }),
      "Închirierea a fost finalizată.",
    );
  }

  const primaryAction =
    !canManage
      ? null
      : stage === "pickup"
        ? { label: labels.pickup, onClick: confirmPickup, disabled: !pickupDue }
        : stage === "return"
          ? { label: "Confirmă returnarea", onClick: confirmReturn }
          : stage === "settle"
            ? { label: "Finalizează închirierea", onClick: confirmComplete }
            : null;

  return (
    <section className="panel vehicle-detail-panel booking-detail-panel">
      <BookingDetailHeader booking={booking} busy={busy} primaryAction={primaryAction} onBack={onBack} />
      <nav className="booking-tabs vehicle-detail-tabs" aria-label="Secțiuni contract">
        {tabs.filter((t) => t.id !== "plati" || can("finance.view")).map((t) => (
          <button key={t.id} className={tab === t.id ? "active" : ""} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
      {tab === "detalii" && (
        <BookingDetailsTab
          booking={booking}
          stage={stage}
          pickupDue={pickupDue}
          pickupForm={pickupForm}
          onPickupFormChange={(patch) => setPickupForm((f) => ({ ...f, ...patch }))}
          carMileageKnown={carMileage != null}
          returnForm={returnForm}
          onReturnFormChange={(patch) => setReturnForm((f) => ({ ...f, ...patch }))}
          effectiveAt={effectiveAt}
          onEffectiveAtChange={setEffectiveAt}
        />
      )}
      {tab === "plati" && can("finance.view") && <BookingPayments bookingId={booking.id} canWrite={can("finance.write")} />}
      {tab === "vehicul" && <BookingVehicleTab booking={booking} car={car} />}
      {tab === "client" && <BookingClientTab booking={booking} users={users} />}
      {tab === "avarii" && (
        <BookingDamagesTab
          booking={booking}
          stage={stage}
          pickupDamagePoints={pickupDamagePoints}
          onPickupDamagePointsChange={setPickupDamagePoints}
          returnDamagePoints={returnDamagePoints}
          onReturnDamagePointsChange={setReturnDamagePoints}
        />
      )}
      {tab === "document" && <BookingDocumentsTab bookingId={booking.id} canWrite={can("documents.write")} />}
    </section>
  );
}
