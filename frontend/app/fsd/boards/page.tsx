import type { Metadata } from "next";
import { BoardsList } from "@/components/boards-list";

export const metadata: Metadata = { title: "Frontend SD boards" };

export default function Page() {
  return <BoardsList track="fsd" />;
}
