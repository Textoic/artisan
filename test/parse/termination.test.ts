import assert from "node:assert/strict";
import { describe, it } from "node:test";
import nlp from "../../src/index.js";
import { loadDictionary, loadWeights } from "../../scripts/model.js";
import type { FeatureWeights } from "../../src/types.js";

const dictionary = loadDictionary();

const models = [
  ["the rules alone", {} as FeatureWeights],
  ["the trained model", loadWeights()],
] as const;

const reachesTheRoot = (heads: number[], start: number) => {
  let current = start;
  let steps = 0;
  while (current !== -1 && steps <= heads.length) {
    current = heads[current];
    steps += 1;
  }

  return current === -1;
};

const sentences = [
  "Managers make decisions regarding which areas warrant inspection.",
  "Managers make decisions regarding which areas warrant.",
  "When uncertainty estimates are properly incorporated into risk-based inspection protocols, asset managers can make more defensible decisions regarding which areas warrant additional inspection efforts and which can be monitored through alternative methods such as modeling or remote sensing technologies.",
];

describe("a parse that would close a cycle of heads", () => {
  models.forEach(([name, weights]) => {
    sentences.forEach((text) => {
      it(`finishes with every word reaching the root in "${text}" under ${name}`, () => {
        nlp(text, { dictionary, weights }).forEach((tokens) => {
          const heads = tokens.map(({ head }) => head);
          heads.forEach((_head, index) => {
            assert.ok(reachesTheRoot(heads, index), tokens[index].form);
          });
        });
      });
    });
  });
});
