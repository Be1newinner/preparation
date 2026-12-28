import { prisma } from "@server/lib/db";
import { AppError } from "@server/middlewares/errorHandler";
import type { SaveConceptDto, Track } from "./concepts.schema";

const inReadingOrder = [{ position: "asc" }, { id: "asc" }] as const;

/** The track's chapters in reading order, without their bodies. */
export async function list(track: Track) {
  return prisma.concept.findMany({
    where: { track },
    orderBy: [...inReadingOrder],
    select: {
      slug: true,
      position: true,
      group: true,
      title: true,
      summary: true,
      _count: { select: { questions: true } },
    },
  });
}

/** One chapter with its questions, and the chapters before and after it. */
export async function get(track: Track, slug: string) {
  const [concept, chapters] = await Promise.all([
    prisma.concept.findUnique({
      where: { track_slug: { track, slug } },
      include: { questions: { orderBy: { position: "asc" } } },
    }),
    prisma.concept.findMany({
      where: { track },
      orderBy: [...inReadingOrder],
      select: { slug: true, title: true },
    }),
  ]);
  if (!concept) throw new AppError(`No ${track} concept "${slug}"`, 404);
  const index = chapters.findIndex((c) => c.slug === slug);
  return { ...concept, prev: chapters[index - 1] ?? null, next: chapters[index + 1] ?? null };
}

/** Adds a chapter, or replaces it together with all its questions. */
export async function save(track: Track, slug: string, { questions, ...chapter }: SaveConceptDto) {
  const rows = questions.map((q, i) => ({ ...q, position: i + 1 }));
  return prisma.concept.upsert({
    where: { track_slug: { track, slug } },
    create: { track, slug, ...chapter, questions: { create: rows } },
    update: { ...chapter, questions: { deleteMany: {}, create: rows } },
    select: { track: true, slug: true, title: true, _count: { select: { questions: true } } },
  });
}
