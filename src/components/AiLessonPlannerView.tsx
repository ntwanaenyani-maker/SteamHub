import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  CheckCircle2,
  Wand2,
  Brain,
  Copy,
  SlidersHorizontal,
  Plus,
  Trash2,
  Pencil,
  Check,
  X,
  RotateCcw,
  BookmarkPlus,
} from 'lucide-react';
import type {
  PageDropdownGroupOverride,
  PlatformSettings,
  RoleKey,
  SchoolOrganization,
  UserRecord,
} from '../types/steamhub';
import {
  DEFAULT_LESSON_DURATIONS,
  DEFAULT_LESSON_GRADES,
  parseDurationMinutes,
  resolveDropdownOptions,
} from '../utils/schoolFeatures';

interface AiLessonPlannerViewProps {
  activeUser: UserRecord | null;
  activeSchool: SchoolOrganization | null;
  siteConfig?: PlatformSettings;
  effectiveRole?: RoleKey;
  onUpdateSiteConfig?: (next: PlatformSettings, auditLabel: string) => void;
}

interface LessonQuizItem {
  q: string;
  options: string[];
  answer: string;
}

interface GeneratedLessonPlan {
  title: string;
  gradeLevel: string;
  duration: string;
  notes?: string;
  objectives: string[];
  sections: Array<{ heading: string; body: string }>;
  quiz: LessonQuizItem[];
}

const DEFAULT_LABELS = {
  pageTitle: 'AI Lesson Planner & Quiz Generator',
  pageSubtitle:
    'Instantly draft curriculum-aligned lesson plans, structured activities, and quizzes for teachers at {school}.',
  badgeText: 'Lesson Builder Active',
  formHeading: 'Lesson Plan Configuration',
  topicLabel: 'Lesson Topic or Curriculum Subject',
  topicPlaceholder: 'e.g. Introduction to Python Functions & Loops',
  gradeLabel: 'Grade / Level',
  gradePlaceholder: 'Type any grade, phase, or age group…',
  durationLabel: 'Duration',
  durationPlaceholder: 'Type any duration (e.g. 35 mins, 2 hours, 3 days)…',
  notesLabel: 'Learning Goals / Custom Notes (optional)',
  notesPlaceholder: 'e.g. Include group activity, rubric, or CAPS objectives…',
  generateButtonLabel: 'Generate Lesson & Quiz',
  copyButtonLabel: 'Copy Lesson Plan',
  objectivesHeading: 'Learning Objectives',
  sectionsHeading: 'Structured Lesson Sections',
  quizHeading: 'Automated Quiz Assessment',
} as const;

type LabelKey = keyof typeof DEFAULT_LABELS;

const LABEL_FIELDS: Array<{ key: LabelKey; meta: string; multiline?: boolean }> = [
  { key: 'pageTitle', meta: 'Page Header Title' },
  { key: 'pageSubtitle', meta: 'Page Header Subtitle (supports {school})', multiline: true },
  { key: 'badgeText', meta: 'Header Badge Label' },
  { key: 'formHeading', meta: 'Form Card Heading' },
  { key: 'topicLabel', meta: 'Topic Field Label' },
  { key: 'topicPlaceholder', meta: 'Topic Field Placeholder' },
  { key: 'gradeLabel', meta: 'Grade / Level Field Label' },
  { key: 'gradePlaceholder', meta: 'Grade / Level Custom Input Placeholder' },
  { key: 'durationLabel', meta: 'Duration Field Label' },
  { key: 'durationPlaceholder', meta: 'Duration Custom Input Placeholder' },
  { key: 'notesLabel', meta: 'Custom Notes Field Label' },
  { key: 'notesPlaceholder', meta: 'Custom Notes Field Placeholder' },
  { key: 'generateButtonLabel', meta: 'Generate Button Label' },
  { key: 'copyButtonLabel', meta: 'Copy Button Label' },
  { key: 'objectivesHeading', meta: 'Objectives Section Heading' },
  { key: 'sectionsHeading', meta: 'Lesson Sections Heading' },
  { key: 'quizHeading', meta: 'Quiz Assessment Heading' },
];

const CUSTOM_SENTINEL = '__custom__';

