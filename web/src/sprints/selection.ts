/** Backlog 勾選：只算「現在看得到」的列——區塊沒收合、而且符合篩選。
 * 收合或篩選隱藏的列仍留在 selected（展開後勾選還在），但計數與拖曳搬移不能動到它們，不然會誤搬看不見的工單。 */
export function visibleSelection(
  selected: ReadonlySet<string>,
  sections: { id: number | 'backlog'; shown: { key: string }[] }[],
  collapsed: ReadonlySet<number | 'backlog'>
): Set<string> {
  const out = new Set<string>();
  for (const sec of sections) {
    if (collapsed.has(sec.id)) continue;
    for (const issue of sec.shown) if (selected.has(issue.key)) out.add(issue.key);
  }
  return out;
}
