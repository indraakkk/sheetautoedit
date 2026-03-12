import pc from "picocolors";

export const banner = () => {
  console.log(pc.bold(pc.green("\n  sheetautoedit")));
  console.log(pc.dim("  Edit Google Sheets with natural language\n"));
  console.log(pc.dim("  Commands: /help, /quit\n"));
};

export const assistantMessage = (text: string, cost: number) => {
  console.log(`\n${pc.bold(pc.blue("assistant"))}${pc.dim(` ($${cost.toFixed(4)})`)}`);
  console.log(text);
  console.log();
};

export const errorMessage = (text: string) => {
  console.log(`\n${pc.bold(pc.red("error"))} ${text}\n`);
};

export const infoMessage = (text: string) => {
  console.log(`${pc.dim(text)}`);
};

export const helpMessage = () => {
  console.log(`
${pc.bold("Commands:")}
  ${pc.green("/help")}    Show this help message
  ${pc.green("/quit")}    Exit the application
`);
};
