import { tool } from "@anthropic-ai/claude-agent-sdk";
import { Effect, type Layer } from "effect";
import { z } from "zod/v4";
import { GoogleSheetsService } from "~/lib/services/GoogleSheetsService";

type AppLayer = Layer.Layer<GoogleSheetsService>;

const run = <A>(appLayer: AppLayer, effect: Effect.Effect<A, unknown, GoogleSheetsService>) =>
  Effect.runPromise(Effect.provide(effect, appLayer));

export const createTools = (appLayer: AppLayer) => [
  tool(
    "sheets_get_info",
    "Get spreadsheet metadata including title, sheet names/tabs, and properties.",
    {
      spreadsheetId: z.string().describe("The spreadsheet ID from the Google Sheets URL"),
    },
    async (args) => {
      const info = await run(
        appLayer,
        Effect.flatMap(GoogleSheetsService, (svc) => svc.getSpreadsheetInfo(args.spreadsheetId)),
      );
      const summary = {
        title: info.properties?.title,
        sheets: info.sheets?.map((s) => ({
          title: s.properties?.title,
          sheetId: s.properties?.sheetId,
          rowCount: s.properties?.gridProperties?.rowCount,
          columnCount: s.properties?.gridProperties?.columnCount,
        })),
      };
      return { content: [{ type: "text" as const, text: JSON.stringify(summary, null, 2) }] };
    },
  ),

  tool(
    "sheets_read_range",
    "Read cell values from a Google Sheets range. Returns a 2D array of values.",
    {
      spreadsheetId: z.string().describe("The spreadsheet ID"),
      range: z.string().describe("A1 notation range, e.g. 'Sheet1!A1:D10'"),
    },
    async (args) => {
      const data = await run(
        appLayer,
        Effect.flatMap(GoogleSheetsService, (svc) =>
          svc.readRange(args.spreadsheetId, args.range),
        ),
      );
      return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
    },
  ),

  tool(
    "sheets_write_range",
    "Write values to a Google Sheets range. Uses USER_ENTERED so formulas are parsed.",
    {
      spreadsheetId: z.string().describe("The spreadsheet ID"),
      range: z.string().describe("A1 notation range, e.g. 'Sheet1!A1:C3'"),
      values: z
        .array(z.array(z.string()))
        .describe("2D array of values to write, e.g. [['a','b'],['c','d']]"),
    },
    async (args) => {
      await run(
        appLayer,
        Effect.flatMap(GoogleSheetsService, (svc) =>
          svc.writeRange(args.spreadsheetId, args.range, args.values),
        ),
      );
      return { content: [{ type: "text" as const, text: `Wrote to ${args.range}` }] };
    },
  ),

  tool(
    "sheets_append_rows",
    "Append rows after existing data in a sheet. Values are added below the last row with data.",
    {
      spreadsheetId: z.string().describe("The spreadsheet ID"),
      range: z.string().describe("A1 notation for the target sheet, e.g. 'Sheet1!A:D'"),
      values: z.array(z.array(z.string())).describe("2D array of rows to append"),
    },
    async (args) => {
      await run(
        appLayer,
        Effect.flatMap(GoogleSheetsService, (svc) =>
          svc.appendRows(args.spreadsheetId, args.range, args.values),
        ),
      );
      return {
        content: [
          {
            type: "text" as const,
            text: `Appended ${args.values.length} row(s) to ${args.range}`,
          },
        ],
      };
    },
  ),

  tool(
    "sheets_clear_range",
    "Clear all values in a range (keeps formatting). Use with caution.",
    {
      spreadsheetId: z.string().describe("The spreadsheet ID"),
      range: z.string().describe("A1 notation range to clear, e.g. 'Sheet1!A1:D10'"),
    },
    async (args) => {
      await run(
        appLayer,
        Effect.flatMap(GoogleSheetsService, (svc) =>
          svc.clearRange(args.spreadsheetId, args.range),
        ),
      );
      return { content: [{ type: "text" as const, text: `Cleared ${args.range}` }] };
    },
  ),

  tool(
    "sheets_create_tab",
    "Create a new tab/sheet in the spreadsheet.",
    {
      spreadsheetId: z.string().describe("The spreadsheet ID"),
      title: z.string().describe("Name for the new tab"),
    },
    async (args) => {
      await run(
        appLayer,
        Effect.flatMap(GoogleSheetsService, (svc) =>
          svc.createTab(args.spreadsheetId, args.title),
        ),
      );
      return { content: [{ type: "text" as const, text: `Created tab "${args.title}"` }] };
    },
  ),

  tool(
    "sheets_list_spreadsheets",
    "List the user's recent Google Spreadsheets (up to 50, sorted by last modified).",
    {},
    async () => {
      const list = await run(
        appLayer,
        Effect.flatMap(GoogleSheetsService, (svc) => svc.listSpreadsheets()),
      );
      return { content: [{ type: "text" as const, text: JSON.stringify(list, null, 2) }] };
    },
  ),

  tool(
    "sheets_format_cells",
    "Apply formatting to cells via batchUpdate requests (bold, colors, borders, number formats, etc.).",
    {
      spreadsheetId: z.string().describe("The spreadsheet ID"),
      requests: z
        .array(z.record(z.string(), z.unknown()))
        .describe(
          "Array of Sheets API batchUpdate request objects. See Google Sheets API docs for request format.",
        ),
    },
    async (args) => {
      await run(
        appLayer,
        Effect.flatMap(GoogleSheetsService, (svc) =>
          svc.formatCells(args.spreadsheetId, args.requests),
        ),
      );
      return {
        content: [
          {
            type: "text" as const,
            text: `Applied ${args.requests.length} formatting request(s)`,
          },
        ],
      };
    },
  ),
];
