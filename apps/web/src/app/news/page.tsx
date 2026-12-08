import { Suspense } from "react";
import { NewsImpactClient } from "../../components/NewsImpactClient";

export default function NewsImpactPage() {
  return (
    <Suspense
      fallback={
        <div className="panel" style={{ color: "var(--muted)", textAlign: "center", padding: "36px" }}>
          Loading News &amp; Catalyst Intelligence Hub...
        </div>
      }
    >
      <NewsImpactClient />
    </Suspense>
  );
}
