import { Suspense } from "react";
import { ScreenerClient } from "../../components/ScreenerClient";

export default function ScreenerPage() {
  return (
    <Suspense
      fallback={
        <div
          className="panel"
          style={{ color: "var(--muted)", textAlign: "center", padding: "36px" }}
        >
          Loading SolVision Screener...
        </div>
      }
    >
      <ScreenerClient />
    </Suspense>
  );
}