const INITIAL_PLAN: GeneratedLessonPlan = {
  title: 'Solar Energy & Simple Photovoltaic Circuits',
  gradeLevel: 'Grade 8 (Intermediate)',
  duration: '60 Minutes',
  objectives: [
    'Understand photovoltaic energy conversion principles',
    'Construct a series and parallel mini solar circuit',
    'Analyze real-world energy efficiency metrics',
  ],
  sections: [
    {
      heading: '1. Hook & Introduction (10 mins)',
      body: 'Engage students with a real-world inquiry: how sunlight is converted directly into electrical current using semiconductor silicon cells.',
    },
    {
      heading: '2. Guided Lab Practice (30 mins)',
      body: 'Students pair up with breadboards, multimeters, and mini solar panels to measure voltage output under varying incident light angles.',
    },
    {
      heading: '3. Assessment & Discussion (20 mins)',
      body: 'Review findings on energy loss and discuss large-scale grid applications in South Africa.',
    },
  ],
  quiz: [
    {
      q: 'What material is primarily used in photovoltaic solar cells?',
      options: ['Copper', 'Silicon Semiconductor', 'Rubber', 'Aluminum'],
      answer: 'Silicon Semiconductor',
    },
    {
      q: 'In a series circuit, what happens to total voltage when adding a second solar panel?',
      options: [
        'Voltage adds together',
        'Voltage drops to zero',
        'Voltage remains identical',
        'Current doubles',
      ],
      answer: 'Voltage adds together',
    },
  ],
};

