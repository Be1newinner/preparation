/** The seam for the LLM: prompt in, text out. */
export interface TextModel {
  complete(prompt: string): Promise<string>;
}
