import { createPilotRepository } from "../src/server/pilot/repository";

const repository = createPilotRepository();

try {
  process.stdout.write(
    `${JSON.stringify(
      {
        databasePath: repository.path,
        schemaVersion: repository.schemaVersion,
        pilotCodes: repository.listParticipants().length,
      },
      null,
      2,
    )}\n`,
  );
} finally {
  repository.close();
}
