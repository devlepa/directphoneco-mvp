import { createReadOnlyPilotRepository } from "../src/server/pilot/repository";

const repository = createReadOnlyPilotRepository();

try {
  const report = repository.getPilotReport();
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  if (report.verificationStatus === "integrity_errors") process.exitCode = 1;
} finally {
  repository.close();
}
