import { describe, expect, it } from "vitest";
import { cloneInitialPatients, filterAndSortPatients, getRiskLevel } from "@/lib/clinical";

describe("clinical roster rules", () => {
  it("uses NEWS2 7 as the high-risk threshold and 5 as the watch-list threshold", () => {
    expect(getRiskLevel(7)).toBe("high");
    expect(getRiskLevel(6)).toBe("watch");
    expect(getRiskLevel(5)).toBe("watch");
    expect(getRiskLevel(4)).toBe("low");
    expect(getRiskLevel(0)).toBe("stable");
  });

  it("shows only high-risk patients in descending acuity order", () => {
    const result = filterAndSortPatients(cloneInitialPatients(), "CRITICAL");
    expect(result.map((patient) => patient.current_snapshot.news2.total)).toEqual([11, 9, 7]);
  });

  it("keeps unreliable telemetry separate from the acuity filter", () => {
    const result = filterAndSortPatients(cloneInitialPatients(), "UNRELIABLE");
    expect(result).toHaveLength(1);
    expect(result[0]?.name).toBe("David Kim");
    expect(result[0]?.current_snapshot.vitals.heart_rate).toBeNull();
  });

  it("finds patients by bed without changing their risk ranking", () => {
    const result = filterAndSortPatients(cloneInitialPatients(), "ALL", "03");
    expect(result.map((patient) => patient.id)).toEqual(["MRN-84021"]);
  });
});
