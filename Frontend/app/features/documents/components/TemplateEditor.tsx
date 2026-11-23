"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { CharacterCount, Placeholder } from "@tiptap/extensions";
import { err } from "@/shared/lib/errors";
import {
  downloadTemplate,
  getTemplate,
  listVariables,
  saveTemplateContent,
  updateTemplate,
  type TemplateDetail,
  type TemplateVariable,
} from "../api";
import { Icon } from "../editor/icons";
import {
  htmlWithVariableChips,
  VARIABLE_MIME,
  VariableNode,
} from "../editor/variable-node";
import "../editor/editor.css";

type SaveState = "saved" | "dirty" | "saving" | "error";
const AUTOSAVE_MS = 2500;

export function TemplateEditor({
  templateId,
  canWrite,
  onBack,
  onNavigateToCompany,
}: {
  templateId: number;
  canWrite: boolean;
  onBack: () => void;
  onNavigateToCompany?: () => void;
}) {
  const [detail, setDetail] = useState<TemplateDetail | null>(null);
  const [catalog, setCatalog] = useState<TemplateVariable[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setDetail(null);
    setError("");
    Promise.all([getTemplate(templateId), listVariables()])
      .then(([template, variables]) => {
        if (cancelled) return;
        setDetail(template);
        setCatalog(variables.variables);
      })
      .catch((e) => !cancelled && setError(err(e)));
    return () => {
      cancelled = true;
    };
  }, [templateId]);

  if (error)
    return (
      <section className="doc-shell">
        <div className="doc-empty">
          <p role="alert">{error}</p>
          <button className="secondary" onClick={onBack}>
            Înapoi la listă
          </button>
        </div>
      </section>
    );
  if (!detail)
    return (
      <section className="doc-shell">
        <div className="doc-empty">
          <span className="doc-spinner" />
          <p>Se deschide documentul…</p>
        </div>
      </section>
    );
  return (
    <EditorWorkspace
      key={detail.versionId}
      detail={detail}
      catalog={catalog}
      canWrite={canWrite}
      onBack={onBack}
      onNavigateToCompany={onNavigateToCompany}
    />
  );
}

