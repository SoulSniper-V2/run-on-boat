import type { Metadata } from "next";
import LaunchView from "./LaunchView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Launching", robots: { index: false } };

export default async function LaunchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <LaunchView id={id} />;
}
