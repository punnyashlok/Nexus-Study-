import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileUp,
  Orbit,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useAcademic } from '@/src/context/AcademicContext';
import type { Note, NoteKind } from '@/src/types/academic';

const NOTE_KINDS: Array<{ id: NoteKind; label: string }> = [
  { id: 'note', label: 'Markdown Note' },
  { id: 'revision_note', label: 'Revision Note' },
  { id: 'journal', label: 'Study Journal' },
  { id: 'doubt', label: 'Doubt / Question' },
  { id: 'bookmark', label: 'Reference Link' },
];

const MarkdownPreview: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split('\n');
  return (
    <div className="space-y-2 text-[13px] text-zinc-300 leading-relaxed">
      {lines.map((line, idx) => {
        if (line.startsWith('## ')) {
          return (
            <h4 key={idx} className="text-sm font-semibold text-white pt-2">
              {line.slice(3)}
            </h4>
          );
        }
        if (line.startsWith('# ')) {
          return (
            <h3 key={idx} className="text-base font-semibold text-white pt-2">
              {line.slice(2)}
            </h3>
          );
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
          return (
            <div key={idx} className="pl-3">
              · {renderInlineMarkdown(line.slice(2))}
            </div>
          );
        }
        if (!line.trim()) return <div key={idx} className="h-1" />;
        return <p key={idx}>{renderInlineMarkdown(line)}</p>;
      })}
    </div>
  );
};

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={i}
          className="px-1.5 py-0.5 rounded bg-white/[0.06] font-mono text-[11px] text-zinc-100"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const LearningLibraryView: React.FC = () => {
  const {
    subjects,
    topics,
    notes,
    createNote,
    updateNote,
    deleteNote,
    setSelectedTopicId,
    setActiveSection,
  } = useAcademic();

  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<NoteKind | 'all'>('all');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(notes[0]?.id || null);
  const [editMode, setEditMode] = useState(false);

  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [kind, setKind] = useState<NoteKind>('note');
  const [topicId, setTopicId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentDataUrl, setAttachmentDataUrl] = useState('');

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (kindFilter !== 'all' && n.kind !== kindFilter) return false;
      if (
        q &&
        !n.title.toLowerCase().includes(q) &&
        !n.content.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [notes, kindFilter, search]);

  const activeNote: Note | null = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) || filteredNotes[0] || null,
    [notes, selectedNoteId, filteredNotes],
  );

  const topicMap = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);

  const handleAttachFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.size > 1_500_000) return;
    const reader = new FileReader();
    reader.onload = () => {
      setAttachmentName(file.name);
      setAttachmentDataUrl(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleExportMarkdown = () => {
    const md = notes
      .map((n) => {
        const top = n.topicId ? topicMap.get(n.topicId)?.title : '';
        return `# ${n.title}\nType: ${n.kind}${top ? ` | Topic: ${top}` : ''}\nUpdated: ${n.updatedAt}\n\n${n.content}\n\n---\n`;
      })
      .join('\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexus-study-notes-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto px-6 lg:px-10 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-white">Learning Library</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Topic-linked Markdown notes, study journals, doubt tracking, and file attachments.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportMarkdown}
              disabled={notes.length === 0}
              className="px-3 py-2 rounded-md border border-white/[0.08] hover:bg-white/[0.04] disabled:opacity-40 text-xs text-zinc-200 flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Markdown</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCreating(true);
                setEditMode(false);
              }}
              className="px-3.5 py-2 rounded-md bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950 flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Entry</span>
            </button>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.06] pb-3">
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <button
              type="button"
              onClick={() => setKindFilter('all')}
              className={`pb-1 transition-colors ${
                kindFilter === 'all'
                  ? 'text-white font-medium border-b border-white'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              All ({notes.length})
            </button>
            {NOTE_KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setKindFilter(k.id)}
                className={`pb-1 whitespace-nowrap transition-colors ${
                  kindFilter === k.id
                    ? 'text-white font-medium border-b border-white'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {k.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes..."
              className="w-full pl-8 pr-3 py-1.5 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
            />
          </div>
        </div>

        {/* Split-Pane Editorial Reader */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Note Index */}
          <div className="divide-y divide-white/[0.05] max-h-[600px] overflow-y-auto pr-2">
            {filteredNotes.length === 0 ? (
              <div className="py-12 text-center text-xs text-zinc-500">
                No matching entries in your Learning Library.
              </div>
            ) : (
              filteredNotes.map((n) => {
                const selected = !creating && activeNote?.id === n.id;
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setCreating(false);
                      setEditMode(false);
                      setSelectedNoteId(n.id);
                    }}
                    className={`w-full px-3 py-3 text-left transition-colors rounded-md ${
                      selected ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-white truncate">{n.title}</span>
                      {n.kind === 'doubt' && (
                        <span
                          className={`text-[10px] font-mono shrink-0 ${
                            n.resolved ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        >
                          {n.resolved ? 'Resolved' : 'Open'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-zinc-500 mt-1 truncate">
                      {n.kind.replace('_', ' ')} ·{' '}
                      {n.topicId ? topicMap.get(n.topicId)?.title : 'General'} ·{' '}
                      {n.updatedAt.slice(0, 10)}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Reader / Composer */}
          <div className="lg:col-span-2 lg:border-l lg:border-white/[0.06] lg:pl-8">
            {creating ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                  <h2 className="text-sm font-semibold text-white">New Library Entry</h2>
                  <button
                    type="button"
                    onClick={() => setCreating(false)}
                    className="text-xs text-zinc-500 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Entry title..."
                  className="w-full px-3.5 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
                />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as NoteKind)}
                    className="px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                  >
                    {NOTE_KINDS.map((k) => (
                      <option key={k.id} value={k.id} className="bg-[#111114]">
                        {k.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={subjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    className="px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                  >
                    <option value="" className="bg-[#111114]">Optional Subject</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id} className="bg-[#111114]">
                        {s.code} · {s.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={topicId}
                    onChange={(e) => {
                      const tid = e.target.value;
                      setTopicId(tid);
                      const t = topicMap.get(tid);
                      if (t) setSubjectId(t.subjectId);
                    }}
                    className="px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-zinc-200 focus:outline-none"
                  >
                    <option value="" className="bg-[#111114]">Link to Topic (optional)</option>
                    {topics.map((t) => (
                      <option key={t.id} value={t.id} className="bg-[#111114]">
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="url"
                  value={referenceUrl}
                  onChange={(e) => setReferenceUrl(e.target.value)}
                  placeholder="Reference URL (https://...)"
                  className="w-full px-3.5 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
                />

                <textarea
                  rows={10}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write Markdown notes (# Heading, **bold**, `code`, - bullets)..."
                  className="w-full p-3.5 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:border-white/25"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-xs text-zinc-300 cursor-pointer transition-colors">
                    <FileUp className="w-3.5 h-3.5 text-zinc-400" />
                    <span>{attachmentName || 'Attach file (<= 1.5 MB)'}</span>
                    <input type="file" onChange={handleAttachFile} className="hidden" />
                  </label>

                  <button
                    type="button"
                    onClick={async () => {
                      if (!title.trim()) return;
                      const newId = await createNote({
                        title: title.trim(),
                        content,
                        kind,
                        topicId: topicId || null,
                        subjectId: subjectId || null,
                        referenceUrl: referenceUrl.trim(),
                        attachmentName,
                        attachmentDataUrl,
                        resolved: kind !== 'doubt',
                      });
                      setSelectedNoteId(newId);
                      setTitle('');
                      setContent('');
                      setReferenceUrl('');
                      setAttachmentName('');
                      setAttachmentDataUrl('');
                      setCreating(false);
                    }}
                    className="px-5 py-2 rounded-md bg-zinc-100 hover:bg-white text-xs font-semibold text-zinc-950 transition-colors"
                  >
                    Save Entry
                  </button>
                </div>
              </div>
            ) : activeNote ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] pb-4">
                  <div>
                    <div className="text-[11px] font-mono text-zinc-500">
                      {activeNote.kind.replace('_', ' ')} ·{' '}
                      {activeNote.subjectId
                        ? subjectMap.get(activeNote.subjectId)?.name
                        : 'General'}
                    </div>
                    <h2 className="text-lg font-semibold text-white mt-0.5">
                      {activeNote.title}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    {activeNote.topicId && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTopicId(activeNote.topicId);
                          setActiveSection('universe');
                        }}
                        className="px-2.5 py-1.5 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-[11px] text-zinc-200 flex items-center gap-1 transition-colors"
                      >
                        <Orbit className="w-3 h-3" />
                        <span>Open Node</span>
                      </button>
                    )}
                    {activeNote.kind === 'doubt' && (
                      <button
                        type="button"
                        onClick={() =>
                          updateNote(activeNote.id, { resolved: !activeNote.resolved })
                        }
                        className={`px-2.5 py-1.5 rounded-md border text-[11px] flex items-center gap-1 transition-colors ${
                          activeNote.resolved
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                            : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{activeNote.resolved ? 'Resolved' : 'Mark Resolved'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditMode((e) => !e)}
                      className="px-2.5 py-1.5 rounded-md border border-white/[0.08] hover:bg-white/[0.04] text-[11px] text-zinc-200 transition-colors"
                    >
                      {editMode ? 'Preview' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNote(activeNote.id)}
                      className="p-1.5 text-zinc-600 hover:text-rose-400 transition-colors"
                      title="Delete entry"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {activeNote.referenceUrl && isSafeHttpUrl(activeNote.referenceUrl) && (
                  <a
                    href={activeNote.referenceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-zinc-300 hover:text-white underline underline-offset-4"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{activeNote.referenceUrl}</span>
                  </a>
                )}

                {activeNote.attachmentDataUrl && (
                  <div className="px-3 py-2 rounded-md bg-white/[0.03] border border-white/[0.08] flex items-center justify-between text-xs">
                    <span className="text-zinc-300">{activeNote.attachmentName}</span>
                    <a
                      href={activeNote.attachmentDataUrl}
                      download={activeNote.attachmentName}
                      className="text-zinc-200 hover:text-white underline underline-offset-4"
                    >
                      Download Attachment
                    </a>
                  </div>
                )}

                {editMode ? (
                  <textarea
                    rows={14}
                    value={activeNote.content}
                    onChange={(e) =>
                      updateNote(activeNote.id, { content: e.target.value })
                    }
                    className="w-full p-3.5 rounded-md bg-white/[0.03] border border-white/[0.08] text-xs font-mono text-zinc-200 focus:outline-none focus:border-white/25"
                  />
                ) : (
                  <MarkdownPreview content={activeNote.content} />
                )}
              </div>
            ) : (
              <div className="py-16 text-center text-xs text-zinc-500">
                Select a note or create a new entry in your Personal Learning Library.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
