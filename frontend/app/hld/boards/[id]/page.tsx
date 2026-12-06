import type { Metadata } from "next";
import { BoardEditor } from "@/components/board-editor";

export const metadata: Metadata = { title: "HLD board" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BoardEditor id={id} track="hld" />;
}
