import { Suspense } from "react";
import { ApiReferenceClient } from "../../components/ApiReferenceClient";

export default function ApiReferencePage() {
  return (
    <Suspense
      fallback={
        <div
          className="panel"
          style={{ color: "var(--muted)", textAlign: "center", padding: "36px" }}
        >
          Loading SolVision API &amp; MCP Reference...
        </div>
      }
    >
      <ApiReferenceClient />
    </Suspense>
  );
}
