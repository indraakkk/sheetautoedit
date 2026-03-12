import { Layer } from "effect";
import { GoogleAuthServiceLive } from "~/lib/services/GoogleAuthService";
import { GoogleSheetsServiceLive } from "~/lib/services/GoogleSheetsService";
import { AgentServiceLive } from "~/lib/services/AgentService";

// GoogleAuthServiceLive is Layer.succeed (no deps, no config at build time).
// GoogleSheetsServiceLive depends on GoogleAuthService.
// AgentServiceLive is self-contained (builds its own internal tools layer).
export const AppLive = Layer.mergeAll(AgentServiceLive, GoogleSheetsServiceLive).pipe(
  Layer.provide(GoogleAuthServiceLive),
);
