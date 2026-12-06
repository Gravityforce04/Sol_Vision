import { AssetDeepDiveClient } from "../../../components/AssetDeepDiveClient";

export default async function AssetDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AssetDeepDiveClient assetId={id} />;
}
