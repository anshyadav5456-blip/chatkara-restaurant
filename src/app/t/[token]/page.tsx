import { DigitalMenuClient } from "@/components/customer/DigitalMenuClient";

export default async function TableQrMenuPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <DigitalMenuClient tableToken={token} />;
}
