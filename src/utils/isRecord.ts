/** Whether a parsed JSON value is an object whose fields can be read. */
export default function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
