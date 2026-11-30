import type { PageAnnotation } from "@/lib/api";
import type { TextAnchor } from "@/lib/text-anchor";

export const ASK_SELECTION_EVENT = "prep:ask-selection";
export const OPEN_ANNOTATION_CHAT_EVENT = "prep:open-annotation-chat";
export const ANNOTATIONS_CHANGED_EVENT = "prep:annotations-changed";

export interface AskSelectionDetail {
  anchor: TextAnchor & { scopeKey: string };
}

export interface OpenAnnotationChatDetail {
  annotationId: string;
  sessionId: string;
  scopeKey: string;
  quote: string;
}

export interface AnnotationsChangedDetail {
  annotation?: PageAnnotation;
  deletedId?: string;
}

export function dispatchAskSelection(detail: AskSelectionDetail) {
  window.dispatchEvent(new CustomEvent<AskSelectionDetail>(ASK_SELECTION_EVENT, { detail }));
}

export function dispatchOpenAnnotationChat(detail: OpenAnnotationChatDetail) {
  window.dispatchEvent(new CustomEvent<OpenAnnotationChatDetail>(OPEN_ANNOTATION_CHAT_EVENT, { detail }));
}

export function dispatchAnnotationsChanged(detail: AnnotationsChangedDetail) {
  window.dispatchEvent(new CustomEvent<AnnotationsChangedDetail>(ANNOTATIONS_CHANGED_EVENT, { detail }));
}
