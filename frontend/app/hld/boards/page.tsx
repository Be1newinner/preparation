import type { Metadata } from "next";
import { BoardsList } from "@/components/boards-list";

export const metadata: Metadata = { title: "HLD boards" };

export default function Page() {
  return <BoardsList track="hld" />;
}
