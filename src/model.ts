import { FEATURE_SET_VERSION } from "./featurize/index.js";
import type { FeatureWeights } from "./types.js";

export type TrainedModel = {
  featureSet: number;
  weights: FeatureWeights;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isPosWeights = (value: unknown) =>
  isRecord(value) &&
  Object.values(value).every((weight) => typeof weight === "number");

const isFeatureWeights = (value: unknown): value is FeatureWeights =>
  isRecord(value) && Object.values(value).every(isPosWeights);

const fromStoredModel = ({ featureSet, weights }: Record<string, unknown>) => {
  if (featureSet !== FEATURE_SET_VERSION) {
    throw new Error(
      `The model was trained for feature set ${String(featureSet)}, but this version of artisan uses feature set ${FEATURE_SET_VERSION}. Use the weights.json shipped with this version, or retrain.`,
    );
  }

  if (!isFeatureWeights(weights)) {
    throw new Error(
      "The model file has no valid weights: expected { featureSet, weights: { feature: { TAG: number } } }.",
    );
  }

  return weights;
};

const checked = new WeakMap<object, FeatureWeights>();

const readModel = (model: unknown): FeatureWeights => {
  if (isRecord(model) && "featureSet" in model) {
    return fromStoredModel(model);
  }

  if (isFeatureWeights(model)) {
    return model;
  }

  throw new Error(
    "artisan was given weights it cannot read. Pass the contents of @textoic/artisan/weights.json as they are, or leave weights out to tag with the language rules alone.",
  );
};

export const modelWeights = (
  model?: TrainedModel | FeatureWeights,
): FeatureWeights => {
  if (model == null) {
    return {};
  }

  const known = checked.get(model);
  if (known) {
    return known;
  }

  const weights = readModel(model);
  checked.set(model, weights);
  return weights;
};
