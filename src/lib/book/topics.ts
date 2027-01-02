/** Stories about Africa's minerals get the in-story "Go deeper" book card. */
const MINERAL_WORDS =
  /\b(cobalt|lithium|copper|graphite|rare earths?|manganese|bauxite|uranium|platinum|coltan|critical minerals?|solid minerals?|mining|mines?|miners?|Lobito|Simandou|Gécamines|Gecamines|minerals?)\b/i;

export function isMineralStory(a: { title?: string | null; tags?: string[] | null; focus_keyword?: string | null }): boolean {
  const text = [a.title || '', a.focus_keyword || '', ...(a.tags || [])].join(' | ');
  return MINERAL_WORDS.test(text);
}
