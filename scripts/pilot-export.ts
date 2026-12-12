import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createReadOnlyPilotRepository } from "../src/server/pilot/repository";

function argument(name: string): string | undefined {
  const position = process.argv.indexOf(name);
  return position >= 0 ? process.argv[position + 1] : undefined;
}

const format = argument("--format") ?? "json";
if (format !== "json" && format !== "csv") {
  process.stderr.write("--format debe ser json o csv.\n");
  process.exit(1);
}

const outputArgument = argument("--output");
const repository = createReadOnlyPilotRepository();

try {
  const contents =
    format === "csv" ? repository.exportPilotCsv() : repository.exportPilotJson();

  if (outputArgument) {
    const outputPath = resolve(process.cwd(), outputArgument);
    const outputDirectory = dirname(outputPath);
    mkdirSync(outputDirectory, { recursive: true, mode: 0o700 });
    writeFileSync(outputPath, contents, { encoding: "utf8", mode: 0o600 });
    chmodSync(outputPath, 0o600);
    process.stdout.write(`${outputPath}\n`);
  } else {
    process.stdout.write(contents.endsWith("\n") ? contents : `${contents}\n`);
  }
} finally {
  repository.close();
}
