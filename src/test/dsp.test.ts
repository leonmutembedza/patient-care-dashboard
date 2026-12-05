import { describe, expect, it } from "vitest";
import { BiquadFilter, detectPpgPeaks, detectRPeaks } from "@/dsp/peakDetectors";
import { evaluateEcgQuality } from "@/dsp/signalQuality";
import { generateSyntheticPhysiology } from "@/dsp/syntheticGenerator";

describe("signal processing regression", () => {
  it("keeps array filtering equivalent to sequential sample processing", () => {
    const samples = [0, 1, -0.5, 0.2, 0];
    const arrayFilter = BiquadFilter.createBandpass(10, 10, 250);
    const sampleFilter = BiquadFilter.createBandpass(10, 10, 250);
    expect(arrayFilter.processArray(samples)).toEqual(samples.map((sample) => sampleFilter.process(sample)));
  });

  it("derives finite ECG and PPG intervals from simulated physiology", () => {
    const signal = generateSyntheticPhysiology(250, 10, 75, 16);
    const ecg = detectRPeaks(signal.channels.ecgLeadII, signal.fs);
    const ppg = detectPpgPeaks(signal.channels.ppg, signal.fs);
    expect(ecg.indices.length).toBeGreaterThan(3);
    expect(ppg.systolicIndices.length).toBeGreaterThan(3);
    expect(ecg.meanHr10s).toBeCloseTo(75, 0);
    expect(ppg.meanPpgHr).toBeCloseTo(75, 0);
    expect(ecg.rrIntervalsMs.every(Number.isFinite)).toBe(true);
    expect(ppg.pulseIntervalsMs.every(Number.isFinite)).toBe(true);
    expect(ecg.amplitudes.every(Number.isFinite)).toBe(true);
  });

  it("omits unavailable optional heart-rate disagreement rather than returning undefined", () => {
    const signal = generateSyntheticPhysiology(250, 10, 75, 16);
    const ecg = detectRPeaks(signal.channels.ecgLeadII, signal.fs);
    const withoutPpg = evaluateEcgQuality(signal.channels.ecgLeadII, signal.fs, ecg.indices, ecg.meanHr10s);
    const withPpg = evaluateEcgQuality(signal.channels.ecgLeadII, signal.fs, ecg.indices, ecg.meanHr10s, ecg.meanHr10s + 5);
    expect(withoutPpg.metrics).not.toHaveProperty("hrDisagreementBpm");
    expect(withPpg.metrics.hrDisagreementBpm).toBe(5);
    expect(Number.isFinite(withoutPpg.metrics.beatCorrelation)).toBe(true);
  });

  it("handles empty and flatline windows without producing peaks", () => {
    expect(detectRPeaks([], 250).indices).toEqual([]);
    expect(detectPpgPeaks([], 250).systolicIndices).toEqual([]);
    const flatline = Array<number>(2500).fill(0);
    expect(detectRPeaks(flatline, 250).indices).toEqual([]);
    expect(detectPpgPeaks(flatline, 250).systolicIndices).toEqual([]);
    expect(evaluateEcgQuality(flatline, 250, [], 0).level).toBe("UNRELIABLE");
  });
});