export class InputError extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = 'InputError';
  }
}
