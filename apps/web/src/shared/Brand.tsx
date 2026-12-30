import { Link } from "react-router";

export function Brand({ to = "/" }: { to?: string }) {
  return (
    <Link className="mf-logo" to={to}>
      <img src="/mark.svg" alt="" width="30" height="30" />
      MindFlow
    </Link>
  );
}
