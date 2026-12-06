import { StoryCardClient } from "../../../components/StoryCardClient";

export default async function EmbedCardPage({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  return <StoryCardClient eventId={decodeURIComponent(eventId)} />;
}
