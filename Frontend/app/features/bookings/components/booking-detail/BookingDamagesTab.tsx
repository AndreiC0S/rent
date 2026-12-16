import type { Booking, DamagePoint } from "@/shared/api";
import { CarDamageDiagram } from "@/shared/ui/CarDamageDiagram";
import type { Stage } from "../BookingContractDetail";

export function BookingDamagesTab({
  booking,
  stage,
  pickupDamagePoints,
  onPickupDamagePointsChange,
  returnDamagePoints,
  onReturnDamagePointsChange,
}: {
  booking: Booking;
  stage: Stage;
  pickupDamagePoints: DamagePoint[];
  onPickupDamagePointsChange: (points: DamagePoint[]) => void;
  returnDamagePoints: DamagePoint[];
  onReturnDamagePointsChange: (points: DamagePoint[]) => void;
}) {
  if (stage === "cancelled" || stage === "no_show") {
    return (
      <p>
        {stage === "no_show"
          ? "Clientul nu s-a prezentat — nu există daune înregistrate."
          : "Contractul a fost anulat înainte de predare — nu există daune înregistrate."}
      </p>
    );
  }

  return (
    <div className="booking-detail-damages">
      <h3>La predare</h3>
      <CarDamageDiagram
        points={stage === "pickup" ? pickupDamagePoints : booking.pickupDamagePoints || []}
        onChange={stage === "pickup" ? onPickupDamagePointsChange : undefined}
      />

      {stage === "pickup" && <p className="muted-note">Secțiunea de returnare devine disponibilă după predare.</p>}

      {(stage === "return" || stage === "settle" || stage === "done") && (
        <>
          <h3>La returnare</h3>
          {stage === "return" && (booking.pickupDamagePoints?.length ?? 0) > 0 && (
            <p className="muted-note">Punctele gri sunt daunele marcate la predare, pentru comparație.</p>
          )}
          <CarDamageDiagram
            points={stage === "return" ? returnDamagePoints : booking.returnDamagePoints || []}
            onChange={stage === "return" ? onReturnDamagePointsChange : undefined}
            referencePoints={booking.pickupDamagePoints}
          />
        </>
      )}
    </div>
  );
}
