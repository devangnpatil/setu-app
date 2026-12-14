export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand" aria-label="Setu">
      <span className="brand-mark" aria-hidden="true">
        S
      </span>
      {!compact && <span>Setu</span>}
    </span>
  );
}

