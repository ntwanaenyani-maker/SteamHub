import React, { useEffect, useState } from 'react';
import {
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  CustomFormConfig,
  CustomPageBlock,
  CustomPageConfig,
  FormFieldConfig,
  FormFieldType,
  FormSubmissionRecord,
  PlatformSettings,
  RoleKey,
} from '../types/steamhub';
import { ROLE_LABELS } from '../utils/rbac';
import { downloadCsvFile, formatRelativeTime } from '../utils/storage';
import { getAuthHeaders } from '../lib/authHeaders';

interface AdminPagesFormsTabProps {
  draft: PlatformSettings;
  formSubmissions: FormSubmissionRecord[];
  hasServerAuth: boolean;
  onCommit: (next: PlatformSettings, auditLabel: string) => void;
  onOpenPage: (pageId: string) => void;
  onOpenForms: () => void;
}

const ROLE_KEYS = Object.keys(ROLE_LABELS) as RoleKey[];

export const AdminPagesFormsTab: React.FC<AdminPagesFormsTabProps> = ({
  draft,
  formSubmissions,
  hasServerAuth,
  onCommit,
  onOpenPage,
  onOpenForms,
}) => {
  const [subTab, setSubTab] = useState<'pages' | 'forms' | 'responses'>('pages');
  const [serverSubs, setServerSubs] = useState<FormSubmissionRecord[]>([]);

  // New custom page state
  const [pgTitle, setPgTitle] = useState('');
  const [pgSubtitle, setPgSubtitle] = useState('');
  const [pgHeroBody, setPgHeroBody] = useState('');
  const [pgAttachFormId, setPgAttachFormId] = useState('');
  const [pgInSidebar, setPgInSidebar] = useState(true);

  // Add block inside existing page
  const [blockTargetPageId, setBlockTargetPageId] = useState<string>(draft.customPages[0]?.id || '');
  const [blkKind, setBlkKind] = useState<CustomPageBlock['kind']>('text');
  const [blkTitle, setBlkTitle] = useState('');
  const [blkBody, setBlkBody] = useState('');
  const [blkFormId, setBlkFormId] = useState<string>(draft.customForms[0]?.id || '');

  // New form state
  const [fmTitle, setFmTitle] = useState('');
  const [fmDesc, setFmDesc] = useState('');
  const [fmSubmitLabel, setFmSubmitLabel] = useState('Submit form');
  const [fmWhatsApp, setFmWhatsApp] = useState(false);

  // Add field to form
  const [fieldTargetFormId, setFieldTargetFormId] = useState<string>(draft.customForms[0]?.id || '');
  const [fldLabel, setFldLabel] = useState('');
  const [fldType, setFldType] = useState<FormFieldType>('text');
  const [fldRequired, setFldRequired] = useState(true);
  const [fldOptions, setFldOptions] = useState('Option 1, Option 2');

  useEffect(() => {
    if (!hasServerAuth || subTab !== 'responses') return;
    let cancelled = false;
    getAuthHeaders()
      .then((headers) =>
        fetch('/api/forms/submissions', { headers, credentials: 'same-origin' })
      )
      .then(async (resp) => {
        if (!resp.ok || cancelled) return;
        const payload = await resp.json().catch(() => null);
        if (Array.isArray(payload?.submissions) && !cancelled) {
          setServerSubs(payload.submissions as FormSubmissionRecord[]);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hasServerAuth, subTab]);

  const combinedSubmissions = (() => {
    const byId = new Map<string, FormSubmissionRecord>();
    for (const s of [...serverSubs, ...formSubmissions]) {
      if (!byId.has(s.id)) byId.set(s.id, s);
    }
    return [...byId.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  })();

  const handleCreatePage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pgTitle.trim()) return;
    const id = `page-${Date.now().toString(36)}`;
    const slug =
      pgTitle
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40) || id;
    const blocks: CustomPageBlock[] = [
      {
        id: `blk-${Date.now().toString(36)}-1`,
        kind: 'hero',
        title: pgTitle.trim(),
        body: pgHeroBody.trim() || pgSubtitle.trim() || 'Published campus information page.',
      },
    ];
    if (pgAttachFormId) {
      const formObj = draft.customForms.find((f) => f.id === pgAttachFormId);
      blocks.push({
        id: `blk-${Date.now().toString(36)}-2`,
        kind: 'form',
        title: formObj?.title || 'Registration Form',
        body: formObj?.description || '',
        formId: pgAttachFormId,
      });
    }
    const page: CustomPageConfig = {
      id,
      slug,
      title: pgTitle.trim(),
      subtitle: pgSubtitle.trim() || 'Published inside SteamHub',
      navLabel: pgTitle.trim().slice(0, 24),
      published: true,
      showInSidebar: pgInSidebar,
      allowedRoles: 'all',
      blocks,
      updatedAt: new Date().toISOString(),
    };
    onCommit(
      { ...draft, customPages: [page, ...draft.customPages] },
      `Created custom page "${page.title}"`
    );
    setBlockTargetPageId(page.id);
    setPgTitle('');
    setPgSubtitle('');
    setPgHeroBody('');
    setPgAttachFormId('');
  };

  const applyRecommendedTemplate = (tpl: 'events' | 'safety') => {
    const id = `page-${tpl}-${Date.now().toString(36)}`;
    const page: CustomPageConfig =
      tpl === 'events'
        ? {
            id,
            slug: `events-${Date.now().toString(36)}`,
            title: '2027 Campus Events & Robotics Hackathons',
            subtitle: 'Upcoming coding showcases, parent open days, and Saturday lab clinics.',
            navLabel: 'Campus Events',
            published: true,
            showInSidebar: true,
            allowedRoles: 'all',
            blocks: [
              {
                id: `${id}-h`,
                kind: 'hero',
                title: 'Term 1 Regional Hackathons',
                body: 'Join educators and learner squads for live robotics challenges across all four campuses.',
                ctaLabel: 'Register a squad',
                ctaTarget: '#section:forms',
              },
              {
                id: `${id}-l`,
                kind: 'links',
                title: 'Quick Resources',
                body: 'Prepare your team before arriving at the campus lab.',
                items: [
                  { label: 'Launch Coding & 3D Circuits', value: '#section:hub' },
                  { label: 'Open Showcase Registration Form', value: '#section:forms' },
                ],
              },
            ],
            updatedAt: new Date().toISOString(),
          }
        : {
            id,
            slug: `safety-${Date.now().toString(36)}`,
            title: 'Student Safety & Privacy Charter',
            subtitle: 'Digital citizenship, capture safeguards, and guardian guidelines.',
            navLabel: 'Safety Charter',
            published: true,
            showInSidebar: true,
            allowedRoles: 'all',
            blocks: [
              {
                id: `${id}-c`,
                kind: 'callout',
                title: 'Protected Video & Workspace Standards',
                body: 'All instructional video material stays stream-only with no local file export and dynamic viewer watermarking.',
              },
              {
                id: `${id}-f`,
                kind: 'faq',
                title: 'Safety Guidelines',
                body: 'Key protections active across desktop, tablet, and mobile browsers.',
                items: [
                  { label: 'Role-scoped AI Assistant', value: 'Answers are strictly limited to features allowed for your account role.' },
                  { label: 'Guardian Controls', value: 'Parents can view linked child progress, tuition ledger, and book teacher meetings.' },
                ],
              },
            ],
            updatedAt: new Date().toISOString(),
          };
    onCommit(
      { ...draft, customPages: [page, ...draft.customPages] },
      `Added template page "${page.title}"`
    );
  };

  const handleAddBlockToPage = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = blockTargetPageId || draft.customPages[0]?.id;
    if (!targetId) return;
    if (blkKind !== 'form' && !blkTitle.trim()) return;
    const block: CustomPageBlock = {
      id: `blk-${Date.now().toString(36)}`,
      kind: blkKind,
      title: blkTitle.trim() || 'Embedded Form',
      body: blkBody.trim(),
      ...(blkKind === 'form' ? { formId: blkFormId || draft.customForms[0]?.id } : {}),
    };
    const nextPages = draft.customPages.map((p) =>
      p.id === targetId ? { ...p, blocks: [...p.blocks, block], updatedAt: new Date().toISOString() } : p
    );
    onCommit({ ...draft, customPages: nextPages }, `Added ${blkKind} block to page`);
    setBlkTitle('');
    setBlkBody('');
  };

  const handleCreateForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fmTitle.trim()) return;
    const id = `form-${Date.now().toString(36)}`;
    const newForm: CustomFormConfig = {
      id,
      title: fmTitle.trim(),
      description: fmDesc.trim() || 'Custom SteamHub intake form.',
      submitLabel: fmSubmitLabel.trim() || 'Submit form',
      successMessage: 'Submission saved! Thank you.',
      published: true,
      sendToWhatsApp: fmWhatsApp,
      fields: [
        {
          id: `fld-${Date.now().toString(36)}-name`,
          label: 'Full Name',
          type: 'text',
          required: true,
          placeholder: 'Your full name',
        },
        {
          id: `fld-${Date.now().toString(36)}-email`,
          label: 'Email Address',
          type: 'email',
          required: true,
          placeholder: 'name@school.org',
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    onCommit(
      { ...draft, customForms: [newForm, ...draft.customForms] },
      `Created custom form "${newForm.title}"`
    );
    setFieldTargetFormId(newForm.id);
    setFmTitle('');
    setFmDesc('');
  };

  const handleAddFieldToForm = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = fieldTargetFormId || draft.customForms[0]?.id;
    if (!targetId || !fldLabel.trim()) return;
    const newField: FormFieldConfig = {
      id: `fld-${Date.now().toString(36)}`,
      label: fldLabel.trim(),
      type: fldType,
      required: fldRequired,
      ...(fldType === 'select'
        ? {
            options: fldOptions
              .split(',')
              .map((o) => o.trim())
              .filter(Boolean),
          }
        : {}),
    };
    const nextForms = draft.customForms.map((f) =>
      f.id === targetId
        ? { ...f, fields: [...f.fields, newField], updatedAt: new Date().toISOString() }
        : f
    );
    onCommit({ ...draft, customForms: nextForms }, `Added field "${newField.label}" to form`);
    setFldLabel('');
  };

  const handleExportCsv = () => {
    const header = ['Submission ID', 'Form', 'Submitted By', 'Role', 'Timestamp', 'Answers'].join(',');
    const rows = combinedSubmissions.map((s) =>
      [
        s.id,
        `"${s.formTitle.replaceAll('"', '""')}"`,
        `"${s.submittedBy.replaceAll('"', '""')}"`,
        s.submittedByRole || '',
        s.createdAt,
        `"${JSON.stringify(s.answers).replaceAll('"', '""')}"`,
      ].join(',')
    );
    downloadCsvFile('steamhub-form-submissions.csv', [header, ...rows].join('\n'));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
          {(
            [
              { id: 'pages', label: `Custom Pages (${draft.customPages.length})`, icon: FileText },
              { id: 'forms', label: `Custom Forms (${draft.customForms.length})`, icon: ClipboardList },
              { id: 'responses', label: `Submissions (${combinedSubmissions.length})`, icon: Download },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onOpenForms}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          Open Forms Portal
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* CUSTOM PAGES SUBTAB */}
      {subTab === 'pages' && (
        <div className="space-y-6">
          {/* Create page + Recommended Templates */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Create custom page
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Build new campus pages with banners, FAQs, resource links, and embedded forms.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => applyRecommendedTemplate('events')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#3B5BDB]" aria-hidden="true" />
                  + Events Template
                </button>
                <button
                  type="button"
                  onClick={() => applyRecommendedTemplate('safety')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#3B5BDB]" aria-hidden="true" />
                  + Safety Charter
                </button>
              </div>
            </div>

            <form onSubmit={handleCreatePage} className="grid sm:grid-cols-2 gap-3">
              <input
                required
                value={pgTitle}
                onChange={(e) => setPgTitle(e.target.value)}
                placeholder="Page title (e.g. Science Fair Guidelines)"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                value={pgSubtitle}
                onChange={(e) => setPgSubtitle(e.target.value)}
                placeholder="Short subtitle"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <textarea
                rows={2}
                value={pgHeroBody}
                onChange={(e) => setPgHeroBody(e.target.value)}
                placeholder="Intro banner paragraph…"
                className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <select
                aria-label="Embed custom form on new page"
                value={pgAttachFormId}
                onChange={(e) => setPgAttachFormId(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="">No embedded form initially</option>
                {draft.customForms.map((f) => (
                  <option key={f.id} value={f.id}>
                    Embed form: {f.title}
                  </option>
                ))}
              </select>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pgInSidebar}
                  onChange={(e) => setPgInSidebar(e.target.checked)}
                  className="w-4 h-4 accent-[#3B5BDB]"
                />
                Show quick link in sidebar navigation
              </label>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  Create custom page
                </button>
              </div>
            </form>
          </section>

          {/* Existing Pages List */}
          <section className="space-y-3">
            {draft.customPages.map((pg) => (
              <article
                key={pg.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      /{pg.slug} · {pg.blocks.length} blocks
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {pg.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{pg.subtitle}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pg.published}
                        onChange={(e) => {
                          const next = draft.customPages.map((item) =>
                            item.id === pg.id ? { ...item, published: e.target.checked } : item
                          );
                          onCommit(
                            { ...draft, customPages: next },
                            `${e.target.checked ? 'Published' : 'Unpublished'} page "${pg.title}"`
                          );
                        }}
                        className="w-4 h-4 accent-[#3B5BDB]"
                      />
                      Published
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pg.showInSidebar}
                        onChange={(e) => {
                          const next = draft.customPages.map((item) =>
                            item.id === pg.id ? { ...item, showInSidebar: e.target.checked } : item
                          );
                          onCommit(
                            { ...draft, customPages: next },
                            `${e.target.checked ? 'Pinned' : 'Unpinned'} "${pg.navLabel}" in sidebar`
                          );
                        }}
                        className="w-4 h-4 accent-[#3B5BDB]"
                      />
                      Sidebar
                    </label>

                    <button
                      type="button"
                      onClick={() => onOpenPage(pg.id)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      View page
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onCommit(
                          { ...draft, customPages: draft.customPages.filter((p) => p.id !== pg.id) },
                          `Deleted custom page "${pg.title}"`
                        );
                      }}
                      aria-label={`Delete page ${pg.title}`}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Role Visibility */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3 text-xs">
                  <span className="font-semibold text-slate-600 dark:text-slate-400">
                    Visible to:
                  </span>
                  <label className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={pg.allowedRoles === 'all'}
                      onChange={(e) => {
                        const next = draft.customPages.map((item) =>
                          item.id === pg.id
                            ? {
                                ...item,
                                allowedRoles: e.target.checked
                                  ? ('all' as const)
                                  : (['learner'] as RoleKey[]),
                              }
                            : item
                        );
                        onCommit({ ...draft, customPages: next }, `Updated visibility for "${pg.title}"`);
                      }}
                    />
                    All Roles
                  </label>
                  {pg.allowedRoles !== 'all' &&
                    ROLE_KEYS.filter((rk) => rk !== 'super_admin' && rk !== 'admin').map((rk) => {
                      const active = Array.isArray(pg.allowedRoles) && pg.allowedRoles.includes(rk);
                      return (
                        <label key={rk} className="inline-flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={(e) => {
                              const current = Array.isArray(pg.allowedRoles) ? pg.allowedRoles : [];
                              const nextRoles: RoleKey[] = e.target.checked
                                ? [...current, rk]
                                : current.filter((r) => r !== rk);
                              const next = draft.customPages.map((item) =>
                                item.id === pg.id
                                  ? {
                                      ...item,
                                      allowedRoles: nextRoles.length
                                        ? nextRoles
                                        : (['learner'] as RoleKey[]),
                                    }
                                  : item
                              );
                              onCommit(
                                { ...draft, customPages: next },
                                `Updated role visibility for "${pg.title}"`
                              );
                            }}
                          />
                          {ROLE_LABELS[rk]}
                        </label>
                      );
                    })}
                </div>
              </article>
            ))}
          </section>

          {/* Add Content Block to Existing Page */}
          {draft.customPages.length > 0 && (
            <form
              onSubmit={handleAddBlockToPage}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Add section block to existing page
              </h3>
              <div className="grid sm:grid-cols-3 gap-3">
                <select
                  aria-label="Target custom page"
                  value={blockTargetPageId || draft.customPages[0]?.id}
                  onChange={(e) => setBlockTargetPageId(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {draft.customPages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="New block type"
                  value={blkKind}
                  onChange={(e) => setBlkKind(e.target.value as CustomPageBlock['kind'])}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="text">Text Section</option>
                  <option value="callout">Notice Callout</option>
                  <option value="hero">Hero Banner</option>
                  <option value="form">Embed Custom Form</option>
                </select>
                {blkKind === 'form' ? (
                  <select
                    aria-label="Form to embed"
                    value={blkFormId || draft.customForms[0]?.id}
                    onChange={(e) => setBlkFormId(e.target.value)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {draft.customForms.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    required
                    value={blkTitle}
                    onChange={(e) => setBlkTitle(e.target.value)}
                    placeholder="Block heading"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                )}
                <textarea
                  rows={2}
                  value={blkBody}
                  onChange={(e) => setBlkBody(e.target.value)}
                  placeholder="Block body description…"
                  className="sm:col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add block
              </button>
            </form>
          )}
        </div>
      )}

      {/* CUSTOM FORMS SUBTAB */}
      {subTab === 'forms' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateForm}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3"
          >
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Create new custom form
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <input
                required
                value={fmTitle}
                onChange={(e) => setFmTitle(e.target.value)}
                placeholder="Form title (e.g. Excursion Consent Form)"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                value={fmSubmitLabel}
                onChange={(e) => setFmSubmitLabel(e.target.value)}
                placeholder="Submit button text"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                value={fmDesc}
                onChange={(e) => setFmDesc(e.target.value)}
                placeholder="Short instructions shown above fields…"
                className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fmWhatsApp}
                  onChange={(e) => setFmWhatsApp(e.target.checked)}
                  className="w-4 h-4 accent-[#3B5BDB]"
                />
                Offer "Send copy via WhatsApp" button after submission
              </label>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Create form
              </button>
            </div>
          </form>

          {/* Forms List */}
          <div className="space-y-3">
            {draft.customForms.map((f) => (
              <article
                key={f.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {f.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{f.description}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={f.published}
                        onChange={(e) => {
                          const next = draft.customForms.map((item) =>
                            item.id === f.id ? { ...item, published: e.target.checked } : item
                          );
                          onCommit(
                            { ...draft, customForms: next },
                            `${e.target.checked ? 'Published' : 'Unpublished'} form "${f.title}"`
                          );
                        }}
                        className="w-4 h-4 accent-[#3B5BDB]"
                      />
                      Published
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        onCommit(
                          { ...draft, customForms: draft.customForms.filter((item) => item.id !== f.id) },
                          `Deleted form "${f.title}"`
                        );
                      }}
                      aria-label={`Delete form ${f.title}`}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {f.fields.map((fld) => (
                    <span
                      key={fld.id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-300"
                    >
                      <strong>{fld.label}</strong>
                      <span className="text-slate-400">· {fld.type}</span>
                      {fld.required && <span className="text-red-500">*</span>}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>

          {draft.customForms.length > 0 && (
            <form
              onSubmit={handleAddFieldToForm}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Add field to existing form
              </h3>
              <div className="grid sm:grid-cols-4 gap-3">
                <select
                  aria-label="Target custom form"
                  value={fieldTargetFormId || draft.customForms[0]?.id}
                  onChange={(e) => setFieldTargetFormId(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {draft.customForms.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.title}
                    </option>
                  ))}
                </select>
                <input
                  required
                  value={fldLabel}
                  onChange={(e) => setFldLabel(e.target.value)}
                  placeholder="Question / field label"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <select
                  aria-label="Field input type"
                  value={fldType}
                  onChange={(e) => setFldType(e.target.value as FormFieldType)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="text">Short Text</option>
                  <option value="email">Email</option>
                  <option value="phone">Phone / WhatsApp</option>
                  <option value="textarea">Long Text</option>
                  <option value="select">Dropdown Select</option>
                  <option value="checkbox">Consent Checkbox</option>
                  <option value="rating">1–5 Rating</option>
                </select>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fldRequired}
                    onChange={(e) => setFldRequired(e.target.checked)}
                    className="w-4 h-4 accent-[#3B5BDB]"
                  />
                  Required field
                </label>
                {fldType === 'select' && (
                  <input
                    value={fldOptions}
                    onChange={(e) => setFldOptions(e.target.value)}
                    placeholder="Comma-separated options (e.g. Grade 4, Grade 5, Grade 6)"
                    className="sm:col-span-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                  />
                )}
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add field
              </button>
            </form>
          )}
        </div>
      )}

      {/* SUBMISSIONS SUBTAB */}
      {subTab === 'responses' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Collected form responses
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Submissions are recorded locally and sent to enabled webhooks via the API Integrations hub.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export CSV
            </button>
          </div>

          {combinedSubmissions.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No form responses collected yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {combinedSubmissions.map((sub) => (
                <div key={sub.id} className="py-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900 dark:text-slate-100">
                      {sub.formTitle} · {sub.submittedBy}
                    </span>
                    <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatRelativeTime(sub.createdAt)}
                    </span>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {Object.entries(sub.answers).map(([k, v]) => (
                      <div key={k}>
                        <span className="text-slate-400">{k}:</span>{' '}
                        <span className="font-medium">{String(v)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
