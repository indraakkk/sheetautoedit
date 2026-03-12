import { Context, Effect, Layer } from "effect";
import { google } from "googleapis";
import type { OAuth2Client } from "google-auth-library";
import { GoogleAuthError } from "~/lib/errors/auth";

const TOKEN_DIR = `${process.env.HOME}/.sheetautoedit`;
const TOKEN_PATH = `${TOKEN_DIR}/token.json`;

const SCOPES = [
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/drive.readonly",
];

export class GoogleAuthService extends Context.Tag("GoogleAuthService")<
  GoogleAuthService,
  {
    readonly getClient: () => Effect.Effect<OAuth2Client, GoogleAuthError>;
    readonly authenticate: () => Effect.Effect<OAuth2Client, GoogleAuthError>;
  }
>() {}

// Lazy singleton — created on first getClient()/authenticate() call
let _oauth2Client: OAuth2Client | null = null;

const getOrCreateClient = (): OAuth2Client => {
  if (_oauth2Client) return _oauth2Client;

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      "Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET in environment.\n" +
        "Copy .env.example to .env and fill in your Google OAuth credentials.",
    );
  }

  _oauth2Client = new google.auth.OAuth2(clientId, clientSecret, "http://localhost:3847/callback");

  // Auto-save refreshed tokens
  _oauth2Client.on("tokens", (tokens) => {
    const merged = { ..._oauth2Client!.credentials, ...tokens };
    _oauth2Client!.setCredentials(merged);
    Bun.write(TOKEN_PATH, JSON.stringify(merged, null, 2)).catch(() => {});
  });

  return _oauth2Client;
};

const loadCachedToken = async (client: OAuth2Client): Promise<boolean> => {
  try {
    const file = Bun.file(TOKEN_PATH);
    if (await file.exists()) {
      const tokens = await file.json();
      client.setCredentials(tokens);
      return true;
    }
  } catch {
    // No cached token
  }
  return false;
};

const saveToken = async (tokens: object) => {
  const fs = await import("node:fs");
  if (!fs.existsSync(TOKEN_DIR)) {
    fs.mkdirSync(TOKEN_DIR, { recursive: true });
  }
  await Bun.write(TOKEN_PATH, JSON.stringify(tokens, null, 2));
};

// Track if we've already authenticated this session
let _authenticated = false;

export const GoogleAuthServiceLive = Layer.succeed(GoogleAuthService, {
  // getClient auto-authenticates on first call
  getClient: () =>
    Effect.tryPromise({
      try: async () => {
        const client = getOrCreateClient();

        if (_authenticated && client.credentials.access_token) {
          return client;
        }

        // Try cached token
        await loadCachedToken(client);

        if (client.credentials.access_token) {
          try {
            await client.getAccessToken();
            _authenticated = true;
            return client;
          } catch {
            // Token expired, will need browser flow
          }
        }

        // No valid token — need interactive auth
        throw new Error(
          "Not authenticated. Run the app and it will open a browser for Google login.",
        );
      },
      catch: (error) =>
        new GoogleAuthError({
          message: error instanceof Error ? error.message : String(error),
          cause: error,
        }),
    }),

  authenticate: () =>
    Effect.tryPromise({
      try: async () => {
        const client = getOrCreateClient();

        // Try cached token first
        await loadCachedToken(client);

        // Check if we already have valid credentials
        if (client.credentials.access_token) {
          try {
            await client.getAccessToken();
            _authenticated = true;
            return client;
          } catch {
            // Token expired and refresh failed, re-auth
          }
        }

        // Generate auth URL and open browser
        const authUrl = client.generateAuthUrl({
          access_type: "offline",
          scope: SCOPES,
          prompt: "consent",
        });

        console.log("\nOpening browser for Google authentication...");
        console.log(`If the browser doesn't open, visit:\n${authUrl}\n`);

        const proc = Bun.spawn(["open", authUrl], { stdio: ["ignore", "ignore", "ignore"] });
        await proc.exited;

        // Start local server to receive the OAuth callback
        const code = await new Promise<string>((resolve, reject) => {
          const timeout = setTimeout(() => {
            server.stop();
            reject(new Error("OAuth callback timed out after 120 seconds"));
          }, 120_000);

          const server = Bun.serve({
            port: 3847,
            fetch(req) {
              const url = new URL(req.url);
              if (url.pathname === "/callback") {
                const authCode = url.searchParams.get("code");
                const error = url.searchParams.get("error");

                clearTimeout(timeout);
                server.stop();

                if (error) {
                  reject(new Error(`OAuth error: ${error}`));
                  return new Response(
                    "<html><body><h1>Authentication failed</h1><p>You can close this tab.</p></body></html>",
                    { headers: { "Content-Type": "text/html" } },
                  );
                }

                if (authCode) {
                  resolve(authCode);
                  return new Response(
                    "<html><body><h1>Authentication successful!</h1><p>You can close this tab and return to the terminal.</p></body></html>",
                    { headers: { "Content-Type": "text/html" } },
                  );
                }

                reject(new Error("No auth code received"));
                return new Response("Missing code", { status: 400 });
              }
              return new Response("Not found", { status: 404 });
            },
          });
        });

        // Exchange code for tokens
        const { tokens } = await client.getToken(code);
        client.setCredentials(tokens);
        await saveToken(tokens);

        _authenticated = true;
        console.log("Authentication successful!\n");
        return client;
      },
      catch: (error) =>
        new GoogleAuthError({
          message: error instanceof Error ? error.message : String(error),
          cause: error,
        }),
    }),
});
