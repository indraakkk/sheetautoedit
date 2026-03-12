import { Schema } from "effect";

export class GoogleAuthError extends Schema.TaggedError<GoogleAuthError>()("GoogleAuthError", {
  message: Schema.String,
  cause: Schema.optional(Schema.Unknown),
}) {}
