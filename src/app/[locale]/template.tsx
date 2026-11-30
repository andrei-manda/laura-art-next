/**
 * Route transition. A template remounts on every navigation, so the
 * `page-enter` animation replays each time (the old app keyed a wrapper by pathname).
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
