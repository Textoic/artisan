import type {
  LexicalFeatures,
  PartiallyParsedToken,
  PosTag,
  PosWeights,
  TokenMatcher,
} from "../types.js";

const tagIndexMap: { [tag: string]: number } = {
  VERB: 0,
  NOUN: 1,
  MARK: 2,
  ADJ: 3,
  ADV: 4,
  PUNCT: 5,
  INTJ: 6,
};

export const tagOrder = (tag1: string, tag2: string) =>
  tagIndexMap[tag1] - tagIndexMap[tag2];

export const translativeDegree = ({
  feats: { AdpType, ConjType } = {},
}: {
  feats?: LexicalFeatures;
}) => (!AdpType && ConjType === "Sub" ? 2 : AdpType && !ConjType ? 1 : 0);

export const markerDegreeLabel = (token: { feats?: LexicalFeatures }) => {
  const degree = translativeDegree(token);
  return degree === 0 ? "MARK" : `MARK/${degree}`;
};

const terminatorTypes = ["Peri", "Qest", "Excl", "Comm", "Colo", "Semi"];

export const isTerminatorType = (type?: string) =>
  type != null && terminatorTypes.includes(type);

export const isTerminator = ({
  feats: { PunctType },
}: {
  feats: LexicalFeatures;
}) => isTerminatorType(PunctType);

const delimiterTypes = ["Quot", "Brck", "Comm"];

export const isDelimiter = ({
  feats: { PunctType },
}: {
  feats: LexicalFeatures;
}) => PunctType != null && delimiterTypes.includes(PunctType);

const pairedDelimiterTypes = ["Quot", "Brck"];

export const isGerund = ({
  feats: { Tense, VerbForm },
}: {
  feats: LexicalFeatures;
}) => Tense === "Pres" && VerbForm === "Part";

const timeModifiers = ["now", "yesterday", "tomorrow"];

export const isTimeModifier = ({ lemma }: { lemma?: string }) =>
  timeModifiers.includes(lemma ?? "");

const objectComplementVerbs = [
  "call",
  "consider",
  "declare",
  "deem",
  "feel",
  "find",
  "get",
  "have",
  "hear",
  "help",
  "keep",
  "leave",
  "let",
  "make",
  "name",
  "paint",
  "prove",
  "render",
  "see",
  "turn",
  "watch",
];

export const takesObjectComplement = (lemma?: string) =>
  objectComplementVerbs.includes(lemma ?? "");

export const canStillBe = (
  token: { xpos?: string; misc?: { pos?: PosWeights } },
  tags: PosTag[],
) => {
  const { xpos, misc: { pos = {} } = {} } = token;
  return xpos == null
    ? tags.some((tag) => Boolean(pos[tag]))
    : tags.includes(xpos as PosTag);
};

export const isNegator = ({ lemma }: { lemma?: string }) => lemma === "not";

export const isSubjectPronoun = ({
  xpos,
  feats: { PronType, Poss, Case },
}: PartiallyParsedToken) =>
  xpos === "NOUN" && PronType === "Prs" && !Poss && Case !== "Acc";

export const isSubstantiveNoun = ({
  xpos,
  feats: { PronType },
}: PartiallyParsedToken) => xpos === "NOUN" && PronType == null;

const auxiliaryLemmas = ["be", "do", "have"];

const isAuxiliaryOrModal = (token: PartiallyParsedToken) => {
  const {
    lemma,
    feats: { Mood },
  } = token;
  return (
    canStillBe(token, ["VERB"]) &&
    (Mood != null || auxiliaryLemmas.includes(lemma ?? ""))
  );
};

const isSettledAdverb = (token: PartiallyParsedToken) => {
  const {
    xpos,
    misc: { pos },
  } = token;
  const tags = Object.keys(pos);
  return (
    xpos === "ADV" || (xpos == null && tags.length === 1 && tags[0] === "ADV")
  );
};

export const negatesVerbGroup = (
  tokens: PartiallyParsedToken[],
  index: number,
) =>
  index > 0 &&
  isNegator(tokens[index]) &&
  isAuxiliaryOrModal(tokens[index - 1]);

export const findNegatedVerb = (
  tokens: PartiallyParsedToken[],
  index: number,
) => {
  if (!negatesVerbGroup(tokens, index)) {
    return -1;
  }

  let candidate = index + 1;
  while (candidate < tokens.length && isSettledAdverb(tokens[candidate])) {
    candidate += 1;
  }

  return candidate < tokens.length && canStillBe(tokens[candidate], ["VERB"])
    ? candidate
    : -1;
};

const isNonFiniteRelativeRoot = (
  tokens: PartiallyParsedToken[],
  heads: number[],
  headVerb: number,
) => {
  const {
    feats: { Tense, VerbForm },
  } = tokens[headVerb];
  const grandparent = heads[headVerb];
  return (
    Tense === "Past" &&
    VerbForm !== "Fin" &&
    grandparent !== -2 &&
    tokens[grandparent].xpos === "NOUN"
  );
};

