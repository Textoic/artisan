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

const tagOf = (text: string, weights: FeatureWeights, form: string) =>
  nlp(text, { dictionary, weights })
    .flat()
    .find((one) => one.form === form)?.xpos;

const adjectives = [
  ["She was very tired.", "tired"],
  ["He was very worried about the exam.", "worried"],
  ["The film was very boring.", "boring"],
  ["They seemed extremely excited.", "excited"],
] as const;

const verbs = [
  ["She was tired of waiting.", "waiting"],
  ["It was very well received.", "received"],
] as const;

for (const [name, weights] of models) {
  describe(`a participle after very or extremely, with ${name}`, () => {
    for (const [text, form] of adjectives) {
      it(`tags "${form}" ADJ in "${text}"`, () => {
        assert.equal(tagOf(text, weights, form), "ADJ");
      });
    }

    for (const [text, form] of verbs) {
      it(`keeps "${form}" a verb in "${text}"`, () => {
        assert.equal(tagOf(text, weights, form), "VERB");
      });
    }
  });
}
