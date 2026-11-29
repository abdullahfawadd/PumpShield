import { notFound } from "next/navigation";
import { DriverGate } from "@/components/tracking";

export const metadata = {
  title: "Driver trip · PumpShield",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

export default async function TrackPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (
    !/^(?:[a-f0-9]{64}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/.test(
      token,
    )
  )
    notFound();
  return <DriverGate token={token} />;
}