const isPastOrParticiple = ({
  feats: { Tense, VerbForm },
}: PartiallyParsedToken) => VerbForm === "Part" || Tense === "Past";

const tensedHeadAcceptsChild = (
  head: PartiallyParsedToken,
  child: PartiallyParsedToken,
) => {
  const {
    lemma: headLemma,
    feats: { Mood: headMood, Tense: headTense },
  } = head;
  const {
    lemma,
    feats: { Tense, VerbForm, Person },
  } = child;
  const isDoSupport =
    headLemma === "do" && (Person === 1 || headTense === "Past");
  return (
    Boolean(headMood) ||
    isDoSupport ||
    VerbForm === "Part" ||
    (Tense === "Past" && lemma !== "be")
  );
};

export const verbsAreCompatible = (
  tokens: PartiallyParsedToken[],
  heads: number[],
  headVerb: number,
  childVerb: number,
) => {
  if (isNonFiniteRelativeRoot(tokens, heads, headVerb)) {
    return false;
  }

  const head = tokens[headVerb];
  const {
    feats: { Tense: headTense, VerbForm: headVerbForm },
  } = head;
  return headVerbForm === "Fin" || headTense === "Past"
    ? tensedHeadAcceptsChild(head, tokens[childVerb])
    : isPastOrParticiple(tokens[childVerb]);
};

export const hasVerbLaterInClause = (
  tokens: PartiallyParsedToken[],
  index: number,
) => {
  let currentIndex = index + 1;
  while (currentIndex < tokens.length) {
    const {
      xpos,
      feats: { ConjType },
      misc: { pos },
    } = tokens[currentIndex];
    if (xpos === "MARK" && ConjType) {
      return false;
    }

    if (xpos === "VERB" || pos.VERB) {
      return true;
    }

    currentIndex += 1;
  }

  return false;
};

export const isFollowedByClause = (
  tokens: PartiallyParsedToken[],
  currentIndex: number,
) => {
  if (currentIndex >= tokens.length - 1) {
    return false;
  }

  let index = currentIndex + 1;
  while (index < tokens.length) {
    const {
      xpos = "X",
      misc: { pos },
    } = tokens[index];
    if (xpos === "VERB" || pos.VERB) {
      return true;
    }

    if (
      ["ADV", "ADJ", "NOUN"].includes(xpos) ||
      Object.keys(pos).every((xpos) => ["ADV", "ADJ", "NOUN"].includes(xpos))
    ) {
      index += 1;
    } else {
      return false;
    }
  }

  return false;
};

const capitalizedRegExp = /\p{Lu}/u;

export const isCapitalizedWord = (form: string) => {
  const firstCharacter = form.charAt(0);
  if (["#", "@"].includes(firstCharacter) && form.length > 1) {
    return capitalizedRegExp.test(form.charAt(1));
  }

  return capitalizedRegExp.test(firstCharacter);
};

export const hasChildWithMatcher = (
  heads: number[],
  tokens: PartiallyParsedToken[],
  index: number,
  matches: TokenMatcher,
) =>
  heads.some(
    (head, child) => head === index && matches(tokens[child], child, tokens),
  );

export const hasAppositivePunctuation = (
  heads: number[],
  tokens: PartiallyParsedToken[],
  appositiveRoot: number,
  isSentenceEnd = false,
) => {
  let terminators = 0;
  let delimiters = 0;
  heads.forEach((head, child) => {
    if (head !== appositiveRoot) {
      return;
    }

    const token = tokens[child];
    const {
      feats: { PunctType },
    } = token;
    if (PunctType == null) {
      return;
    }

    if (pairedDelimiterTypes.includes(PunctType)) {
      delimiters += 1;
    }

    if (isTerminator(token)) {
      terminators += 1;
    }
  });

  return (
    (terminators === 1 && isSentenceEnd) ||
    terminators === 2 ||
    delimiters === 2
  );
};

const subordinatorsWithoutASubject = new Set(["to"]);

export const takesANounObject = ({
  lemma,
  feats: { AdpType, ConjType },
}: Pick<PartiallyParsedToken, "lemma" | "feats">) =>
  Boolean(AdpType) &&
  (!ConjType || subordinatorsWithoutASubject.has(String(lemma).toLowerCase()));

export const timeNouns = new Set([
  "time",
  "moment",
  "second",
  "minute",
  "hour",
  "day",
  "night",
  "morning",
  "afternoon",
  "evening",
  "week",
  "weekend",
  "month",
  "quarter",
  "season",
  "spring",
  "summer",
  "autumn",
  "fall",
  "winter",
  "year",
  "decade",
  "today",
  "tonight",
  "tomorrow",
  "yesterday",
]);

