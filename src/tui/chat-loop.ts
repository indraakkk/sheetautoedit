import * as readline from "node:readline";
import { Effect } from "effect";
import { AgentService } from "~/lib/services/AgentService";
import { AppLive } from "~/lib/layers/AppLive";
import { banner, assistantMessage, errorMessage, helpMessage, infoMessage } from "./display";

// Debounce delay (ms) — pasted lines arrive within ~1-5ms of each other,
// so 100ms is enough to batch a full paste while feeling instant for typing.
const PASTE_DEBOUNCE_MS = 100;

export const startChatLoop = async () => {
  banner();

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    prompt: "sheets> ",
  });

  let turnCount = 0;
  let busy = false;

  // Buffer for multi-line paste detection
  let lineBuffer: string[] = [];
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;

  const handleInput = async (input: string) => {
    const trimmed = input.trim();

    if (!trimmed) {
      rl.prompt();
      return;
    }

    if (trimmed === "/quit" || trimmed === "/exit") {
      infoMessage("Goodbye!");
      rl.close();
      process.exit(0);
    }

    if (trimmed === "/help") {
      helpMessage();
      rl.prompt();
      return;
    }

    const isFollowUp = turnCount > 0;
    turnCount++;
    busy = true;

    try {
      infoMessage("Thinking...");

      const result = await Effect.runPromise(
        AgentService.pipe(
          Effect.flatMap((svc) => svc.chat(trimmed, isFollowUp)),
          Effect.provide(AppLive),
        ),
      );

      assistantMessage(result.text, result.cost);
    } catch (err) {
      errorMessage(err instanceof Error ? err.message : String(err));
    }

    busy = false;
    rl.prompt();
  };

  rl.on("line", (line) => {
    if (busy) return;

    lineBuffer.push(line);

    // Reset debounce timer — wait for more lines (paste) or flush (typed Enter)
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const fullInput = lineBuffer.join("\n");
      lineBuffer = [];
      debounceTimer = null;
      handleInput(fullInput);
    }, PASTE_DEBOUNCE_MS);
  });

  rl.prompt();

  await new Promise<void>((resolve) => {
    rl.on("close", resolve);
  });
};
