export const overviewId = '1-table-of-contents';

export function headingParts(label: string): [string, string] {
  const match = /^(\d+)\.\s+(.*)$/.exec(label);
  return match ? [match[1], match[2]] : ['', label];
}
