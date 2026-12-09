import { Suspense } from "react";
import { ProductsClient } from "../../components/ProductsClient";

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="panel" style={{ minHeight: "520px" }} />}>
      <ProductsClient />
    </Suspense>
  );
}
