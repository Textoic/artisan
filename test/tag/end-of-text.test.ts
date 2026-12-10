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

const endings = ["What's next", "It went as planned", "Next", "Read on next"];

describe("a rule that reads past the last word", () => {
  for (const [name, weights] of models) {
    for (const text of endings) {
      it(`parses "${text}" with no closing punctuation, with ${name}`, () => {
        const tokens = nlp(text, { dictionary, weights }).flat();
        assert.equal(tokens.length, text.split(/\s+|(?=')/u).length);
      });
    }
  }
});