function sanitizeGroupOverride(
  ov: PageDropdownGroupOverride
): PageDropdownGroupOverride | undefined {
  const next: PageDropdownGroupOverride = {};
  if (ov.groupLabel?.trim()) next.groupLabel = ov.groupLabel.trim().slice(0, 80);
  if (ov.renamedItems && Object.keys(ov.renamedItems).length > 0) {
    next.renamedItems = ov.renamedItems;
  }
  if (ov.customItems && ov.customItems.length > 0) {
    next.customItems = ov.customItems;
  }
  if (ov.hiddenItems && ov.hiddenItems.length > 0) {
    next.hiddenItems = ov.hiddenItems;
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

export const AiLessonPlannerView: React.FC<AiLessonPlannerViewProps> = ({
  activeSchool,
  siteConfig,
  onUpdateSiteConfig,
}) => {
  const aiDropdowns = siteConfig?.pageDropdownOverrides?.ai_lessons || {};
  const gradeOv = aiDropdowns.grade_levels || {};
  const durationOv = aiDropdowns.durations || {};
  const labelOv = aiDropdowns.ui_labels?.renamedItems || {};
  const sectionHdr = siteConfig?.sectionPageOverrides?.ai_lessons || {};

  const labels = useMemo(() => {
    const out: Record<LabelKey, string> = { ...DEFAULT_LABELS };
    for (const k of Object.keys(DEFAULT_LABELS) as LabelKey[]) {
      const overrideVal = labelOv[k]?.trim();
      if (overrideVal) out[k] = overrideVal;
    }
    if (!labelOv.pageTitle?.trim() && sectionHdr.title?.trim()) {
      out.pageTitle = sectionHdr.title.trim();
    }
    if (!labelOv.pageSubtitle?.trim() && sectionHdr.subtitle?.trim()) {
      out.pageSubtitle = sectionHdr.subtitle.trim();
    }
    if (!labelOv.gradeLabel?.trim() && gradeOv.groupLabel?.trim()) {
      out.gradeLabel = gradeOv.groupLabel.trim();
    }
    if (!labelOv.durationLabel?.trim() && durationOv.groupLabel?.trim()) {
      out.durationLabel = durationOv.groupLabel.trim();
    }
    return out;
  }, [labelOv, sectionHdr.title, sectionHdr.subtitle, gradeOv.groupLabel, durationOv.groupLabel]);

  const gradeOptions = useMemo(
    () => resolveDropdownOptions(DEFAULT_LESSON_GRADES, gradeOv),
    [gradeOv]
  );
  const durationOptions = useMemo(
    () => resolveDropdownOptions(DEFAULT_LESSON_DURATIONS, durationOv),
    [durationOv]
  );

  // Form state
  const [topic, setTopic] = useState('Introduction to Renewable Solar Energy & Circuits');
  const [gradeLevel, setGradeLevel] = useState(
    gradeOptions[1]?.label || gradeOptions[0]?.label || 'Grade 8 (Intermediate)'
  );
  const [customGradeMode, setCustomGradeMode] = useState(false);
  const [duration, setDuration] = useState(
    durationOptions[1]?.label || durationOptions[0]?.label || '60 Minutes'
  );
  const [customDurationMode, setCustomDurationMode] = useState(false);
  const [notes, setNotes] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<GeneratedLessonPlan | null>(INITIAL_PLAN);
  const [editingPlan, setEditingPlan] = useState(false);
  const [copied, setCopied] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Customize modal state
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [customizeTab, setCustomizeTab] = useState<'labels' | 'dropdowns'>('labels');
  const [labelDrafts, setLabelDrafts] = useState<Record<LabelKey, string>>({ ...DEFAULT_LABELS });
  const [newGradeItem, setNewGradeItem] = useState('');
  const [newDurationItem, setNewDurationItem] = useState('');
  const [editingOption, setEditingOption] = useState<{
    group: 'grade_levels' | 'durations';
    originalValue: string;
    draftLabel: string;
  } | null>(null);

  const flashNotice = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const commitAiOverrides = (
    patch: Partial<{
      grade_levels: PageDropdownGroupOverride | undefined;
      durations: PageDropdownGroupOverride | undefined;
      ui_labels: PageDropdownGroupOverride | undefined;
    }>,
    auditLabel: string,
    headerSync?: { title?: string; subtitle?: string }
  ) => {
    if (!siteConfig || !onUpdateSiteConfig) {
      flashNotice('Customization saved for this session.');
      return;
    }
    const nextAiMap: Record<string, PageDropdownGroupOverride> = {
      ...(siteConfig.pageDropdownOverrides?.ai_lessons || {}),
    };
    for (const [key, val] of Object.entries(patch)) {
      const cleaned = val ? sanitizeGroupOverride(val) : undefined;
      if (cleaned) nextAiMap[key] = cleaned;
      else delete nextAiMap[key];
    }

    const nextDropdownOverrides = { ...(siteConfig.pageDropdownOverrides || {}) };
    if (Object.keys(nextAiMap).length > 0) {
      nextDropdownOverrides.ai_lessons = nextAiMap;
    } else {
      delete nextDropdownOverrides.ai_lessons;
    }

    const nextSectionOverrides = { ...(siteConfig.sectionPageOverrides || {}) };
    if (headerSync) {
      const curHdr = { ...(nextSectionOverrides.ai_lessons || {}) };
      if (headerSync.title?.trim()) curHdr.title = headerSync.title.trim().slice(0, 120);
      else delete curHdr.title;
      if (headerSync.subtitle?.trim()) curHdr.subtitle = headerSync.subtitle.trim().slice(0, 280);
      else delete curHdr.subtitle;
      if (Object.keys(curHdr).length > 0) nextSectionOverrides.ai_lessons = curHdr;
      else delete nextSectionOverrides.ai_lessons;
    }

    onUpdateSiteConfig(
      {
        ...siteConfig,
        pageDropdownOverrides: nextDropdownOverrides,
        sectionPageOverrides: nextSectionOverrides,
        updatedAt: new Date().toISOString(),
      },
      auditLabel
    );
  };

  const openCustomize = (tab: 'labels' | 'dropdowns') => {
    setLabelDrafts({ ...labels });
    setCustomizeTab(tab);
    setCustomizeOpen(true);
  };

  const addDropdownOption = (group: 'grade_levels' | 'durations', rawValue: string) => {
    const trimmed = rawValue.trim().slice(0, 80);
    if (!trimmed) return;
    const defaults = group === 'grade_levels' ? DEFAULT_LESSON_GRADES : DEFAULT_LESSON_DURATIONS;
    const curOv = group === 'grade_levels' ? gradeOv : durationOv;
    const existingResolved = resolveDropdownOptions(defaults, curOv);
    if (existingResolved.some((o) => o.label.toLowerCase() === trimmed.toLowerCase() || o.value.toLowerCase() === trimmed.toLowerCase())) {
      flashNotice(`"${trimmed}" is already in the list.`);
      return;
    }
    const hiddenItems = (curOv.hiddenItems || []).filter(
      (h) => h.toLowerCase() !== trimmed.toLowerCase()
    );
    const isDefaultMatch = defaults.some((d) => d.toLowerCase() === trimmed.toLowerCase());
    const customItems = isDefaultMatch
      ? curOv.customItems || []
      : [...(curOv.customItems || []), trimmed];
    commitAiOverrides(
      {
        [group]: {
          ...curOv,
          hiddenItems,
          customItems,
        },
      },
      `Added "${trimmed}" to Lesson Planner ${group === 'grade_levels' ? 'grades' : 'durations'}`
    );
    if (group === 'grade_levels') {
      setNewGradeItem('');
      setGradeLevel(trimmed);
      setCustomGradeMode(false);
    } else {
      setNewDurationItem('');
      setDuration(trimmed);
      setCustomDurationMode(false);
    }
    flashNotice(`Added "${trimmed}" to dropdown menu.`);
  };

  const renameDropdownOption = (
    group: 'grade_levels' | 'durations',
    originalValue: string,
    newLabel: string
  ) => {
    const trimmed = newLabel.trim().slice(0, 80);
    if (!trimmed) return;
    const curOv = group === 'grade_levels' ? gradeOv : durationOv;
    const currentResolved = resolveDropdownOptions(
      group === 'grade_levels' ? DEFAULT_LESSON_GRADES : DEFAULT_LESSON_DURATIONS,
      curOv
    );
    const oldDisplay = currentResolved.find((o) => o.value === originalValue)?.label || originalValue;

    const nextRenamed = { ...(curOv.renamedItems || {}) };
    if (trimmed === originalValue) delete nextRenamed[originalValue];
    else nextRenamed[originalValue] = trimmed;

    commitAiOverrides(
      { [group]: { ...curOv, renamedItems: nextRenamed } },
      `Renamed Lesson Planner option "${oldDisplay}" to "${trimmed}"`
    );
    if (group === 'grade_levels' && (gradeLevel === oldDisplay || gradeLevel === originalValue)) {
      setGradeLevel(trimmed);
    }
    if (group === 'durations' && (duration === oldDisplay || duration === originalValue)) {
      setDuration(trimmed);
    }
    setEditingOption(null);
    flashNotice(`Updated option to "${trimmed}".`);
  };

  const removeDropdownOption = (group: 'grade_levels' | 'durations', value: string, isCustom: boolean) => {
    const curOv = group === 'grade_levels' ? gradeOv : durationOv;
    const nextRenamed = { ...(curOv.renamedItems || {}) };
    delete nextRenamed[value];
    if (isCustom) {
      const customItems = (curOv.customItems || []).filter((c) => c !== value);
      commitAiOverrides(
        { [group]: { ...curOv, customItems, renamedItems: nextRenamed } },
        `Removed custom Lesson Planner option "${value}"`
      );
    } else {
      const hiddenItems = Array.from(new Set([...(curOv.hiddenItems || []), value]));
      commitAiOverrides(
        { [group]: { ...curOv, hiddenItems, renamedItems: nextRenamed } },
        `Hid Lesson Planner option "${value}"`
      );
    }
    flashNotice('Removed option from dropdown menu.');
  };

  const resetDropdownGroup = (group: 'grade_levels' | 'durations') => {
    commitAiOverrides(
      { [group]: undefined },
      `Reset Lesson Planner ${group === 'grade_levels' ? 'grades' : 'durations'} to defaults`
    );
    if (group === 'grade_levels') {
      setGradeLevel(DEFAULT_LESSON_GRADES[1]);
      setCustomGradeMode(false);
    } else {
      setDuration(DEFAULT_LESSON_DURATIONS[1]);
      setCustomDurationMode(false);
    }
    flashNotice('Dropdown reset to default items.');
  };

  const handleSaveLabels = (e: React.FormEvent) => {
    e.preventDefault();
    const nextRenamed: Record<string, string> = {};
    for (const key of Object.keys(DEFAULT_LABELS) as LabelKey[]) {
      const val = labelDrafts[key].trim().slice(0, 240);
      if (val && val !== DEFAULT_LABELS[key]) {
        nextRenamed[key] = val;
      }
    }
    commitAiOverrides(
      {
        ui_labels: Object.keys(nextRenamed).length > 0 ? { renamedItems: nextRenamed } : undefined,
      },
      'Updated Lesson Planner labels and headers',
      {
        title: nextRenamed.pageTitle,
        subtitle: nextRenamed.pageSubtitle,
      }
    );
    setCustomizeOpen(false);
    flashNotice('Labels & headers saved.');
  };

  const handleResetLabels = () => {
    setLabelDrafts({ ...DEFAULT_LABELS });
    commitAiOverrides(
      { ui_labels: undefined },
      'Reset Lesson Planner labels to defaults',
      { title: undefined, subtitle: undefined }
    );
    flashNotice('All labels reset to default.');
  };

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTopic = topic.trim() || 'Custom Lesson Plan';
    const cleanGrade = gradeLevel.trim() || 'All Levels';
    const cleanDuration = duration.trim() || '60 Minutes';
    const cleanNotes = notes.trim();
    const totalMins = parseDurationMinutes(cleanDuration);
    const introMins = Math.max(5, Math.round(totalMins * 0.25));
    const coreMins = Math.max(10, Math.round(totalMins * 0.5));
    const wrapMins = Math.max(5, totalMins - introMins - coreMins);

    setGenerating(true);
    setCopied(false);
    setEditingPlan(false);

    window.setTimeout(() => {
      setGenerating(false);
      setGeneratedPlan({
        title: cleanTopic,
        gradeLevel: cleanGrade,
        duration: cleanDuration,
        notes: cleanNotes || undefined,
        objectives: [
          `Master key concepts and practical applications of ${cleanTopic}`,
          `Engage ${cleanGrade} learners with hands-on inquiry and critical thinking`,
          cleanNotes
            ? `Incorporate focus: ${cleanNotes}`
            : `Evaluate mastery through formative checks and reflection (${cleanDuration})`,
        ],
        sections: [
          {
            heading: `1. Core Concepts & Introduction (${introMins} mins)`,
            body: `Introduce foundational ideas and real-world relevance of ${cleanTopic} tailored for ${cleanGrade}.`,
          },
          {
            heading: `2. Guided Activity & Practice (${coreMins} mins)`,
            body: cleanNotes
              ? `Interactive learner-led exercises emphasizing: ${cleanNotes}`
              : `Interactive learner-led exercises, collaborative problem solving, and guided instructor feedback.`,
          },
          {
            heading: `3. Formative Assessment & Closure (${wrapMins} mins)`,
            body: `Review key takeaways, address questions, and administer the quiz check below.`,
          },
        ],
        quiz: [
          {
            q: `What is the primary objective of studying ${cleanTopic}?`,
            options: [
              'Theoretical memorization',
              'Practical problem solving & mastery',
              'Passing exams only',
              'None of the above',
            ],
            answer: 'Practical problem solving & mastery',
          },
          {
            q: `Which approach best supports ${cleanGrade} learners during this session?`,
            options: [
              'Passive listening',
              'Hands-on inquiry and discussion',
              'Copying textbook chapters',
              'Rote recitation',
            ],
            answer: 'Hands-on inquiry and discussion',
          },
        ],
      });
      flashNotice(`Generated lesson plan for "${cleanTopic}".`);
    }, 350);
  };

  const renderSubtitle = labels.pageSubtitle.replace(
    '{school}',
    activeSchool?.name || 'SteamHub'
  );

  const gradeInOptions = gradeOptions.some(
    (o) => o.label === gradeLevel || o.value === gradeLevel
  );
  const durationInOptions = durationOptions.some(
    (o) => o.label === duration || o.value === duration
  );

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-[#3B5BDB]" aria-hidden="true" />
            {labels.pageTitle}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{renderSubtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCustomize('labels')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#3B5BDB]" aria-hidden="true" />
            Customize Labels &amp; Menus
          </button>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/40 text-[#3B5BDB] dark:text-[#7493FF] border border-blue-200 dark:border-blue-800">
            <Brain className="w-3.5 h-3.5" aria-hidden="true" />
            {labels.badgeText}
          </span>
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200"
        >
          {statusNotice}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleGenerate}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
              <Wand2 className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              {labels.formHeading}
            </h2>
            <button
              type="button"
              onClick={() => openCustomize('labels')}
              aria-label="Edit form labels and headers"
              title="Edit form labels & headers"
              className="p-1 rounded text-slate-400 hover:text-[#3B5BDB] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div>
            <label
              htmlFor="ai-topic"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              {labels.topicLabel}
            </label>
            <input
              id="ai-topic"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={labels.topicPlaceholder}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          {/* Grade / Level: dropdown OR free-text custom value */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="ai-grade"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {labels.gradeLabel}
              </label>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setCustomGradeMode((v) => !v)}
                  className="text-[#3B5BDB] dark:text-[#7493FF] font-medium hover:underline cursor-pointer"
                >
                  {customGradeMode ? 'Use list' : 'Type custom'}
                </button>
                <button
                  type="button"
                  onClick={() => openCustomize('dropdowns')}
                  aria-label="Manage Grade / Level dropdown items"
                  title="Add or edit Grade / Level items"
                  className="text-slate-400 hover:text-[#3B5BDB] cursor-pointer"
                >
                  <Pencil className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            </div>

            {customGradeMode ? (
              <div className="flex items-center gap-1.5">
                <input
                  id="ai-grade"
                  required
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  placeholder={labels.gradePlaceholder}
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                {gradeLevel.trim() && !gradeInOptions && (
                  <button
                    type="button"
                    onClick={() => addDropdownOption('grade_levels', gradeLevel)}
                    title="Save this value to the dropdown menu"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5 text-[#3B5BDB]" aria-hidden="true" />
                    Save
                  </button>
                )}
              </div>
            ) : (
              <select
                id="ai-grade"
                value={gradeInOptions ? gradeLevel : CUSTOM_SENTINEL}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_SENTINEL) {
                    setCustomGradeMode(true);
                    setGradeLevel('');
                  } else {
                    setGradeLevel(e.target.value);
                  }
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {gradeOptions.map((opt) => (
                  <option key={opt.value} value={opt.label}>
                    {opt.label}
                  </option>
                ))}
                {!gradeInOptions && gradeLevel.trim() && (
                  <option value={CUSTOM_SENTINEL}>{gradeLevel} (Custom)</option>
                )}
                <option value={CUSTOM_SENTINEL}>+ Custom… (type any value)</option>
              </select>
            )}
          </div>

          {/* Duration: dropdown OR free-text custom value */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="ai-dur"
                className="text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                {labels.durationLabel}
              </label>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setCustomDurationMode((v) => !v)}
                  className="text-[#3B5BDB] dark:text-[#7493FF] font-medium hover:underline cursor-pointer"
                >
                  {customDurationMode ? 'Use list' : 'Type custom'}
                </button>
                <button
                  type="button"
                  onClick={() => openCustomize('dropdowns')}
                  aria-label="Manage Duration dropdown items"
                  title="Add or edit Duration items"
                  className="text-slate-400 hover:text-[#3B5BDB] cursor-pointer"
                >
                  <Pencil className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>
            </div>

            {customDurationMode ? (
              <div className="flex items-center gap-1.5">
                <input
                  id="ai-dur"
                  required
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder={labels.durationPlaceholder}
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                />
                {duration.trim() && !durationInOptions && (
                  <button
                    type="button"
                    onClick={() => addDropdownOption('durations', duration)}
                    title="Save this value to the dropdown menu"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5 text-[#3B5BDB]" aria-hidden="true" />
                    Save
                  </button>
                )}
              </div>
            ) : (
              <select
                id="ai-dur"
                value={durationInOptions ? duration : CUSTOM_SENTINEL}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_SENTINEL) {
                    setCustomDurationMode(true);
                    setDuration('');
                  } else {
                    setDuration(e.target.value);
                  }
                }}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                {durationOptions.map((opt) => (
                  <option key={opt.value} value={opt.label}>
                    {opt.label}
                  </option>
                ))}
                {!durationInOptions && duration.trim() && (
                  <option value={CUSTOM_SENTINEL}>{duration} (Custom)</option>
                )}
                <option value={CUSTOM_SENTINEL}>+ Custom… (type any value)</option>
              </select>
            )}
          </div>

          <div>
            <label
              htmlFor="ai-notes"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
            >
              {labels.notesLabel}
            </label>
            <textarea
              id="ai-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={labels.notesPlaceholder}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 resize-y"
            />
          </div>

          <button
            type="submit"
            disabled={generating}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            {generating ? 'Generating Lesson Plan…' : labels.generateButtonLabel}
          </button>
        </form>

        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-6 space-y-5 shadow-xs">
          {generatedPlan ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div className="min-w-0 flex-1">
                  <span className="text-[11px] font-mono font-semibold text-[#3B5BDB] dark:text-[#7493FF]">
                    {generatedPlan.gradeLevel} · {generatedPlan.duration}
                  </span>
                  {editingPlan ? (
                    <input
                      value={generatedPlan.title}
                      onChange={(e) =>
                        setGeneratedPlan((p) => (p ? { ...p, title: e.target.value } : p))
                      }
                      aria-label="Lesson plan title"
                      className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-sm font-bold text-slate-900 dark:text-slate-100"
                    />
                  ) : (
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                      {generatedPlan.title}
                    </h2>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingPlan((v) => !v)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    {editingPlan ? 'Done Editing' : 'Edit Plan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(JSON.stringify(generatedPlan, null, 2)).catch(() => {});
                      setCopied(true);
                      flashNotice('Lesson plan copied to clipboard.');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    {copied ? 'Copied!' : labels.copyButtonLabel}
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {labels.objectivesHeading}
                  </h3>
                  {editingPlan && (
                    <button
                      type="button"
                      onClick={() =>
                        setGeneratedPlan((p) =>
                          p ? { ...p, objectives: [...p.objectives, 'New learning objective'] } : p
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3B5BDB] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add objective
                    </button>
                  )}
                </div>
                <ul className="space-y-1.5">
                  {generatedPlan.objectives.map((obj, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      {editingPlan ? (
                        <div className="flex-1 flex items-center gap-1.5">
                          <input
                            value={obj}
                            onChange={(e) =>
                              setGeneratedPlan((p) =>
                                p
                                  ? {
                                      ...p,
                                      objectives: p.objectives.map((it, i) =>
                                        i === idx ? e.target.value : it
                                      ),
                                    }
                                  : p
                              )
                            }
                            aria-label={`Objective ${idx + 1}`}
                            className="flex-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setGeneratedPlan((p) =>
                                p
                                  ? { ...p, objectives: p.objectives.filter((_, i) => i !== idx) }
                                  : p
                              )
                            }
                            aria-label={`Remove objective ${idx + 1}`}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span>{obj}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {labels.sectionsHeading}
                  </h3>
                  {editingPlan && (
                    <button
                      type="button"
                      onClick={() =>
                        setGeneratedPlan((p) =>
                          p
                            ? {
                                ...p,
                                sections: [
                                  ...p.sections,
                                  {
                                    heading: `${p.sections.length + 1}. Custom Activity`,
                                    body: 'Describe the activity or instructions…',
                                  },
                                ],
                              }
                            : p
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3B5BDB] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add section
                    </button>
                  )}
                </div>
                {generatedPlan.sections.map((sec, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 p-3 space-y-1.5"
                  >
                    {editingPlan ? (
                      <>
                        <div className="flex items-center gap-2">
                          <input
                            value={sec.heading}
                            onChange={(e) =>
                              setGeneratedPlan((p) =>
                                p
                                  ? {
                                      ...p,
                                      sections: p.sections.map((s, i) =>
                                        i === idx ? { ...s, heading: e.target.value } : s
                                      ),
                                    }
                                  : p
                              )
                            }
                            aria-label={`Section ${idx + 1} heading`}
                            className="flex-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-bold"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setGeneratedPlan((p) =>
                                p
                                  ? { ...p, sections: p.sections.filter((_, i) => i !== idx) }
                                  : p
                              )
                            }
                            aria-label={`Remove section ${idx + 1}`}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={sec.body}
                          onChange={(e) =>
                            setGeneratedPlan((p) =>
                              p
                                ? {
                                    ...p,
                                    sections: p.sections.map((s, i) =>
                                      i === idx ? { ...s, body: e.target.value } : s
                                    ),
                                  }
                                : p
                            )
                          }
                          aria-label={`Section ${idx + 1} body`}
                          className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                        />
                      </>
                    ) : (
                      <>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {sec.heading}
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {sec.body}
                        </p>
                      </>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {labels.quizHeading}
                  </h3>
                  {editingPlan && (
                    <button
                      type="button"
                      onClick={() =>
                        setGeneratedPlan((p) =>
                          p
                            ? {
                                ...p,
                                quiz: [
                                  ...p.quiz,
                                  {
                                    q: 'New question?',
                                    options: ['Option A', 'Option B', 'Option C', 'Option D'],
                                    answer: 'Option A',
                                  },
                                ],
                              }
                            : p
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3B5BDB] cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add question
                    </button>
                  )}
                </div>
                {generatedPlan.quiz.map((qz, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 p-3.5 space-y-2"
                  >
                    {editingPlan ? (
                      <>
                        <div className="flex items-center gap-2">
                          <input
                            value={qz.q}
                            onChange={(e) =>
                              setGeneratedPlan((p) =>
                                p
                                  ? {
                                      ...p,
                                      quiz: p.quiz.map((item, i) =>
                                        i === idx ? { ...item, q: e.target.value } : item
                                      ),
                                    }
                                  : p
                              )
                            }
                            aria-label={`Quiz question ${idx + 1}`}
                            className="flex-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-xs font-bold"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setGeneratedPlan((p) =>
                                p ? { ...p, quiz: p.quiz.filter((_, i) => i !== idx) } : p
                              )
                            }
                            aria-label={`Remove question ${idx + 1}`}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-2">
                          {qz.options.map((opt, oIdx) => (
                            <div key={oIdx} className="flex items-center gap-1.5">
                              <input
                                type="radio"
                                name={`quiz-ans-${idx}`}
                                checked={qz.answer === opt}
                                onChange={() =>
                                  setGeneratedPlan((p) =>
                                    p
                                      ? {
                                          ...p,
                                          quiz: p.quiz.map((item, i) =>
                                            i === idx ? { ...item, answer: opt } : item
                                          ),
                                        }
                                      : p
                                  )
                                }
                                title="Mark as correct answer"
                              />
                              <input
                                value={opt}
                                onChange={(e) => {
                                  const nextVal = e.target.value;
                                  setGeneratedPlan((p) =>
                                    p
                                      ? {
                                          ...p,
                                          quiz: p.quiz.map((item, i) => {
                                            if (i !== idx) return item;
                                            const opts = item.options.map((o, oi) =>
                                              oi === oIdx ? nextVal : o
                                            );
                                            return {
                                              ...item,
                                              options: opts,
                                              answer: item.answer === opt ? nextVal : item.answer,
                                            };
                                          }),
                                        }
                                      : p
                                  );
                                }}
                                aria-label={`Question ${idx + 1} option ${oIdx + 1}`}
                                className="flex-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px]"
                              />
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          Q{idx + 1}. {qz.q}
                        </div>
                        <div className="grid sm:grid-cols-2 gap-2 text-[11px]">
                          {qz.options.map((opt, oIdx) => (
                            <div
                              key={oIdx}
                              className={`rounded-md px-2.5 py-1.5 border ${
                                opt === qz.answer
                                  ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 font-semibold'
                                  : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {opt} {opt === qz.answer && '✓'}
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="py-16 text-center text-slate-400">
              Configure your lesson details and click generate to create a lesson plan.
            </div>
          )}
        </div>
      </div>

      {/* Customize Labels, Headers & Dropdown Items Modal */}
      {customizeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setCustomizeOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setCustomizeOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="lesson-customize-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] overflow-hidden flex flex-col rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131C31] shadow-2xl"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2
                  id="lesson-customize-title"
                  className="text-sm font-bold text-slate-900 dark:text-slate-100"
                >
                  Customize Lesson Planner Labels &amp; Dropdowns
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Edit any header, text field label, placeholder, or dropdown menu list.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomizeOpen(false)}
                aria-label="Close customization dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 px-5 pt-3 border-b border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setCustomizeTab('labels')}
                className={`px-3 py-2 text-xs font-semibold border-b-2 cursor-pointer transition-colors ${
                  customizeTab === 'labels'
                    ? 'border-[#3B5BDB] text-[#3B5BDB] dark:text-[#7493FF]'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Labels &amp; Headers
              </button>
              <button
                type="button"
                onClick={() => setCustomizeTab('dropdowns')}
                className={`px-3 py-2 text-xs font-semibold border-b-2 cursor-pointer transition-colors ${
                  customizeTab === 'dropdowns'
                    ? 'border-[#3B5BDB] text-[#3B5BDB] dark:text-[#7493FF]'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Dropdown Lists
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {customizeTab === 'labels' ? (
                <form id="lesson-labels-form" onSubmit={handleSaveLabels} className="space-y-3">
                  {LABEL_FIELDS.map(({ key, meta, multiline }) => (
                    <div key={key}>
                      <label
                        htmlFor={`lbl-${key}`}
                        className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1"
                      >
                        {meta}
                      </label>
                      {multiline ? (
                        <textarea
                          id={`lbl-${key}`}
                          rows={2}
                          maxLength={240}
                          value={labelDrafts[key]}
                          onChange={(e) =>
                            setLabelDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                        />
                      ) : (
                        <input
                          id={`lbl-${key}`}
                          maxLength={160}
                          value={labelDrafts[key]}
                          onChange={(e) =>
                            setLabelDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                        />
                      )}
                    </div>
                  ))}
                </form>
              ) : (
                <div className="space-y-6">
                  {(
                    [
                      {
                        group: 'grade_levels' as const,
                        heading: labels.gradeLabel,
                        options: gradeOptions,
                        newVal: newGradeItem,
                        setNewVal: setNewGradeItem,
                        placeholder: 'Add new grade / level (e.g. Grade 4 Foundation)…',
                      },
                      {
                        group: 'durations' as const,
                        heading: labels.durationLabel,
                        options: durationOptions,
                        newVal: newDurationItem,
                        setNewVal: setNewDurationItem,
                        placeholder: 'Add new duration (e.g. 2 Hours, 3-Day Workshop)…',
                      },
                    ]
                  ).map(({ group, heading, options, newVal, setNewVal, placeholder }) => (
                    <section key={group} className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          {heading} ({options.length})
                        </h3>
                        <button
                          type="button"
                          onClick={() => resetDropdownGroup(group)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-[#3B5BDB] cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" /> Reset list
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          value={newVal}
                          maxLength={80}
                          onChange={(e) => setNewVal(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addDropdownOption(group, newVal);
                            }
                          }}
                          placeholder={placeholder}
                          aria-label={`Add item to ${heading}`}
                          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                        />
                        <button
                          type="button"
                          onClick={() => addDropdownOption(group, newVal)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add
                        </button>
                      </div>

                      <ul className="space-y-1.5">
                        {options.map((opt) => {
                          const isEditingThis =
                            editingOption?.group === group &&
                            editingOption.originalValue === opt.value;
                          return (
                            <li
                              key={opt.value}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2 text-xs"
                            >
                              {isEditingThis ? (
                                <div className="flex-1 flex items-center gap-1.5">
                                  <input
                                    autoFocus
                                    value={editingOption.draftLabel}
                                    maxLength={80}
                                    onChange={(e) =>
                                      setEditingOption({
                                        ...editingOption,
                                        draftLabel: e.target.value,
                                      })
                                    }
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        renameDropdownOption(
                                          group,
                                          opt.value,
                                          editingOption.draftLabel
                                        );
                                      } else if (e.key === 'Escape') {
                                        setEditingOption(null);
                                      }
                                    }}
                                    aria-label={`Edit ${opt.label}`}
                                    className="flex-1 rounded border border-[#3B5BDB] bg-white dark:bg-slate-900 px-2 py-1 text-xs"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      renameDropdownOption(
                                        group,
                                        opt.value,
                                        editingOption.draftLabel
                                      )
                                    }
                                    aria-label="Confirm rename"
                                    className="p-1 rounded bg-[#3B5BDB] text-white cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingOption(null)}
                                    aria-label="Cancel option edit"
                                    className="p-1 rounded text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                                    {opt.label}
                                    {opt.isCustom && (
                                      <span className="ml-1.5 text-[10px] text-[#3B5BDB] dark:text-[#7493FF]">
                                        Custom
                                      </span>
                                    )}
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditingOption({
                                          group,
                                          originalValue: opt.value,
                                          draftLabel: opt.label,
                                        })
                                      }
                                      aria-label={`Edit ${opt.label}`}
                                      className="p-1 rounded text-slate-400 hover:text-[#3B5BDB] cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        removeDropdownOption(group, opt.value, opt.isCustom)
                                      }
                                      aria-label={`Remove ${opt.label}`}
                                      className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
              {customizeTab === 'labels' ? (
                <>
                  <button
                    type="button"
                    onClick={handleResetLabels}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset all labels
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCustomizeOpen(false)}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      form="lesson-labels-form"
                      className="rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      Save Labels
                    </button>
                  </div>
                </>
              ) : (
                <div className="w-full flex items-center justify-between">
                  <span className="text-[11px] text-slate-500">
                    Dropdown additions, edits, and removals apply immediately.
                  </span>
                  <button
                    type="button"
                    onClick={() => setCustomizeOpen(false)}
                    className="rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