const absolutePhraseOpeners = new Set(["with", "without"]);

const isNominalWord = (token: PartiallyParsedToken) =>
  canStillBe(token, ["NOUN", "ADJ"]);

const isDeterminerWord = (token: PartiallyParsedToken) =>
  canStillBe(token, ["ADJ"]) && token.feats.PronType != null;

const absoluteSubjectStart = (
  tokens: PartiallyParsedToken[],
  participle: number,
) => {
  let start = participle;
  while (start > 0 && isNominalWord(tokens[start - 1])) {
    start -= 1;
  }

  return start;
};

const opensTheSentence = (tokens: PartiallyParsedToken[], start: number) =>
  start === 0 ||
  (start === 1 &&
    absolutePhraseOpeners.has(String(tokens[0].lemma).toLowerCase()));

const hasDeterminedSubject = (
  tokens: PartiallyParsedToken[],
  participle: number,
) => {
  const start = absoluteSubjectStart(tokens, participle);
  const subject = tokens.slice(start, participle);
  return (
    subject.length > 0 &&
    canStillBe(tokens[participle - 1], ["NOUN"]) &&
    subject.some(isDeterminerWord) &&
    opensTheSentence(tokens, start)
  );
};

const isComma = ({ feats: { PunctType } }: PartiallyParsedToken) =>
  PunctType === "Comm";

const isFiniteCandidate = (token: PartiallyParsedToken) => {
  const {
    feats: { Mood, Tense, VerbForm },
  } = token;
  return (
    canStillBe(token, ["VERB"]) &&
    (Mood != null || (Tense === "Past" && VerbForm !== "Part"))
  );
};

const longestAbsolutePhrase = 8;

const findClosingComma = (
  tokens: PartiallyParsedToken[],
  participle: number,
) => {
  const limit = Math.min(tokens.length, participle + longestAbsolutePhrase);
  for (let at = participle + 1; at < limit; at += 1) {
    if (isComma(tokens[at])) {
      return at;
    }

    if (tokens[at].feats.PunctType != null || isFiniteCandidate(tokens[at])) {
      return -1;
    }
  }

  return -1;
};

const quantifyingPronouns = new Set(["Neg", "Ind", "Tot"]);

const canOpenASubject = (token: PartiallyParsedToken) => {
  const {
    form,
    feats: { PronType, Case, Poss },
  } = token;
  return (
    (PronType === "Prs" && Case === "Nom") ||
    (canStillBe(token, ["NOUN"]) && quantifyingPronouns.has(PronType ?? "")) ||
    (canStillBe(token, ["ADJ"]) && (PronType != null || Poss === true)) ||
    isCapitalizedWord(form)
  );
};

const isFiniteVerbCandidate = (token: PartiallyParsedToken) => {
  const {
    feats: { Mood, Tense, VerbForm },
  } = token;
  return (
    canStillBe(token, ["VERB"]) &&
    (Mood != null || VerbForm === "Fin" || (Tense === "Past" && !VerbForm))
  );
};

const subjectReach = 4;

const hasMainClauseFrom = (tokens: PartiallyParsedToken[], at: number) => {
  if (at >= tokens.length || !canOpenASubject(tokens[at])) {
    return false;
  }

  const offset = tokens
    .slice(at + 1, at + 1 + subjectReach)
    .findIndex((token) => canStillBe(token, ["VERB"]));
  const verb = tokens[at + 1 + offset];
  const after = tokens[at + 2 + offset];
  return (
    offset !== -1 &&
    isFiniteVerbCandidate(verb) &&
    (after == null || !isComma(after))
  );
};

export const isAbsolutePhraseParticiple = (
  tokens: PartiallyParsedToken[],
  participle: number,
) => {
  if (!isGerund(tokens[participle])) {
    return false;
  }

  const comma = findClosingComma(tokens, participle);
  return (
    comma !== -1 &&
    hasDeterminedSubject(tokens, participle) &&
    hasMainClauseFrom(tokens, comma + 1)
  );
};

const isLeadingModifier = (token: PartiallyParsedToken) =>
  canStillBe(token, ["ADJ"]) && !canStillBe(token, ["VERB"]);

const commaBeforeTheSubject = (
  tokens: PartiallyParsedToken[],
  noun: number,
) => {
  let at = noun - 1;
  while (at > 0 && isLeadingModifier(tokens[at])) {
    at -= 1;
  }

  return at > 0 && isComma(tokens[at]) ? at : -1;
};

export const opensTheClauseAfterAnAbsolute = (
  tokens: PartiallyParsedToken[],
  noun: number,
) => {
  const comma = commaBeforeTheSubject(tokens, noun);
  return (
    comma !== -1 &&
    tokens
      .slice(0, comma)
      .some((_token, participle) =>
        isAbsolutePhraseParticiple(tokens, participle),
      )
  );
};
