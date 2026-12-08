let lastId = 0;

/** A page-unique id with the given prefix, for aria references; React 16 has no useId. */
export default function uniqueId(prefix: string): string {
  lastId += 1;
  return `${prefix}-${lastId}`;
}
