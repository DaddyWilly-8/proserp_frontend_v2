import { zeroIfNegligible } from '@/lib/utils/amounts';

const isAllZero = (row) =>
  zeroIfNegligible(row.total) === 0 &&
  Object.values(row.buckets || {}).every((value) => zeroIfNegligible(value) === 0);

// Drops ledgers whose every column shows 0 once amounts within +/-0.05 are treated as 0,
// then any group left with no ledgers or subgroups. The root group is always kept so
// the report can still say there is nothing outstanding. Group and grand totals are untouched.
const pruneGroup = (group, isRoot = false) => {
  const ledgers = (group.ledgers || []).filter((ledger) => !isAllZero(ledger));
  const children = (group.children || [])
    .map((child) => pruneGroup(child))
    .filter(Boolean);

  if (!isRoot && ledgers.length === 0 && children.length === 0) return null;
  return { ...group, ledgers, children };
};

export const pruneZeroAgingRows = (report) =>
  report?.group ? { ...report, group: pruneGroup(report.group, true) } : report;
