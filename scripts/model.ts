import { readFileSync } from "node:fs";
import { modelWeights, type TrainedModel } from "../src/model.js";
import type {
  Dictionary,
  FeatureWeights,
  LexicalProps,
  PosTag,
} from "../src/types.js";

export type AnnotatedSentence = {
  text: string;
  tags: PosTag[];
  words: string[];
};

const read = (path: string): unknown =>
  JSON.parse(
    readFileSync(new URL(path, import.meta.url)).toString(),
  ) as unknown;

export const dictionaryPath = new URL(
  "../data/dictionary.json",
  import.meta.url,
);

export const weightsPath = new URL("../data/weights.json", import.meta.url);

export const loadDictionary = (): Dictionary =>
  new Map(read("../data/dictionary.json") as [string, LexicalProps][]);

export const loadWeights = (): FeatureWeights =>
  modelWeights(read("../data/weights.json") as TrainedModel);

export const loadAnnotatedDataset = (): AnnotatedSentence[] =>
  read("../data/tagger-data/annotated-dataset.json") as AnnotatedSentence[];

export const loadDatasetAt = (path: string): AnnotatedSentence[] => {
  const contents = readFileSync(path).toString();
  return path.endsWith(".jsonl")
    ? contents
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line) as AnnotatedSentence)
    : (JSON.parse(contents) as AnnotatedSentence[]);
};
