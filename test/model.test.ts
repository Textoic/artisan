import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { loadDictionary } from "../scripts/model.js";
import nlp, { modelWeights } from "../src/index.js";

const dictionary = loadDictionary();
const stored = JSON.parse(
  readFileSync(new URL("../data/weights.json", import.meta.url), "utf8"),
) as { featureSet: number; weights: Record<string, Record<string, number>> };

const tagsOf = (weights?: Parameters<typeof nlp>[1]["weights"]) =>
  nlp("The people listening to her smiled at the merger talks.", {
    dictionary,
    weights,
  })
    .flat()
    .map(({ form, xpos, head }) => `${form}/${xpos}/${String(head)}`)
    .join(" ");

describe("reading the trained model", () => {
  it("uses weights.json exactly as shipped", () => {
    assert.ok(Object.keys(modelWeights(stored)).length > 1000);
    assert.equal(tagsOf(stored), tagsOf(stored.weights));
  });

  it("rejects a model trained for another feature set", () => {
    assert.throws(
      () => tagsOf({ ...stored, featureSet: stored.featureSet + 1 }),
      /feature set/u,
    );
  });

  it("rejects weights it cannot read instead of tagging without them", () => {
    assert.throws(
      () => tagsOf({ model: stored } as unknown as typeof stored),
      /cannot read/u,
    );
    assert.throws(
      () => tagsOf({ ...stored, weights: [] } as unknown as typeof stored),
      /no valid weights/u,
    );
  });

  it("tags with the language rules alone only when no model is given", () => {
    assert.deepEqual(modelWeights(), {});
  });
});
