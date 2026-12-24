import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpenText,
  Bot,
  Building2,
  CreditCard,
  FileText,
  Image,
  KeyRound,
  LayoutTemplate,
  MessageSquare,
  Palette,
  Plus,
  Puzzle,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
  Webhook,
} from 'lucide-react';
import type {
  AccentThemeKey,
  AddonConfig,
  FormSubmissionRecord,
  HomePageSection,
  HomePageTheme,
  NavSection,
  PlatformSettings,
  RoleKey,
} from '../types/steamhub';
import { ALL_ASSIGNABLE_SECTIONS, ROLE_LABELS, ROLE_PERMISSIONS, isSuperAdmin } from '../utils/rbac';
import {
  HOME_THEME_EDITORIAL_IMAGE,
  HOME_THEME_MIDNIGHT_IMAGE,
  createDefaultSiteConfig,
} from '../data/defaultSiteConfig';
import { AdminPagesFormsTab } from './AdminPagesFormsTab';
import {
  AdminAiBuilderTab,
  AdminApiIntegrationsTab,
  AdminWhatsAppTab,
} from './AdminIntegrationsAiTab';
import {
  SuperAdminDocumentationTab,
  SuperAdminReadmeTab,
} from './SuperAdminDocsAndReadme';

interface AdminSettingsViewProps {
  siteConfig: PlatformSettings;
  formSubmissions: FormSubmissionRecord[];
  hasServerAuth: boolean;
  effectiveRole?: RoleKey;
  onSaveConfig: (next: PlatformSettings, auditLabel: string) => void;
  onNavigate: (section: NavSection) => void;
  onOpenCustomPage: (pageId: string) => void;
}

type SettingsTab =
  | 'home'
  | 'login'
  | 'cms'
  | 'whatsapp'
  | 'integrations'
  | 'ai_builder'
  | 'security'
  | 'addons'
  | 'pricing'
  | 'general'
  | 'roles'
  | 'documentation'
  | 'readme';

const SECTION_KIND_LABELS: Record<HomePageSection['kind'], string> = {
  highlight: 'Highlight',
  announcement: 'Announcement',
  video_spotlight: 'Video Spotlight',
  callout: 'Callout',
};

const NAV_LABELS_SHORT: Record<NavSection, string> = {
  home: 'Home Page',
  overview: 'Overview',
  school_portal: 'My School',
  branches: 'Branches',
  analytics: 'Analytics',
  hub: 'Innovator Hub',
  content: 'Content Library',
  courses: 'Online Courses',
  live_classes: 'Live Classes',
  attendance: 'QR Attendance',
  cbse_exams: 'CBSE Exams',
  behaviour: 'Behaviour',
  whatsapp_alerts: 'WhatsApp Alerts',
  ai_lessons: 'AI Lesson Planner',
  finance_accounting: 'Finance & Tuition',
  student_portfolio: 'Student Portfolio',
  report_cards: 'Report Cards',
  staff_payroll: 'Staff Payroll',
  parent_booking: 'Parent Bookings',
  transport_tracker: 'Loctransie Transport',
  canteen_wallet: 'Canteen Wallet',
  smart_timetable: 'Smart Timetable',
  digital_library: 'Digital Library',
  alumni_mentorship: 'Alumni & Mentors',
  tutor_marketplace: 'Tutors & Volunteers',
  mobile_app: 'Mobile App',
  pages: 'Custom Pages',
  forms: 'Campus Forms',
  groups: 'Groups',
  users: 'Users & RBAC',
  meetings: 'Meetings',
  messages: 'Messages',
  billing: 'Billing',
  leaderboard: 'Leaderboard',
  notifications: 'Notifications',
  settings: 'Settings & Addons',
  audit: 'Audit Log',
  profile: 'Profile',
};

