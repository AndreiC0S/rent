export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 16.5h14" />
          <path d="M3.5 16.5v-2.8a2 2 0 0 1 .9-1.7l1.6-1 1.6-3.2a1.5 1.5 0 0 1 1.3-.8h6.2a1.5 1.5 0 0 1 1.3.8l1.6 3.2 1.6 1a2 2 0 0 1 .9 1.7v2.8" />
          <circle cx="7.5" cy="16.5" r="1.8" fill="currentColor" />
          <circle cx="16.5" cy="16.5" r="1.8" fill="currentColor" />
        </svg>
      </span>
      <span className="brand-text">
        <strong>Rent Desk</strong>
        <small>Rent a car</small>
      </span>
    </div>
  );
}
