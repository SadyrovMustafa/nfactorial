import { ReplayImportClient } from "./ReplayImportClient";

export default async function ShortReplayPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ReplayImportClient id={id} />;
}
