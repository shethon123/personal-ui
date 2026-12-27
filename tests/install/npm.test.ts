import { describe } from "vitest"

import { installTests } from "./suite.ts"

describe("an app made with npm", () => installTests("npm"))
