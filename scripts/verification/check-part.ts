/** The share of an ordered list that one browser job checks. "2/4" names the second of four shares. */
export function takePart<Item>(items: readonly Item[], part: string | undefined): Item[] {
  if (part === undefined) {
    return [...items];
  }
  const match = /^([1-9]\d*)\/([1-9]\d*)$/.exec(part);
  const index = Number(match?.[1]),
    count = Number(match?.[2]);
  if (!match || index > count) {
    throw new Error("Invalid check part: " + part);
  }
  const taken = items.filter((_, position) => position % count === index - 1);
  if (!taken.length) {
    throw new Error("Empty check part: " + part);
  }
  return taken;
}
