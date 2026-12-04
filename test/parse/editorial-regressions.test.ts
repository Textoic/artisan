import assert from "node:assert/strict";
import { describe, it } from "node:test";
import nlp from "../../src/index.js";
import { loadDictionary, loadWeights } from "../../scripts/model.js";

const dictionary = loadDictionary();
const weights = loadWeights();

const cases = [
  {
    text: "I will defeat their filthy heathen armies and the Glory of the Greater man will shine from coast to coast!",
    tags: { will: "VERB", shine: "VERB", Greater: "ADJ" },
  },
  {
    text: "we’ll need them to fool imperial tax collectors when they come",
    tags: { fool: "VERB", imperial: "ADJ", collectors: "NOUN" },
  },
  {
    text: "The king over no land felt confident enough to prepare a raid on the greatest city in the southern continent",
    tags: { felt: "VERB", confident: "ADJ", enough: "ADV" },
  },
  {
    text: "A delegation will visit our neighboring city to pay our respects",
    tags: { will: "VERB", visit: "VERB", delegation: "NOUN" },
  },
];

describe("editorial tagging regressions", () => {
  cases.forEach(({ text, tags }) => {
    it(text, () => {
      const tokens = nlp(text, { dictionary, weights }).flat();
      for (const [form, tag] of Object.entries(tags)) {
        const found = tokens.filter((token) => token.form === form);
        assert.ok(found.length > 0, form);
        for (const token of found) {
          assert.equal(token.xpos, tag, form);
        }
      }
    });
  });

  it("attaches degree enough to its adjective", () => {
    const tokens = nlp(cases[2].text, { dictionary, weights }).flat();
    const enough = tokens.find(({ form }) => form === "enough");
    assert.ok(enough);
    assert.equal(tokens[enough.head].form, "confident");
  });

  it("keeps quantity enough as a determiner", () => {
    const tokens = nlp("I have enough money.", { dictionary, weights }).flat();
    assert.equal(tokens.find(({ form }) => form === "enough")?.xpos, "ADJ");
  });
});

const controls = [
  { text: "The lawyer read her will.", form: "will", tag: "NOUN" },
  {
    text: "They polished the shine on the silver.",
    form: "shine",
    tag: "NOUN",
  },
  { text: "We sent them to tax collectors.", form: "tax", tag: "NOUN" },
  { text: "Enough is enough.", form: "Enough", tag: "NOUN" },
  { text: "We need them to fool tax collectors.", form: "fool", tag: "VERB" },
  { text: "She will shine.", form: "shine", tag: "VERB" },
];

describe("tagging controls without a model", () => {
  controls.forEach(({ text, form, tag }) => {
    it(text, () => {
      const token = nlp(text, { dictionary })
        .flat()
        .find((word) => word.form === form);
      assert.equal(token?.xpos, tag);
    });
  });
});

describe("modified quantity enough", () => {
  ["We have nearly enough food.", "We have hardly enough food."].forEach(
    (text) => {
      it(`does not force an adverb reading in ${text}`, () => {
        for (const model of [undefined, weights]) {
          const tokens = nlp(text, { dictionary, weights: model }).flat();
          const enough = tokens.find(({ form }) => form === "enough");
          assert.ok(enough);
          assert.notEqual(enough.xpos, "ADV");
        }
      });
    },
  );
});

describe("worth before a gerund", () => {
  for (const model of [undefined, weights]) {
    for (const text of [
      "Throughput note worth flagging now:**",
      "Throughput note worth flagging now:",
      "A book worth reading.",
      "This is worth reading.",
    ]) {
      it(text, () => {
        const tokens = nlp(text, { dictionary, weights: model }).flat();
        assert.equal(tokens.find(({ form }) => form === "worth")?.xpos, "ADJ");
      });
    }

    for (const text of [
      "The net worth calculation failed.",
      "Her worth increased.",
      "We questioned the worth of the project.",
    ]) {
      it(`keeps the noun in ${text}`, () => {
        const tokens = nlp(text, { dictionary, weights: model }).flat();
        assert.equal(tokens.find(({ form }) => form === "worth")?.xpos, "NOUN");
      });
    }
  }
});

const bothModes = [
  { mode: "model", weights },
  { mode: "rules alone", weights: {} },
] as const;

const wordnetGapsAndMarkers = [
  {
    text: "The gallery showcases local artists.",
    tags: { showcases: "VERB", artists: "NOUN" },
  },
  {
    text: "The museum showcased her work.",
    tags: { showcased: "VERB" },
  },
  {
    text: "The algorithm played a role in shaping public opinion.",
    tags: { in: "MARK", shaping: "VERB" },
  },
  {
    text: "The new algorithm played a crucial role in reducing latency.",
    tags: { in: "MARK", reducing: "VERB" },
  },
  {
    text: "At that point in time, the market was volatile.",
    tags: { that: "ADJ", point: "NOUN" },
  },
  {
    text: "For that reason, we left early.",
    tags: { that: "ADJ", reason: "NOUN" },
  },
  {
    text: "Surely none of this can go public?",
    tags: { this: "NOUN", can: "VERB" },
  },
  {
    text: "I will appeal to those keeping us here.",
    tags: { those: "NOUN" },
  },
  {
    text: "But that sounds strange.",
    tags: { that: "NOUN", sounds: "VERB" },
  },
  {
    text: "His resignation added a layer of complexity to the merger talks.",
    tags: { talks: "NOUN" },
  },
  {
    text: "Then she replies.",
    tags: { replies: "VERB" },
  },
];

