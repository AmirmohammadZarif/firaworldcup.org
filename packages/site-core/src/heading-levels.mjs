/**
 * Keeps the headings inside an entry's body in a usable outline.
 *
 * Every page that renders Markdown already has its own <h1> — the entry's
 * title — so the body's top level is <h2>. The posts migrated from WordPress
 * did not know that: page builders picked heading levels for their size, so
 * bodies arrived with second and third <h1>s, and jumps like <h1> to <h4>.
 * Screen-reader users navigate by that outline, and a broken one hides
 * sections from them.
 *
 * Rather than rewrite forty entries — and have the next one pasted into the
 * CMS bring the problem back — the levels are fixed as Markdown is rendered.
 * Each heading lands one level below the nearest earlier heading that was
 * above it in the source, starting from <h2>. Siblings stay siblings and
 * nesting stays nesting; only the gaps close. The prose styles size headings
 * by level, so they still step down the same way.
 *
 * A Sätteri mdast plugin (Astro 7's Markdown processor). Sätteri visits nodes
 * as a stream, in document order, so the outline is tracked with a stack
 * rather than by looking ahead. It is a factory, so every document starts
 * with an empty stack.
 */
export default function headingLevels() {
  /** [source depth, rendered depth] for each open level. */
  const stack = [];

  return {
    name: "fira-heading-levels",
    heading(node, ctx) {
      while (stack.length > 0 && stack.at(-1)[0] >= node.depth) stack.pop();
      const depth = Math.min(6, stack.length > 0 ? stack.at(-1)[1] + 1 : 2);
      stack.push([node.depth, depth]);
      if (depth !== node.depth) ctx.setProperty(node, "depth", depth);
    },
  };
}
