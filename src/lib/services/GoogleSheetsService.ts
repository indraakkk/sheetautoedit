import { Context, Effect, Layer } from "effect";
import { google, type sheets_v4 } from "googleapis";
import { SheetsApiError } from "~/lib/errors/sheets";
import { GoogleAuthService } from "./GoogleAuthService";

export class GoogleSheetsService extends Context.Tag("GoogleSheetsService")<
  GoogleSheetsService,
  {
    readonly getSpreadsheetInfo: (
      id: string,
    ) => Effect.Effect<sheets_v4.Schema$Spreadsheet, SheetsApiError>;
    readonly readRange: (id: string, range: string) => Effect.Effect<string[][], SheetsApiError>;
    readonly writeRange: (
      id: string,
      range: string,
      values: string[][],
      inputOption?: string,
    ) => Effect.Effect<void, SheetsApiError>;
    readonly appendRows: (
      id: string,
      range: string,
      values: string[][],
    ) => Effect.Effect<void, SheetsApiError>;
    readonly clearRange: (id: string, range: string) => Effect.Effect<void, SheetsApiError>;
    readonly createTab: (id: string, title: string) => Effect.Effect<void, SheetsApiError>;
    readonly listSpreadsheets: () => Effect.Effect<
      Array<{ id: string; name: string }>,
      SheetsApiError
    >;
    readonly formatCells: (
      id: string,
      requests: object[],
    ) => Effect.Effect<void, SheetsApiError>;
  }
>() {}

export const GoogleSheetsServiceLive = Layer.effect(
  GoogleSheetsService,
  Effect.gen(function* () {
    const authService = yield* GoogleAuthService;
    const client = yield* authService.getClient();
    const sheets = google.sheets({ version: "v4", auth: client });
    const drive = google.drive({ version: "v3", auth: client });

    return {
      getSpreadsheetInfo: (spreadsheetId: string) =>
        Effect.tryPromise({
          try: async () => {
            const res = await sheets.spreadsheets.get({ spreadsheetId });
            return res.data;
          },
          catch: (error: unknown) =>
            new SheetsApiError({ message: `Get spreadsheet info failed: ${error}`, cause: error }),
        }),

      readRange: (spreadsheetId: string, range: string) =>
        Effect.tryPromise({
          try: async () => {
            const res = await sheets.spreadsheets.values.get({ spreadsheetId, range });
            return (res.data.values ?? []) as string[][];
          },
          catch: (error: unknown) =>
            new SheetsApiError({ message: `Read failed: ${error}`, cause: error }),
        }),

      writeRange: (
        spreadsheetId: string,
        range: string,
        values: string[][],
        inputOption = "USER_ENTERED",
      ) =>
        Effect.tryPromise({
          try: async () => {
            await sheets.spreadsheets.values.update({
              spreadsheetId,
              range,
              valueInputOption: inputOption,
              requestBody: { values },
            });
          },
          catch: (error: unknown) =>
            new SheetsApiError({ message: `Write failed: ${error}`, cause: error }),
        }),

      appendRows: (spreadsheetId: string, range: string, values: string[][]) =>
        Effect.tryPromise({
          try: async () => {
            await sheets.spreadsheets.values.append({
              spreadsheetId,
              range,
              valueInputOption: "USER_ENTERED",
              requestBody: { values },
            });
          },
          catch: (error: unknown) =>
            new SheetsApiError({ message: `Append failed: ${error}`, cause: error }),
        }),

      clearRange: (spreadsheetId: string, range: string) =>
        Effect.tryPromise({
          try: async () => {
            await sheets.spreadsheets.values.clear({
              spreadsheetId,
              range,
              requestBody: {},
            });
          },
          catch: (error: unknown) =>
            new SheetsApiError({ message: `Clear failed: ${error}`, cause: error }),
        }),

      createTab: (spreadsheetId: string, title: string) =>
        Effect.tryPromise({
          try: async () => {
            await sheets.spreadsheets.batchUpdate({
              spreadsheetId,
              requestBody: {
                requests: [{ addSheet: { properties: { title } } }],
              },
            });
          },
          catch: (error: unknown) =>
            new SheetsApiError({ message: `Create tab failed: ${error}`, cause: error }),
        }),

      listSpreadsheets: () =>
        Effect.tryPromise({
          try: async () => {
            const res = await drive.files.list({
              q: "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false",
              fields: "files(id, name)",
              orderBy: "modifiedTime desc",
              pageSize: 50,
            });
            return (res.data.files ?? []).map((f) => ({
              id: f.id ?? "",
              name: f.name ?? "Untitled",
            }));
          },
          catch: (error: unknown) =>
            new SheetsApiError({ message: `List spreadsheets failed: ${error}`, cause: error }),
        }),

      formatCells: (spreadsheetId: string, requests: object[]) =>
        Effect.tryPromise({
          try: async () => {
            await sheets.spreadsheets.batchUpdate({
              spreadsheetId,
              requestBody: { requests: requests as sheets_v4.Schema$Request[] },
            });
          },
          catch: (error: unknown) =>
            new SheetsApiError({ message: `Format failed: ${error}`, cause: error }),
        }),
    };
  }),
);
