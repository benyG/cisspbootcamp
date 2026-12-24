import type { ReactNode } from "react";

import { ROOMS as actifsA } from "./actifs-a";
import { ROOMS as actifsB } from "./actifs-b";
import { ROOMS as architectureA } from "./architecture-a";
import { ROOMS as architectureB } from "./architecture-b";
import { ROOMS as architectureC } from "./architecture-c";
import { ROOMS as evaluationA } from "./evaluation-a";
import { ROOMS as evaluationB } from "./evaluation-b";
import { ROOMS as gouvernanceA } from "./gouvernance-a";
import { ROOMS as gouvernanceB } from "./gouvernance-b";
import { ROOMS as logicielA } from "./logiciel-a";
import { ROOMS as logicielB } from "./logiciel-b";
import { ROOMS as operationsA } from "./operations-a";
import { ROOMS as operationsB } from "./operations-b";
import { ROOMS as operationsC } from "./operations-c";
import { ROOMS as reseauA } from "./reseau-a";
import { ROOMS as reseauB } from "./reseau-b";
import { ROOMS as reseauC } from "./reseau-c";

/** The still picture of each room, by room id. */
export const FLOOR_ROOMS: Record<string, () => ReactNode> = { ...gouvernanceA, ...gouvernanceB, ...actifsA, ...actifsB, ...architectureA, ...architectureB, ...architectureC, ...reseauA, ...reseauB, ...reseauC, ...evaluationA, ...evaluationB, ...operationsA, ...operationsB, ...operationsC, ...logicielA, ...logicielB };
