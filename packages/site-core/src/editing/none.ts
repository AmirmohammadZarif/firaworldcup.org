/**
 * The editing hook when a site has no visual editor, which is the default.
 *
 * Shared routes import `virtual:fira/editing` and wrap each editable region
 * in `Editable`, passing it the click-to-edit markers from `editableFields`.
 * Here both do nothing, so the built page is exactly what it would be without
 * the hook. A site that wants on-page editing points the alias at its own
 * module through siteCore({ editing }) — see sites/global/src/tina.
 */
export { default as Editable } from "./Passthrough.astro";

export type EditableCollection = "news" | "page";

/** Click-to-edit markers by field name; empty when nothing is being edited. */
export async function editableFields(
  _collection: EditableCollection,
  _id: string,
): Promise<Record<string, string>> {
  return {};
}
