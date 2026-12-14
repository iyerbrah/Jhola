import { describe, expect, it } from "vitest";
import { reasonPhrase } from "@/components/format";
import { REPLAY_RUN } from "@/components/proof/replayRun";

describe("reasonPhrase", () => {
  it("adds 'for' only to bare nouns", () => {
    expect(reasonPhrase("drinks")).toBe("for drinks");
    expect(reasonPhrase("for the chips")).toBe("for the chips");
    expect(reasonPhrase("keeps it cold")).toBe("keeps it cold");
    expect(reasonPhrase("to chill drinks")).toBe("to chill drinks");
  });
  it("no replay line note says 'for for' or 'for keeps'", () => {
    for (const l of REPLAY_RUN.lines) expect(reasonPhrase(l.why)).not.toMatch(/\bfor (for|keeps|to)\b/i);
  });
});