function EditorWorkspace({
  detail,
  catalog,
  canWrite,
  onBack,
  onNavigateToCompany,
}: {
  detail: TemplateDetail;
  catalog: TemplateVariable[];
  canWrite: boolean;
  onBack: () => void;
  onNavigateToCompany?: () => void;
}) {
  const [title, setTitle] = useState(detail.label);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef(false);
  const pending = useRef(false);
  const saveRef = useRef<() => Promise<void>>(async () => {});

  const editor = useEditor({
    immediatelyRender: false,
    editable: canWrite,
    extensions: [
      StarterKit.configure({ link: false }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Placeholder.configure({ placeholder: "Începe să scrii contractul…" }),
      CharacterCount,
      VariableNode,
    ],
    content: htmlWithVariableChips(detail.contentHtml || "<p></p>"),
    editorProps: {
      attributes: { class: "doc-prose", spellcheck: "true" },
      handleDrop(view, event) {
        const key = event.dataTransfer?.getData(VARIABLE_MIME);
        if (!key || !canWrite) return false;
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        if (!coords) return false;
        const node = view.state.schema.nodes.variable.create({ key });
        view.dispatch(view.state.tr.insert(coords.pos, node));
        event.preventDefault();
        return true;
      },
    },
    onUpdate() {
      if (!canWrite) return;
      setSaveState("dirty");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void saveRef.current(), AUTOSAVE_MS);
    },
  });

  const save = useCallback(async () => {
    if (!editor || !canWrite) return;
    if (timer.current) clearTimeout(timer.current);
    if (saving.current) {
      pending.current = true;
      return;
    }
    saving.current = true;
    setSaveState("saving");
    setError("");
    try {
      await saveTemplateContent(detail.id, editor.getHTML());
      setSavedAt(new Date());
      setSaveState("saved");
    } catch (e) {
      setError(err(e));
      setSaveState("error");
    } finally {
      saving.current = false;
      if (pending.current) {
        pending.current = false;
        void saveRef.current();
      }
    }
  }, [editor, canWrite, detail.id]);
  saveRef.current = save;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void save();
      }
    };
    const onLeave = (event: BeforeUnloadEvent) => {
      if (saveState === "dirty" || saveState === "saving") event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [save, saveState]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function rename() {
    const next = title.trim();
    if (!canWrite || !next || next === detail.label) {
      setTitle(next || detail.label);
      return;
    }
    try {
      await updateTemplate(detail.id, { label: next });
      detail.label = next;
    } catch (e) {
      setError(err(e));
      setTitle(detail.label);
    }
  }

  async function leave() {
    if (saveState === "dirty") await save();
    onBack();
  }

  return (
    <section className="doc-shell">
      <header className="doc-topbar">
        <button className="doc-icon-btn" onClick={() => void leave()} title="Înapoi la listă">
          <Icon name="back" />
        </button>
        <div className="doc-title">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => void rename()}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            readOnly={!canWrite}
            maxLength={120}
            aria-label="Denumire template"
          />
          <small>
            Template · v{detail.version}
            <SaveBadge state={saveState} savedAt={savedAt} canWrite={canWrite} />
          </small>
        </div>
        <div className="doc-topbar-actions">
          <button
            className="secondary"
            onClick={() =>
              void (async () => {
                if (saveState === "dirty") await save();
                await downloadTemplate(detail.id, `${title || "template"}.docx`);
              })().catch((e) => setError(err(e)))
            }
          >
            <Icon name="download" size={16} /> Descarcă .docx
          </button>
          {canWrite && (
            <button
              onClick={() => void save()}
              disabled={saveState === "saving" || saveState === "saved"}
              title="Ctrl+S"
            >
              <Icon name="save" size={16} /> Salvează
            </button>
          )}
        </div>
      </header>
      {error && (
        <p role="alert" className="doc-alert">
          {error}
          <button className="text-action" onClick={() => void save()}>
            Reîncearcă
          </button>
        </p>
      )}
      {canWrite && editor && <Toolbar editor={editor} />}
      <div className="doc-body">
        <div className="doc-canvas">
          <div className="doc-page">
            <EditorContent editor={editor} />
          </div>
          {editor && <StatusBar editor={editor} />}
        </div>
        <VariablesSidebar
          editor={editor}
          catalog={catalog}
          canWrite={canWrite}
          onNavigateToCompany={onNavigateToCompany}
        />
      </div>
    </section>
  );
}

function SaveBadge({
  state,
  savedAt,
  canWrite,
}: {
  state: SaveState;
  savedAt: Date | null;
  canWrite: boolean;
}) {
  if (!canWrite) return <span className="doc-badge">Doar citire</span>;
  const time = savedAt?.toLocaleTimeString("ro-RO", { hour: "2-digit", minute: "2-digit" });
  const text =
    state === "saving"
      ? "Se salvează…"
      : state === "dirty"
        ? "Modificări nesalvate"
        : state === "error"
          ? "Salvare eșuată"
          : time
            ? `Salvat la ${time}`
            : "Toate modificările sunt salvate";
  return <span className={`doc-badge is-${state}`}>{text}</span>;
}

