/** The steps of building the room, in order, so a failure can say where it happened. */
export type BuildStage = 'renderer' | 'shell' | 'machines' | 'props' | 'crowd' | 'ceiling' | 'lights' | 'camera' | 'first-render';

/** A failure while building the room: the step it happened in and the original error. */
export class RoomBuildError extends Error {
  /** The step that failed. */
  readonly stage: BuildStage;
  /** The error that was thrown. */
  readonly original: unknown;

  /**
   * Wraps an error with the build step it came from.
   * @param stage - The step that failed.
   * @param original - The error that was thrown.
   */
  constructor(stage: BuildStage, original: unknown) {
    super(`${stage}: ${original instanceof Error ? original.message : String(original)}`);
    this.name = 'RoomBuildError';
    this.stage = stage;
    this.original = original;
  }
}
