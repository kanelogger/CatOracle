// Run from the project root. ego-browser evaluates stdin outside the checkout.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { LOTS, lotInscription } from "../src/lib/ritual/lots.ts";

const suite = process.argv[2];
if (!["game-tarot-ui", "verify-consult-ui", "verify-pavilion", "verify-pavilion-audio", "profile-pavilion", "check-pavilion-soak"].includes(suite))
  throw Error("Unknown ego-lite suite");
const settings = {
  artifacts: process.env.ARTIFACT_DIR ? resolve(process.env.ARTIFACT_DIR) : null,
  rounds: Number(process.env.SOAK_ROUNDS ?? 20),
  lots: LOTS.map(({ number, poem, reading }) => ({ poem, reading, inscription: lotInscription(number) })),
};
console.log("const settings = " + JSON.stringify(settings) + ";");
for (const file of ["ego-fixture", suite === "game-tarot-ui" ? "../tests/game-tarot-ui" : suite]) console.log(readFileSync(new URL(file + ".mjs", import.meta.url), "utf8"));
