const emailPattern = /\b[\w.%+-]+@[\w.-]+\.[A-Z]{2,}\b/iu;
const urlPattern = /(?:https?:\/\/|www\.)\S+/iu;
const longNumberPattern = /\+?\d(?:[\s().-]*\d){6,}/u;

export function hasCommonContactOrIdentifierPattern(value: string): boolean {
  return (
    emailPattern.test(value) ||
    urlPattern.test(value) ||
    longNumberPattern.test(value)
  );
}
