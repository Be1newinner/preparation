import { prisma } from "@server/lib/db";
import { AppError } from "@server/middlewares/errorHandler";
import type { Prisma } from "@server/generated/prisma/client";

export type Track = "hld" | "fsd";
export type Mode = "free" | "copy" | "recall";

export interface BoardInput {
  title: string;
  track?: Track;
  mode?: Mode;
  sourceKey?: string | null;
  reference?: string | null;
  scene?: unknown;
}

/** The list leaves out the scene: it can be megabytes. */
const listFields = {
  id: true,
  title: true,
  track: true,
  mode: true,
  sourceKey: true,
  reference: true,
  createdAt: true,
  updatedAt: true,
} as const;

const emptyScene = { elements: [], appState: {}, files: {} };

export async function list(filter: { track?: Track; sourceKey?: string }) {
  return prisma.board.findMany({
    where: { track: filter.track, sourceKey: filter.sourceKey },
    select: listFields,
    orderBy: { updatedAt: "desc" },
  });
}

export async function get(id: string) {
  const row = await prisma.board.findUnique({ where: { id } });
  if (!row) throw new AppError("Board not found", 404);
  return row;
}

export async function create(input: BoardInput) {
  return prisma.board.create({
    data: {
      title: input.title,
      track: input.track ?? "hld",
      mode: input.mode ?? "free",
      sourceKey: input.sourceKey ?? null,
      reference: input.reference ?? null,
      scene: (input.scene ?? emptyScene) as Prisma.InputJsonValue,
    },
  });
}

export async function update(id: string, input: Partial<BoardInput>) {
  await get(id);
  return prisma.board.update({
    where: { id },
    data: {
      title: input.title,
      track: input.track,
      mode: input.mode,
      scene: input.scene === undefined ? undefined : (input.scene as Prisma.InputJsonValue),
    },
    select: listFields,
  });
}

export async function remove(id: string) {
  await get(id);
  await prisma.board.delete({ where: { id } });
  return { deleted: id };
}
