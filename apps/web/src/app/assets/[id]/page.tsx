import { AssetDeepDiveClient } from "../../../components/AssetDeepDiveClient";

export default async function AssetDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ mode?: string }>;
}) {
  const { id } = await params;
  const { mode } = await searchParams;
  return <AssetDeepDiveClient assetId={id} mode={mode} />;
}
