/**
 * Yen Trans Maritime (YML) logo — the real brand asset (public/yml-logo.png).
 */
export function Logo({ height = 38 }: { height?: number }) {
  return (
    <img
      src={`${import.meta.env.BASE_URL}yml-logo.png`}
      alt="Yen Trans Maritime — YML"
      style={{ height, width: "auto", display: "block" }}
    />
  );
}
