import { GoogleAuthService } from "~/lib/services/GoogleAuthService";
import { GoogleAuthServiceLive } from "~/lib/services/GoogleAuthService";
import { Effect } from "effect";
import { startChatLoop } from "~/tui/chat-loop";

const main = async () => {
  // Authenticate with Google before starting the TUI
  // This triggers browser OAuth flow on first run, or loads cached token
  await Effect.runPromise(
    GoogleAuthService.pipe(
      Effect.flatMap((svc) => svc.authenticate()),
      Effect.provide(GoogleAuthServiceLive),
    ),
  );

  await startChatLoop();
};

main().catch(console.error);
