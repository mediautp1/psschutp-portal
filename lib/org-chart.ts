// Builds the org-chart tree from titles (parent_title_id) and who holds each
// title in a term. Titles with nobody holding them (anywhere below either) are
// left out. Pure function, unit-tested.

export type OrgTitle = { id: string; name: string; parentId: string | null; order: number };
export type OrgNode<H> = { title: OrgTitle; holders: H[]; children: OrgNode<H>[] };

export function buildOrgChart<H>(
  titles: OrgTitle[],
  holdersByTitle: Map<string, H[]>,
): OrgNode<H>[] {
  const ids = new Set(titles.map((t) => t.id));
  const childrenOf = new Map<string | null, OrgTitle[]>();
  for (const t of titles) {
    const parent = t.parentId && ids.has(t.parentId) ? t.parentId : null;
    childrenOf.set(parent, [...(childrenOf.get(parent) ?? []), t]);
  }

  const seen = new Set<string>();
  const build = (parent: string | null): OrgNode<H>[] =>
    (childrenOf.get(parent) ?? [])
      .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
      .flatMap((title) => {
        if (seen.has(title.id)) return []; // guards against a loop in parent links
        seen.add(title.id);
        const children = build(title.id);
        const holders = holdersByTitle.get(title.id) ?? [];
        return holders.length || children.length ? [{ title, holders, children }] : [];
      });

  return build(null);
}
