import { mergeAttributes, Node } from "@tiptap/core";

export const VARIABLE_MIME = "application/x-template-variable";

const PLACEHOLDER = /\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g;

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    variable: {
      insertVariable: (key: string) => ReturnType;
    };
  }
}

/** Placeholder `{{key}}` rendered as a non-editable chip. */
export const VariableNode = Node.create({
  name: "variable",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      key: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-variable") || "",
        renderHTML: (attributes) => ({ "data-variable": attributes.key }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-variable]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, { class: "doc-variable" }),
      `{{${node.attrs.key}}}`,
    ];
  },

  renderText({ node }) {
    return `{{${node.attrs.key}}}`;
  },

  addCommands() {
    return {
      insertVariable:
        (key) =>
        ({ commands }) =>
          commands.insertContent([
            { type: this.name, attrs: { key } },
            { type: "text", text: " " },
          ]),
    };
  },
});

/** Wraps raw `{{key}}` text in variable spans so the editor shows them as chips. */
export function htmlWithVariableChips(html: string) {
  if (typeof window === "undefined") return html;
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, "text/html");
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const targets: Text[] = [];
  while (walker.nextNode()) {
    const text = walker.currentNode as Text;
    if (text.parentElement?.closest("[data-variable]")) continue;
    PLACEHOLDER.lastIndex = 0;
    if (PLACEHOLDER.test(text.data)) targets.push(text);
  }
  for (const text of targets) {
    const fragment = doc.createDocumentFragment();
    let last = 0;
    PLACEHOLDER.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = PLACEHOLDER.exec(text.data))) {
      if (match.index > last)
        fragment.append(text.data.slice(last, match.index));
      const span = doc.createElement("span");
      span.setAttribute("data-variable", match[1]);
      span.textContent = `{{${match[1]}}}`;
      fragment.append(span);
      last = match.index + match[0].length;
    }
    if (last < text.data.length) fragment.append(text.data.slice(last));
    text.replaceWith(fragment);
  }
  return doc.body.innerHTML;
}
