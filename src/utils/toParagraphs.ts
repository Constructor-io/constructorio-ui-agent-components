/** A streamed answer's paragraphs: its messages are joined with a blank line. Blank ones are dropped. */
export default function toParagraphs(message: string): string[] {
  return message.split('\n\n').filter((part) => part.trim());
}