export const AdminSettingsView: React.FC<AdminSettingsViewProps> = ({
  siteConfig,
  formSubmissions,
  hasServerAuth,
  effectiveRole = 'admin',
  onSaveConfig,
  onNavigate,
  onOpenCustomPage,
}) => {
  const canSuperToggle = isSuperAdmin(effectiveRole);
  const [tab, setTab] = useState<SettingsTab>('home');
  const [draft, setDraft] = useState<PlatformSettings>(siteConfig);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Add new Home section state
  const [secKind, setSecKind] = useState<HomePageSection['kind']>('highlight');
  const [secBadge, setSecBadge] = useState('');
  const [secTitle, setSecTitle] = useState('');
  const [secBody, setSecBody] = useState('');
  const [secCtaLabel, setSecCtaLabel] = useState('');
  const [secCtaTarget, setSecCtaTarget] = useState<NavSection>('content');

  // Add custom addon state
  const [addonName, setAddonName] = useState('');
  const [addonCat, setAddonCat] = useState<AddonConfig['category']>('Custom');
  const [addonDesc, setAddonDesc] = useState('');
  const [addonSummary, setAddonSummary] = useState('');

  // Add custom course state
  const [newCourse, setNewCourse] = useState('');

  const commitDraft = (next: PlatformSettings, auditLabel: string) => {
    const stamped = { ...next, updatedAt: new Date().toISOString() };
    setDraft(stamped);
    onSaveConfig(stamped, auditLabel);
    setSavedBanner(`Saved: ${auditLabel}`);
    setTimeout(() => {
      setSavedBanner((curr) => (curr === `Saved: ${auditLabel}` ? null : curr));
    }, 2800);
  };

  const handleThemeSwitch = (theme: HomePageTheme) => {
    const nextHero =
      theme === 'midnight' ? HOME_THEME_MIDNIGHT_IMAGE : HOME_THEME_EDITORIAL_IMAGE;
    const shouldSwapHero =
      draft.homePage.heroImageUrl === HOME_THEME_EDITORIAL_IMAGE ||
      draft.homePage.heroImageUrl === HOME_THEME_MIDNIGHT_IMAGE;

    commitDraft(
      {
        ...draft,
        homePage: {
          ...draft.homePage,
          theme,
          heroImageUrl: shouldSwapHero ? nextHero : draft.homePage.heroImageUrl,
          updatedAt: new Date().toISOString(),
        },
      },
      `Switched Home Page theme to ${theme === 'midnight' ? 'Midnight Innovation Lab' : 'Editorial Studio Light'}`
    );
  };

  const handleAddHomeSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!secTitle.trim() || !secBody.trim()) return;
    const nextSection: HomePageSection = {
      id: `hs-${Date.now().toString(36)}`,
      kind: secKind,
      badge: secBadge.trim() || SECTION_KIND_LABELS[secKind],
      title: secTitle.trim(),
      body: secBody.trim(),
      ctaLabel: secCtaLabel.trim() || undefined,
      ctaTarget: secCtaLabel.trim() ? secCtaTarget : undefined,
      visible: true,
    };
    const next: PlatformSettings = {
      ...draft,
      homePage: {
        ...draft.homePage,
        sections: [...draft.homePage.sections, nextSection],
        updatedAt: new Date().toISOString(),
      },
    };
    commitDraft(next, `Added Home section "${nextSection.title}"`);
    setSecBadge('');
    setSecTitle('');
    setSecBody('');
    setSecCtaLabel('');
  };

  const moveHomeSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.homePage.sections.length) return;
    const list = [...draft.homePage.sections];
    const [moved] = list.splice(idx, 1);
    list.splice(target, 0, moved);
    commitDraft(
      {
        ...draft,
        homePage: { ...draft.homePage, sections: list, updatedAt: new Date().toISOString() },
      },
      'Reordered Home sections'
    );
  };

  const handleAddCustomAddon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addonName.trim()) return;
    const item: AddonConfig = {
      id: `addon-custom-${Date.now().toString(36)}`,
      name: addonName.trim(),
      category: addonCat,
      description: addonDesc.trim() || 'Custom SteamHub administrator module.',
      configSummary: addonSummary.trim() || 'Enabled globally',
      enabled: true,
      builtin: false,
    };
    commitDraft(
      { ...draft, addons: [...draft.addons, item] },
      `Added custom addon "${item.name}"`
    );
    setAddonName('');
    setAddonDesc('');
    setAddonSummary('');
  };

  const handleAddCourse = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newCourse.trim();
    if (!cleaned || draft.customCourses.includes(cleaned)) return;
    commitDraft(
      { ...draft, customCourses: [...draft.customCourses, cleaned] },
      `Added course "${cleaned}"`
    );
    setNewCourse('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Super Administrator Control Center · Home Page, Security, Addons & Branding
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Settings & addons
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Customize the two-theme Home Page, screenshot & video capture deterrence, optional addons, courses, and platform branding.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] hover:bg-slate-50 dark:hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <LayoutTemplate className="w-3.5 h-3.5" aria-hidden="true" />
          Preview live Home Page
        </button>
      </div>

      {savedBanner && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300"
        >
          {savedBanner}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 self-start">
        {(
          [
            { id: 'home', label: 'Home Page', icon: LayoutTemplate },
            { id: 'login', label: 'Login Page', icon: KeyRound },
            { id: 'cms', label: 'Pages & Forms', icon: FileText },
            { id: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
            { id: 'integrations', label: 'API & Webhooks', icon: Webhook },
            { id: 'ai_builder', label: 'AI Builder', icon: Bot },
            { id: 'security', label: 'Security Guard', icon: ShieldCheck },
            { id: 'addons', label: 'Addons', icon: Puzzle },
            ...(canSuperToggle ? [{ id: 'pricing', label: 'Pricing & Plans', icon: CreditCard }] as const : []),
            { id: 'general', label: 'General', icon: Palette },
            { id: 'roles', label: 'Role Matrix', icon: Users },
            ...(canSuperToggle
              ? ([
                  { id: 'documentation', label: 'App Documentation', icon: Image },
                  { id: 'readme', label: 'README', icon: BookOpenText },
                ] as const)
              : []),
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white dark:bg-[#131C31] text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: HOME PAGE STUDIO */}
      {tab === 'home' && (
        <div className="space-y-6">
          {/* 2-Theme Selector */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Choose Home Page theme
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Applies immediately to both the signed-in Home Page and the public sign-in showcase.
            </p>

            <div className="mt-4 grid md:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => handleThemeSwitch('editorial')}
                className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                  draft.homePage.theme === 'editorial'
                    ? 'border-[#3B5BDB] ring-2 ring-[#3B5BDB]/20 bg-blue-50/40 dark:bg-blue-950/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="aspect-[16/7] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 mb-3">
                  <img
                    src={HOME_THEME_EDITORIAL_IMAGE}
                    alt="Editorial Studio Light theme preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Theme 1 · Editorial Studio Light
                  </span>
                  <span className="text-xs font-semibold text-[#3B5BDB] dark:text-[#7493FF]">
                    {draft.homePage.theme === 'editorial' ? 'Active' : 'Activate'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Warm gallery canvas, crisp high-contrast headings, and structured learning cards.
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleThemeSwitch('midnight')}
                className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                  draft.homePage.theme === 'midnight'
                    ? 'border-[#3B5BDB] ring-2 ring-[#3B5BDB]/20 bg-blue-50/40 dark:bg-blue-950/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="aspect-[16/7] rounded-lg overflow-hidden border border-slate-700 mb-3 bg-[#070D19]">
                  <img
                    src={HOME_THEME_MIDNIGHT_IMAGE}
                    alt="Midnight Innovation Lab theme preview"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Theme 2 · Midnight Innovation Lab
                  </span>
                  <span className="text-xs font-semibold text-[#3B5BDB] dark:text-[#7493FF]">
                    {draft.homePage.theme === 'midnight' ? 'Active' : 'Activate'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  Obsidian studio canvas, radial glow backdrop, and high-contrast slate spotlight panels.
                </p>
              </button>
            </div>
          </section>

          {/* Hero Editor */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Hero copy, buttons & artwork
              </h2>
              <button
                type="button"
                onClick={() => commitDraft(draft, 'Updated Home Page hero')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                Save Home changes
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="hp-eyebrow" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Eyebrow label
                </label>
                <input
                  id="hp-eyebrow"
                  value={draft.homePage.eyebrow}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      homePage: { ...draft.homePage, eyebrow: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="hp-img" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Hero image (preset or HTTPS URL)
                </label>
                <div className="flex gap-2">
                  <input
                    id="hp-img"
                    value={draft.homePage.heroImageUrl}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        homePage: { ...draft.homePage, heroImageUrl: e.target.value },
                      })
                    }
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        homePage: {
                          ...draft.homePage,
                          heroImageUrl:
                            draft.homePage.theme === 'midnight'
                              ? HOME_THEME_MIDNIGHT_IMAGE
                              : HOME_THEME_EDITORIAL_IMAGE,
                        },
                      })
                    }
                    className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    Theme Art
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="hp-headline" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Headline
                </label>
                <input
                  id="hp-headline"
                  value={draft.homePage.headline}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      homePage: { ...draft.homePage, headline: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-semibold text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="hp-sub" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subheadline
                </label>
                <textarea
                  id="hp-sub"
                  rows={2}
                  value={draft.homePage.subheadline}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      homePage: { ...draft.homePage, subheadline: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="hp-cta1" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Primary button label & destination
                </label>
                <div className="flex gap-2">
                  <input
                    id="hp-cta1"
                    value={draft.homePage.primaryCtaLabel}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        homePage: { ...draft.homePage, primaryCtaLabel: e.target.value },
                      })
                    }
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <select
                    aria-label="Primary CTA destination"
                    value={draft.homePage.primaryCtaTarget}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        homePage: {
                          ...draft.homePage,
                          primaryCtaTarget: e.target.value as NavSection,
                        },
                      })
                    }
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {ALL_ASSIGNABLE_SECTIONS.map((s) => (
                      <option key={s} value={s}>
                        {NAV_LABELS_SHORT[s]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="hp-cta2" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Secondary button label & destination
                </label>
                <div className="flex gap-2">
                  <input
                    id="hp-cta2"
                    value={draft.homePage.secondaryCtaLabel}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        homePage: { ...draft.homePage, secondaryCtaLabel: e.target.value },
                      })
                    }
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                  <select
                    aria-label="Secondary CTA destination"
                    value={draft.homePage.secondaryCtaTarget}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        homePage: {
                          ...draft.homePage,
                          secondaryCtaTarget: e.target.value as NavSection,
                        },
                      })
                    }
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {ALL_ASSIGNABLE_SECTIONS.map((s) => (
                      <option key={s} value={s}>
                        {NAV_LABELS_SHORT[s]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="hp-footer" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Home Page footer line
                </label>
                <input
                  id="hp-footer"
                  value={draft.homePage.footerNote}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      homePage: { ...draft.homePage, footerNote: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </section>

          {/* Home Sections Manager + Add Form */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Create, edit & reorder Home Page sections
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Toggle visibility, update titles or copy, reorder cards, or add new announcements and spotlights.
              </p>
            </div>

            <div className="space-y-3">
              {draft.homePage.sections.map((sec, idx) => (
                <div
                  key={sec.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-slate-500 tabular-nums">
                        #{idx + 1}
                      </span>
                      <select
                        aria-label={`Section type for ${sec.title}`}
                        value={sec.kind}
                        onChange={(e) => {
                          const list = draft.homePage.sections.map((item) =>
                            item.id === sec.id
                              ? { ...item, kind: e.target.value as HomePageSection['kind'] }
                              : item
                          );
                          setDraft({
                            ...draft,
                            homePage: { ...draft.homePage, sections: list },
                          });
                        }}
                        className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
                      >
                        {Object.entries(SECTION_KIND_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sec.visible}
                          onChange={(e) => {
                            const list = draft.homePage.sections.map((item) =>
                              item.id === sec.id ? { ...item, visible: e.target.checked } : item
                            );
                            commitDraft(
                              {
                                ...draft,
                                homePage: { ...draft.homePage, sections: list },
                              },
                              `${e.target.checked ? 'Shown' : 'Hidden'} section "${sec.title}"`
                            );
                          }}
                        />
                        Visible
                      </label>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveHomeSection(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${sec.title} up`}
                        className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveHomeSection(idx, 1)}
                        disabled={idx === draft.homePage.sections.length - 1}
                        aria-label={`Move ${sec.title} down`}
                        className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const list = draft.homePage.sections.filter((item) => item.id !== sec.id);
                          commitDraft(
                            {
                              ...draft,
                              homePage: { ...draft.homePage, sections: list },
                            },
                            `Removed Home section "${sec.title}"`
                          );
                        }}
                        aria-label={`Delete ${sec.title}`}
                        className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-3">
                    <input
                      aria-label={`Badge for ${sec.title}`}
                      value={sec.badge}
                      onChange={(e) => {
                        const list = draft.homePage.sections.map((item) =>
                          item.id === sec.id ? { ...item, badge: e.target.value } : item
                        );
                        setDraft({ ...draft, homePage: { ...draft.homePage, sections: list } });
                      }}
                      placeholder="Tag label"
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    />
                    <input
                      aria-label={`Title for ${sec.title}`}
                      value={sec.title}
                      onChange={(e) => {
                        const list = draft.homePage.sections.map((item) =>
                          item.id === sec.id ? { ...item, title: e.target.value } : item
                        );
                        setDraft({ ...draft, homePage: { ...draft.homePage, sections: list } });
                      }}
                      placeholder="Section headline"
                      className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100"
                    />
                    <textarea
                      aria-label={`Body for ${sec.title}`}
                      rows={2}
                      value={sec.body}
                      onChange={(e) => {
                        const list = draft.homePage.sections.map((item) =>
                          item.id === sec.id ? { ...item, body: e.target.value } : item
                        );
                        setDraft({ ...draft, homePage: { ...draft.homePage, sections: list } });
                      }}
                      className="sm:col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => commitDraft(draft, 'Saved edited Home Page sections')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                Apply section edits
              </button>
            </div>

            {/* Add new section form */}
            <form
              onSubmit={handleAddHomeSection}
              className="border-t border-slate-200 dark:border-slate-800 pt-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Add new Home Page section
              </h3>
              <div className="grid sm:grid-cols-4 gap-3">
                <select
                  aria-label="New section type"
                  value={secKind}
                  onChange={(e) => setSecKind(e.target.value as HomePageSection['kind'])}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {Object.entries(SECTION_KIND_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
                <input
                  value={secBadge}
                  onChange={(e) => setSecBadge(e.target.value)}
                  placeholder="Badge (e.g. Robotics Expo)"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  required
                  value={secTitle}
                  onChange={(e) => setSecTitle(e.target.value)}
                  placeholder="Section title"
                  className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <textarea
                  required
                  rows={2}
                  value={secBody}
                  onChange={(e) => setSecBody(e.target.value)}
                  placeholder="Description shown on the Home Page…"
                  className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  value={secCtaLabel}
                  onChange={(e) => setSecCtaLabel(e.target.value)}
                  placeholder="Link label (optional)"
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                <select
                  aria-label="New section CTA target"
                  value={secCtaTarget}
                  onChange={(e) => setSecCtaTarget(e.target.value as NavSection)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                >
                  {ALL_ASSIGNABLE_SECTIONS.map((s) => (
                    <option key={s} value={s}>
                      {NAV_LABELS_SHORT[s]}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Home section
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB: LOGIN PAGE STUDIO & QUICK PREVIEW ROLE TOGGLE */}
      {tab === 'login' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Login Page copy, preview toggles & access options
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Customize welcome text, showcase art, staff password visibility, and Quick Preview Role controls.
                </p>
              </div>
              <button
                type="button"
                onClick={() => commitDraft(draft, 'Saved Login Page customization')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                Save Login Page
              </button>
            </div>

            {/* Key Auth & Quick Preview Toggles */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3">
              <label className="flex items-start justify-between gap-4 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Quick Preview Role (Login Page)
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Enable or disable the "Or quick-preview any role" selector on the public sign-in page.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draft.loginPage.showDemoPreview}
                  onChange={(e) =>
                    commitDraft(
                      {
                        ...draft,
                        loginPage: { ...draft.loginPage, showDemoPreview: e.target.checked },
                      },
                      `${e.target.checked ? 'Enabled' : 'Disabled'} Quick Preview Role on Login Page`
                    )
                  }
                  className="mt-0.5 w-4 h-4 accent-[#3B5BDB]"
                />
              </label>

              <label className="flex items-start justify-between gap-4 pt-3 border-t border-slate-200/80 dark:border-slate-800 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    In-App Quick Preview Role Switcher ("View as")
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Allow Administrators in the top header bar to preview the workspace as another role.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draft.allowInAppRolePreview}
                  onChange={(e) =>
                    commitDraft(
                      { ...draft, allowInAppRolePreview: e.target.checked },
                      `${e.target.checked ? 'Enabled' : 'Disabled'} in-app Quick Preview Role switcher`
                    )
                  }
                  className="mt-0.5 w-4 h-4 accent-[#3B5BDB]"
                />
              </label>

              <label className="flex items-start justify-between gap-4 pt-3 border-t border-slate-200/80 dark:border-slate-800 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Staff Username &amp; Password Sign-In Form
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Show or hide the secondary username/password and learner sign-up option below Google Sign-In.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draft.loginPage.showStaffLogin}
                  onChange={(e) =>
                    commitDraft(
                      {
                        ...draft,
                        loginPage: { ...draft.loginPage, showStaffLogin: e.target.checked },
                      },
                      `${e.target.checked ? 'Shown' : 'Hidden'} staff password form on Login Page`
                    )
                  }
                  className="mt-0.5 w-4 h-4 accent-[#3B5BDB]"
                />
              </label>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="lp-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Sign-in heading
                </label>
                <input
                  id="lp-title"
                  value={draft.loginPage.title}
                  onChange={(e) =>
                    setDraft({ ...draft, loginPage: { ...draft.loginPage, title: e.target.value } })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="lp-google" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Google button label
                </label>
                <input
                  id="lp-google"
                  value={draft.loginPage.googleButtonLabel}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      loginPage: { ...draft.loginPage, googleButtonLabel: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="lp-subtitle" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Sign-in subtitle
                </label>
                <input
                  id="lp-subtitle"
                  value={draft.loginPage.subtitle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      loginPage: { ...draft.loginPage, subtitle: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="lp-eyebrow" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Left showcase eyebrow
                </label>
                <input
                  id="lp-eyebrow"
                  value={draft.loginPage.eyebrow}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      loginPage: { ...draft.loginPage, eyebrow: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="lp-img" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Showcase image URL (preset or HTTPS)
                </label>
                <input
                  id="lp-img"
                  value={draft.loginPage.showcaseImageUrl}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      loginPage: { ...draft.loginPage, showcaseImageUrl: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="lp-sc-head" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Left showcase headline
                </label>
                <input
                  id="lp-sc-head"
                  value={draft.loginPage.showcaseHeadline}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      loginPage: { ...draft.loginPage, showcaseHeadline: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="lp-sc-body" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Left showcase description
                </label>
                <textarea
                  id="lp-sc-body"
                  rows={2}
                  value={draft.loginPage.showcaseBody}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      loginPage: { ...draft.loginPage, showcaseBody: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="lp-notice" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Optional login notice banner
                </label>
                <input
                  id="lp-notice"
                  value={draft.loginPage.noticeBanner}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      loginPage: { ...draft.loginPage, noticeBanner: e.target.value },
                    })
                  }
                  placeholder="Leave blank to hide banner"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="lp-footer" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Login footer support text
                </label>
                <input
                  id="lp-footer"
                  value={draft.loginPage.footerSupportText}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      loginPage: { ...draft.loginPage, footerSupportText: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </section>
        </div>
      )}

      {/* TAB: CUSTOM PAGES & FORMS */}
      {tab === 'cms' && (
        <AdminPagesFormsTab
          draft={draft}
          formSubmissions={formSubmissions}
          hasServerAuth={hasServerAuth}
          onCommit={commitDraft}
          onOpenPage={onOpenCustomPage}
          onOpenForms={() => onNavigate('forms')}
        />
      )}

      {/* TAB: WHATSAPP & ENGAGEMENT */}
      {tab === 'whatsapp' && (
        <AdminWhatsAppTab
          draft={draft}
          onChangeDraft={setDraft}
          onCommit={commitDraft}
        />
      )}

      {/* TAB: API INTEGRATIONS */}
      {tab === 'integrations' && <AdminApiIntegrationsTab hasServerAuth={hasServerAuth} />}

      {/* TAB: AI SITE & ADDON BUILDER */}
      {tab === 'ai_builder' && (
        <AdminAiBuilderTab
          draft={draft}
          hasServerAuth={hasServerAuth}
          onCommit={commitDraft}
        />
      )}

      {/* TAB 2: SECURITY & CAPTURE GUARD */}
      {tab === 'security' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Screenshot, print & video capture deterrence
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-2xl">
                Controls browser-level protections across desktop, tablet, and mobile sessions. Note: operating system hardware screenshot buttons cannot be intercepted directly by browsers, so SteamHub combines hotkey deterrence, print blanking, app-switch shielding, and dynamic user watermarks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const defaults = createDefaultSiteConfig().security;
                commitDraft({ ...draft, security: defaults }, 'Reset security guard settings to defaults');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Restore defaults
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(
              [
                {
                  key: 'screenshotProtection',
                  label: 'Block screenshot & save shortcuts',
                  desc: 'Intercepts PrintScreen, Cmd+Shift+3/4/5, Win+Shift+S, Ctrl/Cmd+S, and triggers an opaque privacy shield.',
                },
                {
                  key: 'blurOnAppSwitch',
                  label: 'Privacy curtain on window switch / blur',
                  desc: 'Obscures lessons and video frames whenever the user switches apps or tabs (keeps Innovator Hub interactive embeds active).',
                },
                {
                  key: 'blockContextMenuAndSelection',
                  label: 'Block right-click menu, drag & text copy',
                  desc: 'Disables context menus, drag-saving of videos/images, and clipboard copying outside form inputs.',
                },
                {
                  key: 'watermarkVideosAndPages',
                  label: 'Dynamic viewer watermark on pages & video streams',
                  desc: 'Overlays a subtle non-removable session stamp with viewer identity inside workspace views and fullscreen videos.',
                },
                {
                  key: 'blockPrinting',
                  label: 'Blank page on Print / Save-to-PDF export',
                  desc: 'Hides protected learning materials and videos during browser print preview or Ctrl/Cmd+P.',
                },
              ] as const
            ).map((row) => {
              const checked = draft.security[row.key];
              return (
                <div key={row.key} className="py-4 flex items-start justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {row.label}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {row.desc}
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-2 shrink-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        commitDraft(
                          {
                            ...draft,
                            security: { ...draft.security, [row.key]: e.target.checked },
                          },
                          `${e.target.checked ? 'Enabled' : 'Disabled'} ${row.label}`
                        )
                      }
                      className="w-4 h-4 accent-[#3B5BDB]"
                    />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 w-14">
                      {checked ? 'Active' : 'Off'}
                    </span>
                  </label>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div>
              <label htmlFor="sec-timeout" className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Session idle timeout (minutes)
              </label>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Recommended 60 minutes for shared school labs.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="sec-timeout"
                type="number"
                min={5}
                max={1440}
                value={draft.security.sessionTimeoutMinutes}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    security: {
                      ...draft.security,
                      sessionTimeoutMinutes: Math.max(5, Math.min(1440, Number(e.target.value) || 60)),
                    },
                  })
                }
                className="w-24 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => commitDraft(draft, 'Updated session timeout')}
                className="rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                Save
              </button>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Two-Factor Authentication (2FA) Sign-In Policy
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Require authenticator app (TOTP) or email OTP verification codes during sign-in.
                </p>
              </div>
              {!canSuperToggle && (
                <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  Super Admin only
                </span>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="sec-2fa-enf" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Role enforcement
                </label>
                <select
                  id="sec-2fa-enf"
                  disabled={!canSuperToggle}
                  value={draft.twoFactor.enforcement}
                  onChange={(e) =>
                    commitDraft(
                      {
                        ...draft,
                        twoFactor: {
                          ...draft.twoFactor,
                          enforcement: e.target.value as PlatformSettings['twoFactor']['enforcement'],
                        },
                      },
                      `Updated 2FA enforcement to ${e.target.value}`
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 disabled:opacity-60"
                >
                  <option value="optional">Optional (per-user opt-in)</option>
                  <option value="staff_and_admin">Required for Staff & Administrators</option>
                  <option value="all_roles">Required for All Roles</option>
                </select>
              </div>

              <div>
                <label htmlFor="sec-2fa-issuer" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Authenticator issuer label
                </label>
                <input
                  id="sec-2fa-issuer"
                  disabled={!canSuperToggle}
                  value={draft.twoFactor.issuerName}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      twoFactor: { ...draft.twoFactor, issuerName: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 disabled:opacity-60"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canSuperToggle}
                  checked={draft.twoFactor.allowTotp}
                  onChange={(e) =>
                    commitDraft(
                      {
                        ...draft,
                        twoFactor: { ...draft.twoFactor, allowTotp: e.target.checked },
                      },
                      `${e.target.checked ? 'Enabled' : 'Disabled'} Authenticator App 2FA`
                    )
                  }
                  className="w-4 h-4 accent-[#3B5BDB]"
                />
                Allow Authenticator App (TOTP)
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canSuperToggle}
                  checked={draft.twoFactor.allowEmailOtp}
                  onChange={(e) =>
                    commitDraft(
                      {
                        ...draft,
                        twoFactor: { ...draft.twoFactor, allowEmailOtp: e.target.checked },
                      },
                      `${e.target.checked ? 'Enabled' : 'Disabled'} Email OTP 2FA`
                    )
                  }
                  className="w-4 h-4 accent-[#3B5BDB]"
                />
                Allow Email Verification Codes (OTP)
              </label>
            </div>
          </div>
        </section>
      )}

      {/* TAB 3: ADDONS & MODULES */}
      {tab === 'addons' && (
        <div className="space-y-6">
          {/* Super Admin Smart School Feature Switches */}
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Smart School feature modules (Super Admin control)
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Super Administrators can enable or disable any Smart School feature globally across navigation, campus portals, and login security.
                </p>
              </div>
              {!canSuperToggle && (
                <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  Locked · Super Admin required
                </span>
              )}
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {draft.addons
                .filter((a) => a.superAdminOnly)
                .map((addon) => (
                  <article
                    key={addon.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                      addon.enabled
                        ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 opacity-75'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                            {addon.category} · Super Admin Toggle
                          </div>
                          <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                            {addon.name}
                          </h3>
                        </div>
                        <label
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 ${
                            canSuperToggle ? 'cursor-pointer' : 'cursor-not-allowed opacity-60'
                          }`}
                        >
                          <input
                            type="checkbox"
                            disabled={!canSuperToggle}
                            checked={addon.enabled}
                            onChange={(e) => {
                              if (!canSuperToggle) return;
                              const nextAddons = draft.addons.map((a) =>
                                a.id === addon.id ? { ...a, enabled: e.target.checked } : a
                              );
                              commitDraft(
                                { ...draft, addons: nextAddons },
                                `${e.target.checked ? 'Enabled' : 'Disabled'} feature "${addon.name}"`
                              );
                            }}
                            className="w-4 h-4 accent-[#3B5BDB]"
                          />
                          <span>{addon.enabled ? 'Enabled' : 'Disabled'}</span>
                        </label>
                      </div>
                      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {addon.description}
                      </p>
                    </div>
                  </article>
                ))}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Core & custom platform addons
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Toggle built-in capabilities on or off globally or configure custom extension modules. Disabling an addon updates navigation, chat assistant availability, and capture shields immediately.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              {draft.addons
                .filter((a) => !a.superAdminOnly)
                .map((addon) => (
                <article
                  key={addon.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                    addon.enabled
                      ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 opacity-75'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {addon.category} · {addon.builtin ? 'Built-in' : 'Custom'}
                        </div>
                        <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                          {addon.name}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={addon.enabled}
                            onChange={(e) => {
                              const nextAddons = draft.addons.map((a) =>
                                a.id === addon.id ? { ...a, enabled: e.target.checked } : a
                              );
                              commitDraft(
                                { ...draft, addons: nextAddons },
                                `${e.target.checked ? 'Enabled' : 'Paused'} addon "${addon.name}"`
                              );
                            }}
                            className="w-4 h-4 accent-[#3B5BDB]"
                          />
                          <span>{addon.enabled ? 'Enabled' : 'Paused'}</span>
                        </label>
                        {!addon.builtin && (
                          <button
                            type="button"
                            onClick={() => {
                              commitDraft(
                                {
                                  ...draft,
                                  addons: draft.addons.filter((a) => a.id !== addon.id),
                                },
                                `Removed custom addon "${addon.name}"`
                              );
                            }}
                            aria-label={`Remove ${addon.name}`}
                            className="p-1 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {addon.description}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <input
                      aria-label={`Configuration summary for ${addon.name}`}
                      value={addon.configSummary || ''}
                      onChange={(e) => {
                        const nextAddons = draft.addons.map((a) =>
                          a.id === addon.id ? { ...a, configSummary: e.target.value } : a
                        );
                        setDraft({ ...draft, addons: nextAddons });
                      }}
                      placeholder="Module configuration note…"
                      className="flex-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-[11px] font-mono text-slate-700 dark:text-slate-300"
                    />
                    <button
                      type="button"
                      onClick={() => commitDraft(draft, `Updated "${addon.name}" settings`)}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <form
            onSubmit={handleAddCustomAddon}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Register custom platform addon
            </h3>
            <div className="grid sm:grid-cols-4 gap-3">
              <input
                required
                value={addonName}
                onChange={(e) => setAddonName(e.target.value)}
                placeholder="Addon name (e.g. Exam Proctoring Mode)"
                className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <select
                aria-label="Custom addon category"
                value={addonCat}
                onChange={(e) => setAddonCat(e.target.value as AddonConfig['category'])}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {(['Custom', 'Security', 'Media', 'Learning', 'AI', 'Operations'] as const).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                value={addonSummary}
                onChange={(e) => setAddonSummary(e.target.value)}
                placeholder="Status summary"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <input
                value={addonDesc}
                onChange={(e) => setAddonDesc(e.target.value)}
                placeholder="Describe what this addon enables for cohorts…"
                className="sm:col-span-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add addon
            </button>
          </form>
        </div>
      )}

      {/* TAB: OPTIONAL PRICING & PLANS (SUPER ADMIN) */}
      {tab === 'pricing' && canSuperToggle && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Optional SaaS pricing &amp; institutional plans
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Optionally charge schools and institutions for base platform access, extra branch campuses, and individual addons — or toggle pricing off so all enabled modules are free.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('school_portal')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Registered Schools
                </button>
                <button
                  type="button"
                  onClick={() => commitDraft(draft, 'Saved system and addon pricing')}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  Save pricing
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0F172A] p-4">
              <label className="flex items-start gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.pricing.enabled}
                  onChange={(e) =>
                    commitDraft(
                      { ...draft, pricing: { ...draft.pricing, enabled: e.target.checked } },
                      e.target.checked ? 'Enabled optional system pricing' : 'Disabled paid gating (all enabled modules free)'
                    )
                  }
                  className="mt-0.5 w-4 h-4 accent-[#3B5BDB]"
                />
                <span>
                  Enable paid plans &amp; addon billing
                  <span className="block font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                    When disabled, schools only access features globally enabled by Super Admin without addon fees.
                  </span>
                </span>
              </label>

              <label className="flex items-start gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.pricing.allowSchoolSelfSignup}
                  onChange={(e) =>
                    commitDraft(
                      { ...draft, pricing: { ...draft.pricing, allowSchoolSelfSignup: e.target.checked } },
                      e.target.checked ? 'Enabled school self-signup on login page' : 'Paused school self-signup'
                    )
                  }
                  className="mt-0.5 w-4 h-4 accent-[#3B5BDB]"
                />
                <span>
                  Allow schools / institutions to self-register &amp; pay on login page
                  <span className="block font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                    Shows the &ldquo;Register Your School&rdquo; checkout wizard to new institutions.
                  </span>
                </span>
              </label>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label htmlFor="pr-base-m" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Base system price · Monthly (ZAR)
                </label>
                <input
                  id="pr-base-m"
                  type="number"
                  min={0}
                  value={draft.pricing.baseSystemPriceMonthlyZar}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      pricing: { ...draft.pricing, baseSystemPriceMonthlyZar: Math.max(0, Number(e.target.value) || 0) },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="pr-base-y" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Base system price · Annual (ZAR)
                </label>
                <input
                  id="pr-base-y"
                  type="number"
                  min={0}
                  value={draft.pricing.baseSystemPriceAnnualZar}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      pricing: { ...draft.pricing, baseSystemPriceAnnualZar: Math.max(0, Number(e.target.value) || 0) },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="pr-inc-br" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Included main campuses
                </label>
                <input
                  id="pr-inc-br"
                  type="number"
                  min={1}
                  max={50}
                  value={draft.pricing.includedBranches}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      pricing: { ...draft.pricing, includedBranches: Math.max(1, Number(e.target.value) || 1) },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="pr-br-m" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Extra branch campus · Monthly (ZAR)
                </label>
                <input
                  id="pr-br-m"
                  type="number"
                  min={0}
                  value={draft.pricing.perBranchPriceMonthlyZar}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      pricing: { ...draft.pricing, perBranchPriceMonthlyZar: Math.max(0, Number(e.target.value) || 0) },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="pr-br-y" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Extra branch campus · Annual (ZAR)
                </label>
                <input
                  id="pr-br-y"
                  type="number"
                  min={0}
                  value={draft.pricing.perBranchPriceAnnualZar}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      pricing: { ...draft.pricing, perBranchPriceAnnualZar: Math.max(0, Number(e.target.value) || 0) },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="pr-gw" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Payment gateway label
                </label>
                <input
                  id="pr-gw"
                  value={draft.pricing.paymentGatewayLabel}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      pricing: { ...draft.pricing, paymentGatewayLabel: e.target.value },
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] overflow-x-auto">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Per-addon module pricing (ZAR)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Set Monthly and Annual prices for each addon. Set to <span className="font-mono">0</span> to include a module free inside every school&rsquo;s base subscription.
                </p>
              </div>
              <button
                type="button"
                onClick={() => commitDraft(draft, 'Updated per-addon pricing rates')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                Save rates
              </button>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Feature / Addon</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Global status</th>
                  <th className="py-2.5 px-4">Monthly (ZAR)</th>
                  <th className="py-2.5 px-4">Annual (ZAR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {draft.addons.map((addon) => (
                  <tr key={addon.id}>
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{addon.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">{addon.description}</div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">{addon.category}</td>
                    <td className="py-2.5 px-4">
                      <span className={addon.enabled ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}>
                        {addon.enabled ? 'Enabled' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 w-32">
                      <input
                        type="number"
                        min={0}
                        aria-label={`Monthly price for ${addon.name}`}
                        value={addon.priceMonthlyZar ?? 0}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          setDraft({
                            ...draft,
                            addons: draft.addons.map((a) =>
                              a.id === addon.id ? { ...a, priceMonthlyZar: val } : a
                            ),
                          });
                        }}
                        className="w-24 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                      />
                    </td>
                    <td className="py-2.5 px-4 w-32">
                      <input
                        type="number"
                        min={0}
                        aria-label={`Annual price for ${addon.name}`}
                        value={addon.priceAnnualZar ?? 0}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          setDraft({
                            ...draft,
                            addons: draft.addons.map((a) =>
                              a.id === addon.id ? { ...a, priceAnnualZar: val } : a
                            ),
                          });
                        }}
                        className="w-24 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 font-mono tabular-nums text-slate-900 dark:text-slate-100"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {/* TAB 4: GENERAL BRANDING & COURSES */}
      {tab === 'general' && (
        <div className="space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Branding, accent & campus notice
              </h2>
              <button
                type="button"
                onClick={() => commitDraft(draft, 'Saved general branding settings')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                Save branding
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="gen-brand" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Platform name
                </label>
                <input
                  id="gen-brand"
                  value={draft.brandName}
                  onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="gen-tag" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Organization tagline
                </label>
                <input
                  id="gen-tag"
                  value={draft.organizationTagline}
                  onChange={(e) => setDraft({ ...draft, organizationTagline: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="gen-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Support email
                </label>
                <input
                  id="gen-email"
                  type="email"
                  value={draft.supportEmail}
                  onChange={(e) => setDraft({ ...draft, supportEmail: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label htmlFor="gen-accent" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Home accent palette
                </label>
                <select
                  id="gen-accent"
                  value={draft.accentColor}
                  onChange={(e) =>
                    setDraft({ ...draft, accentColor: e.target.value as AccentThemeKey })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="cobalt">Cobalt Blue (Default)</option>
                  <option value="teal">Teal Studio</option>
                  <option value="amber">Solar Amber</option>
                  <option value="crimson">Crimson Lab</option>
                </select>
              </div>

              <div className="sm:col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.maintenanceBannerEnabled}
                    onChange={(e) =>
                      commitDraft(
                        { ...draft, maintenanceBannerEnabled: e.target.checked },
                        `${e.target.checked ? 'Shown' : 'Hidden'} campus announcement banner`
                      )
                    }
                    className="w-4 h-4 accent-[#3B5BDB]"
                  />
                  Show top campus announcement banner across all logged-in workspaces
                </label>
                <input
                  aria-label="Campus announcement banner text"
                  value={draft.maintenanceBannerText}
                  onChange={(e) => setDraft({ ...draft, maintenanceBannerText: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Active course tracks
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Courses listed here appear in Content Library creation, Video Course uploads, and User Profile Access Limits.
            </p>
            <div className="flex flex-wrap gap-2">
              {draft.customCourses.map((course) => (
                <div
                  key={course}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <span>{course}</span>
                  {draft.customCourses.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        commitDraft(
                          {
                            ...draft,
                            customCourses: draft.customCourses.filter((c) => c !== course),
                          },
                          `Removed course "${course}"`
                        )
                      }
                      aria-label={`Remove ${course}`}
                      className="text-slate-400 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleAddCourse} className="flex gap-2 max-w-md">
              <input
                value={newCourse}
                onChange={(e) => setNewCourse(e.target.value)}
                placeholder="Add new course track (e.g. Drone Engineering)"
                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add course
              </button>
            </form>
          </section>
        </div>
      )}

      {/* TAB 5: ROLE MATRIX */}
      {tab === 'roles' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Role capability matrix & profile overrides
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Review default permissions per role or jump to Users & RBAC to customize individual profile limits (navigation sections, courses, tools, video playback, and assistant access).
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Manage user profile limits
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3">Permission scopes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(Object.keys(ROLE_LABELS) as RoleKey[]).map((rk) => (
                  <tr key={rk}>
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {ROLE_LABELS[rk]}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300">
                      {(ROLE_PERMISSIONS[rk] || []).join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 6: SUPER ADMIN IMAGE-BASED DOCUMENTATION */}
      {tab === 'documentation' && canSuperToggle && <SuperAdminDocumentationTab />}

      {/* TAB 7: SUPER ADMIN TEXT-ONLY README */}
      {tab === 'readme' && canSuperToggle && <SuperAdminReadmeTab siteConfig={draft} />}
    </div>
  );
};
