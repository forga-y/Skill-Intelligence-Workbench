import { useEffect, useState } from 'react';
import { CheckCircle2, Hammer, MessageSquare, Send, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/LanguageContext';
import { apiClient } from '../lib/apiClient';
import type {
  ArtifactDTO,
  ArtifactNoteDTO,
  ArtifactSchemaDTO,
} from '../types/contracts';
import { formatShortTime } from '../utils/formatters';
import { SlideOverDrawer } from './SlideOverDrawer';
import { StatusLabel } from './StatusLabel';

interface ArtifactMonographDrawerProps {
  artifact: ArtifactDTO | null;
  schemas: ArtifactSchemaDTO[];
  onClose: () => void;
  onPublish: (artifactId: string) => Promise<void>;
  onCreateFromArtifact: (artifact: ArtifactDTO) => void;
  onEvaluateArtifact?: (artifact: ArtifactDTO) => Promise<void>;
}

export function ArtifactMonographDrawer({
  artifact,
  schemas,
  onClose,
  onPublish,
  onCreateFromArtifact,
  onEvaluateArtifact,
}: ArtifactMonographDrawerProps) {
  const { locale, t } = useI18n();
  const [tab, setTab] = useState<'readable' | 'schema' | 'provenance'>('readable');
  const [busy, setBusy] = useState(false);

  const [notes, setNotes] = useState<ArtifactNoteDTO[]>([]);
  const [noteAuthor, setNoteAuthor] = useState('Architect');
  const [noteText, setNoteText] = useState('');
  const [postingNote, setPostingNote] = useState(false);

  useEffect(() => {
    if (!artifact) {
      setNotes([]);
      return;
    }
    let active = true;
    void apiClient
      .listArtifactNotes(artifact.id)
      .then(({ notes: loaded }) => {
        if (active) setNotes(loaded);
      })
      .catch(() => {
        if (active) setNotes([]);
      });
    return () => {
      active = false;
    };
  }, [artifact?.id]);

  if (!artifact) return null;

  const matchedSchema = schemas.find((s) => s.artifactType === artifact.type) ?? null;

  const content = artifact.content ?? {};
  const facts = Array.isArray(content.facts) ? (content.facts as string[]) : [];
  const inferences = Array.isArray(content.inferredConclusions)
    ? (content.inferredConclusions as string[])
    : [];
  const uncertainties = Array.isArray(content.uncertainties)
    ? (content.uncertainties as string[])
    : [];
  const capabilities = Array.isArray(content.capabilities)
    ? (content.capabilities as Array<Record<string, unknown>>)
    : [];
  const checks = Array.isArray(content.checks)
    ? (content.checks as Array<Record<string, unknown>>)
    : [];
  const recommendations = Array.isArray(content.recommendations)
    ? (content.recommendations as string[])
    : [];
  const dimensions = Array.isArray(content.dimensions)
    ? (content.dimensions as Array<Record<string, unknown>>)
    : [];
  const skillMarkdown =
    typeof content.skillMarkdown === 'string' ? content.skillMarkdown : null;

  const handlePublish = async () => {
    setBusy(true);
    try {
      await onPublish(artifact.id);
    } finally {
      setBusy(false);
    }
  };

  const handlePostNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setPostingNote(true);
    try {
      const { notes: updated } = await apiClient.addArtifactNote(artifact.id, {
        author: noteAuthor.trim() || 'Architect',
        content: noteText.trim(),
      });
      setNotes(updated);
      setNoteText('');
    } finally {
      setPostingNote(false);
    }
  };

  return (
    <SlideOverDrawer
      open={Boolean(artifact)}
      onClose={onClose}
      eyebrow={`${artifact.type} · v${artifact.version} · Schema v${artifact.schemaVersion}`}
      title={artifact.name}
      subtitle={artifact.summary}
      headerRight={<StatusLabel status={artifact.lifecycleStatus} />}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-5 border-b border-slate-900/[0.07]">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={() => setTab('readable')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-fast whitespace-nowrap ${
              tab === 'readable'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.archive.drawerTabReadable}
          </button>
          <button
            type="button"
            onClick={() => setTab('schema')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-fast whitespace-nowrap ${
              tab === 'schema'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.archive.drawerTabSchema}
          </button>
          <button
            type="button"
            onClick={() => setTab('provenance')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-fast whitespace-nowrap ${
              tab === 'provenance'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.archive.drawerTabProvenance}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {artifact.lifecycleStatus !== 'PUBLISHED' && (
            <button
              type="button"
              disabled={busy}
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-fast whitespace-nowrap disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{t.actions.publishForReuse}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onCreateFromArtifact(artifact);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-900/[0.07] rounded-md hover:bg-slate-50 transition-fast whitespace-nowrap"
          >
            <Hammer className="w-3.5 h-3.5" />
            <span>{t.actions.createFromArtifact}</span>
          </button>
          {artifact.type === 'SkillPackage' && onEvaluateArtifact && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onEvaluateArtifact(artifact)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-900/[0.07] rounded-md hover:bg-slate-50 transition-fast whitespace-nowrap disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{t.actions.runValidation}</span>
            </button>
          )}
        </div>
      </div>

      {tab === 'readable' && (
        <div className="space-y-6">
          {facts.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                {t.archive.factsHeading}
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-800 leading-relaxed">
                {facts.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-slate-400 font-mono text-xs mt-1">·</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {inferences.length > 0 && (
            <section className="pt-5 border-t border-slate-900/[0.07]">
              <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                {t.archive.inferencesHeading}
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-700 leading-relaxed">
                {inferences.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-slate-400 font-mono text-xs mt-1">·</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {capabilities.length > 0 && (
            <section className="pt-5 border-t border-slate-900/[0.07]">
              <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                {t.archive.capabilitiesHeading}
              </h3>
              <div className="divide-y divide-slate-900/[0.06] border border-slate-900/[0.07] rounded-md">
                {capabilities.map((cap, idx) => (
                  <div key={idx} className="p-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-xs font-medium text-slate-900">
                        {String(cap.capabilityId ?? '')}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {String(cap.suggestedExecutorType ?? '')}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                      {String(cap.purpose ?? '')}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {checks.length > 0 && (
            <section className="pt-5 border-t border-slate-900/[0.07]">
              <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                {t.archive.checksHeading}
              </h3>
              <div className="divide-y divide-slate-900/[0.06] border border-slate-900/[0.07] rounded-md">
                {checks.map((chk, idx) => (
                  <div key={idx} className="px-4 py-3 flex items-start justify-between gap-4">
                    <div>
                      <div className="text-sm font-medium text-slate-900">
                        {String(chk.label ?? chk.id ?? '')}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {String(chk.detail ?? '')}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-mono font-medium shrink-0 ${
                        chk.passed ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {chk.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {dimensions.length > 0 && (
            <section className="pt-5 border-t border-slate-900/[0.07]">
              <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                {String(content.summary ?? 'Matrix')}
              </h3>
              <div className="space-y-3">
                {dimensions.map((dim, idx) => (
                  <div key={idx} className="border border-slate-900/[0.07] rounded-md p-3.5">
                    <div className="text-sm font-semibold text-slate-900 mb-1.5">
                      {String(dim.dimension ?? '')}
                    </div>
                    <div className="space-y-1">
                      {Array.isArray(dim.findings) &&
                        (dim.findings as Array<Record<string, unknown>>).map((f, fIdx) => (
                          <div key={fIdx} className="text-xs text-slate-600">
                            <span className="font-semibold text-slate-900">
                              {String(f.subjectName ?? '')}:{' '}
                            </span>
                            <span>{String(f.assessment ?? '')}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {recommendations.length > 0 && (
            <section className="pt-5 border-t border-slate-900/[0.07]">
              <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                {t.archive.recommendationsHeading}
              </h3>
              <ul className="space-y-1.5 text-sm text-slate-800 leading-relaxed">
                {recommendations.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-[#2563EB] font-mono text-xs mt-1">→</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {uncertainties.length > 0 && (
            <section className="pt-5 border-t border-slate-900/[0.07]">
              <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
                {t.archive.uncertaintiesHeading}
              </h3>
              <ul className="space-y-1 text-sm text-slate-600">
                {uncertainties.map((item, i) => (
                  <li key={i}>· {item}</li>
                ))}
              </ul>
            </section>
          )}

          {skillMarkdown && (
            <section className="pt-5 border-t border-slate-900/[0.07]">
              <h3 className="text-xs font-semibold text-slate-500 mb-2.5">SKILL.md</h3>
              <pre className="p-4 bg-slate-50 border border-slate-900/[0.07] text-slate-900 text-xs font-mono rounded-md overflow-x-auto leading-relaxed">
                {skillMarkdown}
              </pre>
            </section>
          )}

          {facts.length === 0 &&
            inferences.length === 0 &&
            capabilities.length === 0 &&
            checks.length === 0 &&
            dimensions.length === 0 &&
            !skillMarkdown && (
              <pre className="p-4 bg-slate-50 border border-slate-900/[0.07] text-slate-900 text-xs font-mono rounded-md overflow-x-auto leading-relaxed">
                {JSON.stringify(content, null, 2)}
              </pre>
            )}

          {/* Post-Research Review Discussion Panel */}
          <section className="pt-6 border-t border-slate-900/[0.07] space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
              <h3 className="text-xs font-semibold text-slate-700">
                {t.archive.notesTitle} ({notes.length})
              </h3>
            </div>

            {notes.length === 0 ? (
              <p className="text-xs text-slate-500 p-3.5 bg-slate-50 border border-slate-900/[0.07] rounded-md">
                {t.archive.notesEmpty}
              </p>
            ) : (
              <div className="divide-y divide-slate-900/[0.06] border border-slate-900/[0.07] rounded-md">
                {notes.map((n) => (
                  <div key={n.noteId} className="p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                      <span className="font-semibold text-slate-800">{n.author}</span>
                      <span className="tabular-nums">{formatShortTime(n.createdAt)}</span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {n.content}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handlePostNote} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  value={noteAuthor}
                  onChange={(e) => setNoteAuthor(e.target.value)}
                  placeholder={t.archive.noteAuthorPlaceholder}
                  className="px-3 py-1.5 text-xs border border-slate-900/[0.07] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
                <input
                  type="text"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder={t.archive.notePlaceholder}
                  className="sm:col-span-3 px-3 py-1.5 text-xs border border-slate-900/[0.07] rounded-md focus:outline-none focus:border-[#2563EB]"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={postingNote || !noteText.trim()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-fast whitespace-nowrap disabled:opacity-50"
                >
                  <Send className="w-3 h-3" />
                  <span>{t.actions.addNote}</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {tab === 'schema' && (
        <div className="space-y-6">
          <section className="p-4 bg-slate-50 border border-slate-900/[0.07] rounded-md space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-800">
                {matchedSchema
                  ? locale === 'zh'
                    ? matchedSchema.titleZh
                    : matchedSchema.title
                  : t.archive.schemaTitle}
              </h3>
              <span className="text-xs font-mono text-emerald-700 font-medium">
                {t.archive.schemaValidatedBadge} · v
                {matchedSchema?.schemaVersion ?? artifact.schemaVersion}
              </span>
            </div>
            {matchedSchema && (
              <p className="text-xs text-slate-600 leading-relaxed">
                {locale === 'zh' ? matchedSchema.descriptionZh : matchedSchema.description}
              </p>
            )}
          </section>

          {matchedSchema ? (
            <>
              <section>
                <h4 className="text-xs font-semibold text-slate-500 mb-2">
                  {t.archive.schemaRequiredLabel}
                </h4>
                <div className="text-xs font-mono text-slate-800 p-3 bg-white border border-slate-900/[0.07] rounded-md">
                  {matchedSchema.requiredFields.join(' · ')}
                </div>
              </section>

              <section>
                <h4 className="text-xs font-semibold text-slate-500 mb-2">
                  {t.archive.schemaPropertiesTitle}
                </h4>
                <div className="divide-y divide-slate-900/[0.06] border border-slate-900/[0.07] rounded-md overflow-hidden">
                  {Object.entries(matchedSchema.properties).map(([field, prop]) => (
                    <div
                      key={field}
                      className="px-4 py-3 flex items-start justify-between gap-4 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-semibold text-slate-900">
                          {field}
                          {matchedSchema.requiredFields.includes(field) ? ' *' : ''}
                        </div>
                        <p className="text-slate-600 mt-0.5">{prop.description}</p>
                      </div>
                      <span className="font-mono text-slate-500 shrink-0">
                        {prop.itemType ? `${prop.type}<${prop.itemType}>` : prop.type}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </>
          ) : (
            <pre className="p-4 bg-slate-50 border border-slate-900/[0.07] text-slate-900 text-xs font-mono rounded-md overflow-x-auto leading-relaxed">
              {JSON.stringify(Object.keys(artifact.content), null, 2)}
            </pre>
          )}
        </div>
      )}

      {tab === 'provenance' && (
        <div className="space-y-6">
          <section>
            <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
              {t.archive.provenanceTitle}
            </h3>
            <dl className="grid grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-900/[0.07] rounded-md text-xs">
              <div>
                <dt className="text-slate-500">Artifact ID</dt>
                <dd className="font-mono text-slate-900 mt-1">{artifact.id}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Capability</dt>
                <dd className="font-mono text-slate-900 mt-1">
                  {artifact.capabilityId ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Source / Executor</dt>
                <dd className="font-mono text-slate-900 mt-1 truncate">
                  {artifact.sourceRef}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Producer Task</dt>
                <dd className="font-mono text-slate-900 mt-1">
                  {artifact.producerTaskId ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Workflow Run</dt>
                <dd className="font-mono text-slate-900 mt-1">
                  {artifact.producerRunId ?? '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">SHA-256 Checksum</dt>
                <dd className="font-mono text-slate-900 mt-1">{artifact.checksum}</dd>
              </div>
            </dl>
          </section>

          <section>
            <h3 className="text-xs font-semibold text-slate-500 mb-2.5">
              {t.archive.rawPayloadTitle}
            </h3>
            <pre className="p-4 bg-slate-50 border border-slate-900/[0.07] text-slate-900 text-xs font-mono rounded-md overflow-x-auto leading-relaxed">
              {JSON.stringify(artifact.content, null, 2)}
            </pre>
          </section>
        </div>
      )}
    </SlideOverDrawer>
  );
}
