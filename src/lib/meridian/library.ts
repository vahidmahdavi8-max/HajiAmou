/**
 * Starter library. Ids are stable so favorites survive updates.
 * A line is not repeated for 14 days unless the eligible pool is empty.
 */

import { parseRows, type LibMessage } from "./catalog-types";
import { EXAMS } from "./rows-exams";
import { EVIDENCE } from "./rows-evidence";
import { HUMOR } from "./rows-humor";
import { PERSPECTIVE } from "./rows-perspective";
import { RECOVERY } from "./rows-recovery";
import { TACTICAL } from "./rows-tactical";

export type { LibMessage };

export const LIBRARY: LibMessage[] = [
  ...parseRows("tactical", TACTICAL),
  ...parseRows("evidence", EVIDENCE),
  ...parseRows("perspective", PERSPECTIVE),
  ...parseRows("recovery", RECOVERY),
  ...parseRows("humor", HUMOR),
  ...parseRows("tactical", EXAMS),
];

const ids = new Set<string>();
for (const message of LIBRARY) {
  if (ids.has(message.id)) {
    throw new Error(`Duplicate message id ${message.id}`);
  }
  ids.add(message.id);
}

if (LIBRARY.length < 300) {
  throw new Error(`Message library has ${LIBRARY.length}, need at least 300`);
}
