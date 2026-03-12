import { createSdkMcpServer, query } from "@anthropic-ai/claude-agent-sdk";
import { Context, Effect, Layer } from "effect";
import { AgentError } from "~/lib/errors/agent";
import { SHEETS_SYSTEM_PROMPT } from "~/agent/system-prompt";
import { createTools } from "~/agent/tools";
import { GoogleSheetsService } from "./GoogleSheetsService";
import { GoogleAuthServiceLive } from "./GoogleAuthService";
import { GoogleSheetsServiceLive } from "./GoogleSheetsService";

export type AgentResult = {
  text: string;
  cost: number;
};

export class AgentService extends Context.Tag("AgentService")<
  AgentService,
  {
    readonly chat: (message: string, isFollowUp: boolean) => Effect.Effect<AgentResult, AgentError>;
  }
>() {}

export const AgentServiceLive = Layer.effect(
  AgentService,
  Effect.gen(function* () {
    // Build a self-contained layer for tools (orDie converts config/auth errors to defects)
    const sheetsLayer = GoogleSheetsServiceLive.pipe(
      Layer.provide(GoogleAuthServiceLive),
      Layer.orDie,
    );

    const mcpServer = createSdkMcpServer({
      name: "google-sheets",
      tools: createTools(sheetsLayer),
    });

    return {
      chat: (message: string, isFollowUp: boolean) =>
        Effect.tryPromise({
          try: async () => {
            // NOTE: process.env used intentionally — Agent SDK requires a plain env object.
            const cleanEnv = { ...process.env };
            delete (cleanEnv as Record<string, unknown>).CLAUDECODE;

            const conversation = query({
              prompt: message,
              options: {
                mcpServers: { "google-sheets": mcpServer },
                systemPrompt: SHEETS_SYSTEM_PROMPT,
                permissionMode: "bypassPermissions",
                allowDangerouslySkipPermissions: true,
                maxTurns: 15,
                model: "claude-sonnet-4-6",
                persistSession: true,
                tools: [],
                ...(isFollowUp ? { continue: true } : {}),
                env: cleanEnv,
              },
            });

            for await (const msg of conversation) {
              if (msg.type === "result" && msg.subtype === "success") {
                return { text: msg.result, cost: msg.total_cost_usd };
              }
            }
            throw new Error("Agent returned no result");
          },
          catch: (error) =>
            new AgentError({
              message: error instanceof Error ? error.message : String(error),
              cause: error,
            }),
        }),
    };
  }),
);
