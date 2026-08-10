import assert from "node:assert/strict";
import test from "node:test";
import {
  OPEN,
  complex,
  createComponent,
  impedanceToGamma,
  isOpen,
  optimizeTwoElementMatch,
  parseImpedance,
  solveNetwork,
} from "../app/lib/rf.ts";

const close = (actual: number, expected: number, tolerance = 1e-8) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

test("parses engineering impedance notation and boundaries", () => {
  assert.deepEqual(parseImpedance("15-j20"), complex(15, -20));
  assert.deepEqual(parseImpedance("75+j10"), complex(75, 10));
  assert.deepEqual(parseImpedance("short"), complex(0));
  assert.equal(isOpen(parseImpedance("open")), true);
  assert.throws(() => parseImpedance("not-an-impedance"));
});

test("solves series, shunt and quarter-wave networks", () => {
  const frequency = 2.4e9;
  const load = complex(15, -20);
  const seriesL = createComponent("series_l", { value: 5 }, "l");
  const seriesAnswer = solveNetwork([seriesL], load, frequency);
  close(seriesAnswer.input.re, 15);
  close(seriesAnswer.input.im, -20 + 2 * Math.PI * frequency * 5e-9);

  const line = createComponent("tline", { zc: 50, theta: 90 }, "tl");
  const transformed = solveNetwork([line], complex(25), frequency);
  close(transformed.input.re, 100, 1e-7);
  close(transformed.input.im, 0, 1e-7);
});

test("handles Smith chart reference points", () => {
  const matched = impedanceToGamma(complex(50));
  close(matched.re, 0);
  close(matched.im, 0);
  const shorted = impedanceToGamma(complex(0));
  close(shorted.re, -1);
  close(shorted.im, 0);
  const opened = impedanceToGamma(OPEN);
  close(opened.re, 1);
  close(opened.im, 0);
});

test("two-element advisor materially improves the default load", () => {
  const load = parseImpedance("15-j20");
  const baseline = solveNetwork([], load, 2.4e9);
  const proposal = optimizeTwoElementMatch([], load, 2.4e9);
  assert.ok(proposal);
  assert.ok(proposal.magnitude < baseline.magnitude * 0.25);
  assert.ok(proposal.vswr < 1.35);
});
