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

const tokensOf = (text: string, weights: FeatureWeights) =>
  nlp(text, { dictionary, weights }).flat();

const headOf = (text: string, weights: FeatureWeights, form: string) => {
  const tokens = tokensOf(text, weights);
  const token = tokens.find((one) => one.form === form);
  assert.ok(token, form);
  return token.head === -1 ? "ROOT" : tokens[token.head].form;
};

const tagOf = (text: string, weights: FeatureWeights, form: string) =>
  tokensOf(text, weights).find((one) => one.form === form)?.xpos;

const absolutes = [
  ["Her heart pounding, she opened the letter.", "pounding", "heart"],
  ["His hands shaking, he signed the form.", "shaking", "hands"],
  [
    "Its lights flashing, the ambulance pulled up outside.",
    "flashing",
    "lights",
  ],
  [
    "The engine sputtering, the plane dropped toward the field.",
    "sputtering",
    "engine",
  ],
  [
    "With her heart pounding against her chest, she could not say how she felt.",
    "pounding",
    "heart",
  ],
  ["Without the engine running, the cabin grew cold.", "running", "engine"],
] as const;

const mainVerbOf: Record<string, string> = {
  "Her heart pounding, she opened the letter.": "opened",
  "His hands shaking, he signed the form.": "signed",
  "Its lights flashing, the ambulance pulled up outside.": "pulled",
  "The engine sputtering, the plane dropped toward the field.": "dropped",
  "With her heart pounding against her chest, she could not say how she felt.":
    "could",
  "Without the engine running, the cabin grew cold.": "grew",
};

describe("an absolute phrase before the main clause", () => {
  models.forEach(([name, weights]) => {
    absolutes.forEach(([text, participle, subject]) => {
      it(`tags "${participle}" a verb in "${text}" under ${name}`, () => {
        assert.equal(tagOf(text, weights, participle), "VERB");
      });
      it(`hangs "${subject}" off "${participle}" in "${text}" under ${name}`, () => {
        assert.equal(headOf(text, weights, subject), participle);
      });
      it(`keeps the main verb as the root of "${text}" under ${name}`, () => {
        assert.equal(headOf(text, weights, mainVerbOf[text]), "ROOT");
      });
    });
  });
});

const notAbsolutes = [
  ["With the new tools, he opened the envelope.", "tools", "With"],
  ["Her running shoes were muddy.", "were", "ROOT"],
] as const;

describe("a phrase that only looks like an absolute", () => {
  models.forEach(([name, weights]) => {
    it(`does not hang "data" off "processing" under ${name}`, () => {
      assert.notEqual(
        headOf("The data processing, he said, takes time.", weights, "data"),
        "processing",
      );
    });
  });

  models.forEach(([name, weights]) => {
    notAbsolutes.forEach(([text, form, head]) => {
      it(`hangs "${form}" off "${head}" in "${text}" under ${name}`, () => {
        assert.equal(headOf(text, weights, form), head);
      });
    });
  });
});