describe("verbs WordNet misses and prepositions before a gerund", () => {
  bothModes.forEach(({ mode, weights: modeWeights }) => {
    wordnetGapsAndMarkers.forEach(({ text, tags }) => {
      it(`${text} (${mode})`, () => {
        const tokens = nlp(text, { dictionary, weights: modeWeights }).flat();
        for (const [form, tag] of Object.entries(tags)) {
          assert.equal(
            tokens.find((token) => token.form === form)?.xpos,
            tag,
            `"${form}" in "${text}"`,
          );
        }
      });
    });
  });
});

const toTakesItsNoun = [
  {
    text: "Her commitment to excellence impressed the board.",
    root: "impressed",
    objectOfTo: "excellence",
  },
  {
    text: "The road to success is long.",
    root: "is",
    objectOfTo: "success",
  },
  {
    text: "The visit to Paris changed her.",
    root: "changed",
    objectOfTo: "Paris",
  },
];

describe("a noun after a subject's 'to' is its object, not a clause subject", () => {
  bothModes.forEach(({ mode, weights: modeWeights }) => {
    toTakesItsNoun.forEach(({ text, root, objectOfTo }) => {
      it(`${text} (${mode})`, () => {
        const tokens = nlp(text, { dictionary, weights: modeWeights }).flat();
        const to = tokens.findIndex(({ form }) => form === "to");
        assert.equal(
          tokens.find(({ head }) => head === -1)?.form,
          root,
          `root of "${text}"`,
        );
        assert.equal(
          tokens.find(({ form }) => form === objectOfTo)?.head,
          to,
          `"${objectOfTo}" should hang from "to" in "${text}"`,
        );
      });
    });
  });
});

const modelOverrides = [
  {
    text: "The team aims to push boundaries in renewable energy.",
    tags: { push: "VERB", boundaries: "NOUN" },
  },
  { text: "The engine began to thrum quietly.", tags: { thrum: "VERB" } },
  { text: "He tried to sleep.", tags: { sleep: "VERB" } },
  { text: "He went to sleep.", tags: { sleep: "NOUN" }, modelOnly: true },
  {
    text: "He cried himself to sleep.",
    tags: { sleep: "NOUN" },
    modelOnly: true,
  },
  { text: "We are going to waste away.", tags: { waste: "VERB" } },
  { text: "Questions of cost loom large.", tags: { loom: "VERB" } },
  { text: "My heart skips a beat.", tags: { skips: "VERB", beat: "NOUN" } },
  {
    text: "We watched the metal become cold after the fire died.",
    tags: { metal: "NOUN", become: "VERB", cold: "ADJ" },
  },
  { text: "Winter has come.", tags: { come: "VERB" } },
  {
    text: "That last one is because the budget gate sizes wallets from the run.",
    tags: { sizes: "VERB", run: "NOUN" },
  },
  {
    text: "We need to revisit the budget, as mentioned earlier.",
    tags: { mentioned: "VERB" },
  },
  {
    text: "The board rejected the proposal on the grounds that costs were too high.",
    tags: { costs: "NOUN", were: "VERB" },
  },
  {
    text: "It was clear, concise, and compelling.",
    tags: { clear: "ADJ", concise: "ADJ" },
  },
  {
    text: "That hurt more than I expected.",
    tags: { That: "NOUN", hurt: "VERB" },
  },
  { text: "I'll be up for reelection next term.", tags: { next: "ADJ" } },
  {
    text: "After reviewing the data, it is clear to me the strategy failed.",
    tags: { clear: "ADJ" },
    heads: { clear: "is" },
    modelOnly: true,
  },
  {
    text: "We will introduce the feature for the first time next quarter.",
    tags: { next: "ADJ" },
    heads: { time: "for" },
  },
];

describe("words the trained model tagged against the grammar", () => {
  bothModes.forEach(({ mode, weights: modeWeights }) => {
    modelOverrides.forEach(({ text, tags, heads = {}, modelOnly }) => {
      if (modelOnly === true && mode !== "model") {
        return;
      }

      it(`${text} (${mode})`, () => {
        const tokens = nlp(text, { dictionary, weights: modeWeights }).flat();
        const find = (form: string) =>
          tokens.find((token) => token.form === form);
        for (const [form, tag] of Object.entries(tags)) {
          assert.equal(find(form)?.xpos, tag, `"${form}" in "${text}"`);
        }

        for (const [form, head] of Object.entries(heads)) {
          const { head: index = -1 } = find(form) ?? {};
          assert.equal(tokens[index]?.form, head, `head of "${form}"`);
        }
      });
    });
  });
});
