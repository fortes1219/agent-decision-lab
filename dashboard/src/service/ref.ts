/** One step of a path: a key, or the item of a list whose key equals a value. */
export type RefStep = string | readonly [list: string, key: string, value: string | number];

const stepText = (step: RefStep) => {
  const [list, key, value] = typeof step === 'string' ? [step] : step;
  return key === undefined ? list : `${list}[${key}=${value}]`;
};

/**
 * A place in an exported file, written as the summary's references are: `file:path`, the path
 * `/`-separated, `list[key=value]` for the matching item. The page puts it on every number it shows.
 */
export const refOf = (file: string, ...steps: RefStep[]) => `${file}:${steps.map(stepText).join('/')}`;
