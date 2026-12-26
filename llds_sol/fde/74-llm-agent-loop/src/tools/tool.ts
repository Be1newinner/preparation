export interface Tool<Input = unknown> {
  name: string;
  description: string;
  inputSchema: object;
  /** Returns typed input, or throws with a message the model can use to correct itself. */
  parseInput(raw: unknown): Input;
  run(input: Input): Promise<unknown>;
}