function Toolbar({ editor }: { editor: Editor }) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      h1: e.isActive("heading", { level: 1 }),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      left: e.isActive({ textAlign: "left" }),
      center: e.isActive({ textAlign: "center" }),
      right: e.isActive({ textAlign: "right" }),
      justify: e.isActive({ textAlign: "justify" }),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();
  const style = s.h1 ? "h1" : s.h2 ? "h2" : s.h3 ? "h3" : "p";
  const Btn = ({
    icon,
    active,
    title,
    onClick,
    disabled,
  }: {
    icon: string;
    active?: boolean;
    title: string;
    onClick: () => void;
    disabled?: boolean;
  }) => (
    <button
      type="button"
      className={`doc-tool${active ? " is-active" : ""}`}
      title={title}
      aria-label={title}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      <Icon name={icon} size={17} />
    </button>
  );
  return (
    <div className="doc-toolbar" role="toolbar" aria-label="Formatare">
      <Btn icon="undo" title="Anulează (Ctrl+Z)" disabled={!s.canUndo} onClick={() => chain().undo().run()} />
      <Btn icon="redo" title="Refă (Ctrl+Y)" disabled={!s.canRedo} onClick={() => chain().redo().run()} />
      <span className="doc-sep" />
      <select
        className="doc-style-select"
        value={style}
        aria-label="Stil paragraf"
        onChange={(e) => {
          const v = e.target.value;
          if (v === "p") chain().setParagraph().run();
          else chain().setHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 }).run();
        }}
      >
        <option value="p">Text normal</option>
        <option value="h1">Titlu 1</option>
        <option value="h2">Titlu 2</option>
        <option value="h3">Titlu 3</option>
      </select>
      <span className="doc-sep" />
      <Btn icon="bold" title="Îngroșat (Ctrl+B)" active={s.bold} onClick={() => chain().toggleBold().run()} />
      <Btn icon="italic" title="Cursiv (Ctrl+I)" active={s.italic} onClick={() => chain().toggleItalic().run()} />
      <Btn icon="underline" title="Subliniat (Ctrl+U)" active={s.underline} onClick={() => chain().toggleUnderline().run()} />
      <Btn icon="strike" title="Tăiat" active={s.strike} onClick={() => chain().toggleStrike().run()} />
      <span className="doc-sep" />
      <Btn icon="alignLeft" title="Aliniere stânga" active={s.left} onClick={() => chain().setTextAlign("left").run()} />
      <Btn icon="alignCenter" title="Centrat" active={s.center} onClick={() => chain().setTextAlign("center").run()} />
      <Btn icon="alignRight" title="Aliniere dreapta" active={s.right} onClick={() => chain().setTextAlign("right").run()} />
      <Btn icon="alignJustify" title="Justificat" active={s.justify} onClick={() => chain().setTextAlign("justify").run()} />
      <span className="doc-sep" />
      <Btn icon="bullet" title="Listă cu puncte" active={s.bullet} onClick={() => chain().toggleBulletList().run()} />
      <Btn icon="ordered" title="Listă numerotată" active={s.ordered} onClick={() => chain().toggleOrderedList().run()} />
      <Btn icon="quote" title="Citat" active={s.quote} onClick={() => chain().toggleBlockquote().run()} />
      <Btn icon="rule" title="Linie orizontală" onClick={() => chain().setHorizontalRule().run()} />
      <span className="doc-sep" />
      <Btn icon="clear" title="Șterge formatarea" onClick={() => chain().unsetAllMarks().clearNodes().run()} />
    </div>
  );
}

function StatusBar({ editor }: { editor: Editor }) {
  const { words, chars } = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      words: e.storage.characterCount.words() as number,
      chars: e.storage.characterCount.characters() as number,
    }),
  });
  return (
    <footer className="doc-status">
      {words} cuvinte · {chars} caractere
    </footer>
  );
}

