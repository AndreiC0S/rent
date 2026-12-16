export function Plate({ value }: { value: string }) {
  return (
    <span className="plate" aria-label={`Număr de înmatriculare ${value}`}>
      <span className="plate-eu" aria-hidden="true">RO</span>
      <span className="plate-number">{value}</span>
    </span>
  );
}
