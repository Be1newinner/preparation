import { prisma } from "@server/lib/db";
import { AppError } from "@server/middlewares/errorHandler";

export interface AnchorInput {
  scopeKey: string;
  quote: string;
  prefix: string;
  suffix: string;
}

const includeEntries = {
  entries: { orderBy: { id: "asc" as const } },
};

export async function listByScope(scopeKey: string) {
  return prisma.pageAnnotation.findMany({
    where: { scopeKey },
    include: includeEntries,
    orderBy: { createdAt: "asc" },
  });
}

export async function getAnnotation(id: string) {
  const row = await prisma.pageAnnotation.findUnique({
    where: { id },
    include: includeEntries,
  });
  if (!row) throw new AppError("Annotation not found", 404);
  return row;
}

export async function deleteAnnotation(id: string) {
  const existing = await prisma.pageAnnotation.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw new AppError("Annotation not found", 404);
  await prisma.pageAnnotation.delete({ where: { id } });
  return { deleted: id };
}

/**
 * Persists a completed Q&A turn onto a PageAnnotation once Claude finishes answering.
 * Creates the annotation on the first answered question for an `anchor`, or appends a new
 * entry when continuing an existing annotation thread.
 */
export async function recordAnnotationTurn(opts: {
  sessionId: string;
  question: string;
  answer: string;
  anchor?: AnchorInput;
  annotationId?: string;
}) {
  const existing = opts.annotationId
    ? await prisma.pageAnnotation.findUnique({ where: { id: opts.annotationId }, select: { id: true } })
    : await prisma.pageAnnotation.findUnique({ where: { sessionId: opts.sessionId }, select: { id: true } });

  if (existing) {
    await prisma.annotationEntry.create({
      data: { annotationId: existing.id, question: opts.question, answer: opts.answer },
    });
    return prisma.pageAnnotation.update({
      where: { id: existing.id },
      data: { updatedAt: new Date() },
      include: includeEntries,
    });
  }

  if (!opts.anchor) return null;

  return prisma.pageAnnotation.create({
    data: {
      scopeKey: opts.anchor.scopeKey,
      quote: opts.anchor.quote,
      prefix: opts.anchor.prefix,
      suffix: opts.anchor.suffix,
      sessionId: opts.sessionId,
      entries: {
        create: { question: opts.question, answer: opts.answer },
      },
    },
    include: includeEntries,
  });
}
