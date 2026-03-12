import { Schema } from "effect";

export class SheetsApiError extends Schema.TaggedError<SheetsApiError>()("SheetsApiError", {
  message: Schema.String,
  cause: Schema.optional(Schema.Unknown),
}) {}

export class SheetsNotFoundError extends Schema.TaggedError<SheetsNotFoundError>()(
  "SheetsNotFoundError",
  { spreadsheetId: Schema.String },
) {}