function VariablesSidebar({
  editor,
  catalog,
  canWrite,
  onNavigateToCompany,
}: {
  editor: Editor | null;
  catalog: TemplateVariable[];
  canWrite: boolean;
  onNavigateToCompany?: () => void;
}) {
  const [tab, setTab] = useState<"all" | "used">("all");
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const used = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const counts: Record<string, number> = {};
      e?.state.doc.descendants((node) => {
        if (node.type.name === "variable") {
          const key = String(node.attrs.key);
          counts[key] = (counts[key] || 0) + 1;
        }
      });
      return counts;
    },
  }) ?? {};

  const known = useMemo(() => new Set(catalog.map((v) => v.key)), [catalog]);
  const q = search.trim().toLowerCase();
  const filtered = catalog.filter(
    (v) =>
      !q ||
      v.key.toLowerCase().includes(q) ||
      v.label.toLowerCase().includes(q) ||
      v.group.toLowerCase().includes(q),
  );
  const groups = filtered.reduce<Record<string, TemplateVariable[]>>((acc, v) => {
    (acc[v.group] ||= []).push(v);
    return acc;
  }, {});
  const usedKeys = Object.keys(used).sort();

  function insert(key: string) {
    if (!editor || !canWrite) return;
    editor.chain().focus().insertVariable(key).run();
  }

  function locate(key: string) {
    if (!editor) return;
    let target = -1;
    editor.state.doc.descendants((node, pos) => {
      if (target < 0 && node.type.name === "variable" && node.attrs.key === key) target = pos;
    });
    if (target >= 0) editor.chain().focus().setNodeSelection(target).scrollIntoView().run();
  }

  return (
    <aside className="doc-sidebar">
      <div className="doc-sidebar-head">
        <h3>Variabile</h3>
        <p>{canWrite ? "Click sau trage în document." : "Variabile disponibile."}</p>
        <div className="doc-seg">
          <button className={tab === "all" ? "is-active" : ""} onClick={() => setTab("all")}>
            Toate
          </button>
          <button className={tab === "used" ? "is-active" : ""} onClick={() => setTab("used")}>
            În document <b>{usedKeys.length}</b>
          </button>
        </div>
        {tab === "all" && (
          <label className="doc-search">
            <Icon name="search" size={16} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Caută variabilă…"
              aria-label="Caută variabilă"
            />
          </label>
        )}
      </div>
      <div className="doc-sidebar-list">
        {tab === "all" &&
          Object.entries(groups).map(([group, items]) => (
            <section key={group} className="doc-group">
              <div className="doc-group-row">
                <button
                  className="doc-group-head"
                  onClick={() => setCollapsed((c) => ({ ...c, [group]: !c[group] }))}
                  aria-expanded={!collapsed[group]}
                >
                  <span className={collapsed[group] ? "" : "is-open"}>
                    <Icon name="chevron" size={14} />
                  </span>
                  {group}
                  <small>{items.length}</small>
                </button>
                {group === "Companie" && onNavigateToCompany && (
                  <button
                    type="button"
                    className="doc-icon-btn is-small"
                    title="Editează datele firmei"
                    aria-label="Editează datele firmei"
                    onClick={onNavigateToCompany}
                  >
                    <Icon name="settings" size={15} />
                  </button>
                )}
              </div>
              {!collapsed[group] &&
                items.map((item) => (
                  <button
                    key={item.key}
                    className="doc-var"
                    disabled={!canWrite}
                    draggable={canWrite}
                    onDragStart={(e) => {
                      e.dataTransfer.setData(VARIABLE_MIME, item.key);
                      e.dataTransfer.setData("text/plain", `{{${item.key}}}`);
                    }}
                    onClick={() => insert(item.key)}
                    title={`Inserează {{${item.key}}}`}
                  >
                    <span>
                      <strong>{item.label}</strong>
                      <code>{item.key}</code>
                    </span>
                    {used[item.key] ? <em>{used[item.key]}×</em> : <i><Icon name="plus" size={14} /></i>}
                  </button>
                ))}
            </section>
          ))}
        {tab === "all" && !filtered.length && <p className="doc-muted">Nicio variabilă găsită.</p>}
        {tab === "used" &&
          (usedKeys.length ? (
            usedKeys.map((key) => (
              <button
                key={key}
                className={`doc-var${known.has(key) ? "" : " is-unknown"}`}
                onClick={() => locate(key)}
                title="Găsește în document"
              >
                <span>
                  <strong>{catalog.find((v) => v.key === key)?.label || "Variabilă necunoscută"}</strong>
                  <code>{key}</code>
                </span>
                <em>{used[key]}×</em>
              </button>
            ))
          ) : (
            <p className="doc-muted">Documentul nu conține încă variabile.</p>
          ))}
      </div>
    </aside>
  );
}
