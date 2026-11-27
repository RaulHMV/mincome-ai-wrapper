/** The tool input is valid JSON but makes no sense for the domain (e.g. a past target date). */
export class ToolInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ToolInputError';
  }
}
