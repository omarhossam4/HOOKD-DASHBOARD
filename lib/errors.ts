/** Bad input from the client (HTTP 400). */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

/** Something wrong with the Google Sheets setup, with a human fix hint. */
export class SheetsError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.name = "SheetsError";
    this.status = status;
  }
}

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}
