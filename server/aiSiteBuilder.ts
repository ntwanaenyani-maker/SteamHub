import { GoogleGenAI } from '@google/genai';
import type {
  AddonConfig,
  AiBuilderProviderId,
  AiSiteEditPlan,
  CustomPageBlockKind,
  FormFieldType,
  HomePageSection,
  NavSection,
} from '../src/types/steamhub.ts';

export type AiFocusArea =
  | 'auto'
  | 'home_page'
  | 'login_page'
  | 'custom_page'
  | 'custom_form'
  | 'addon'
  | 'whatsapp';

export interface AiProviderStatus {
  id: AiBuilderProviderId;
  label: string;
  model: string;
  available: boolean;
  setupHint: string;
}

const VALID_NAV_SECTIONS = new Set<NavSection>([
  'home',
  'overview',
  'analytics',
  'hub',
  'content',
  'pages',
  'forms',
  'groups',
  'users',
  'meetings',
  'messages',
  'billing',
  'leaderboard',
  'notifications',
  'settings',
  'audit',
  'profile',
]);

const VALID_HOME_SECTION_KINDS = new Set<HomePageSection['kind']>([
  'highlight',
  'announcement',
  'video_spotlight',
  'callout',
]);

const VALID_PAGE_BLOCK_KINDS = new Set<Exclude<CustomPageBlockKind, 'form'>>([
  'hero',
  'text',
  'callout',
  'faq',
  'links',
]);

const VALID_FORM_FIELD_TYPES = new Set<FormFieldType>([
  'text',
  'email',
  'phone',
  'textarea',
  'select',
  'checkbox',
  'rating',
]);

const VALID_ADDON_CATS = new Set<AddonConfig['category']>([
  'AI',
  'Security',
  'Media',
  'Learning',
  'Operations',
  'Custom',
]);

const AI_SITE_PLAN_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    homePagePatch: {
      type: 'object',
      properties: {
        theme: { type: 'string', enum: ['editorial', 'midnight'] },
        eyebrow: { type: 'string' },
        headline: { type: 'string' },
        subheadline: { type: 'string' },
        primaryCtaLabel: { type: 'string' },
        footerNote: { type: 'string' },
        addSections: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              kind: { type: 'string', enum: ['highlight', 'announcement', 'video_spotlight', 'callout'] },
              badge: { type: 'string' },
              title: { type: 'string' },
              body: { type: 'string' },
              ctaLabel: { type: 'string' },
              ctaTarget: { type: 'string' },
            },
            required: ['kind', 'badge', 'title', 'body'],
          },
        },
      },
    },
    loginPagePatch: {
      type: 'object',
      properties: {
        eyebrow: { type: 'string' },
        title: { type: 'string' },
        subtitle: { type: 'string' },
        showcaseHeadline: { type: 'string' },
        showcaseBody: { type: 'string' },
        googleButtonLabel: { type: 'string' },
        noticeBanner: { type: 'string' },
        footerSupportText: { type: 'string' },
        showStaffLogin: { type: 'boolean' },
        showDemoPreview: { type: 'boolean' },
      },
    },
    whatsappPatch: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        displayName: { type: 'string' },
        welcomeMessage: { type: 'string' },
        buttonLabel: { type: 'string' },
      },
    },
    newCustomPage: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        subtitle: { type: 'string' },
        navLabel: { type: 'string' },
        slug: { type: 'string' },
        showInSidebar: { type: 'boolean' },
        blocks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              kind: { type: 'string', enum: ['hero', 'text', 'callout', 'faq', 'links'] },
              title: { type: 'string' },
              body: { type: 'string' },
              items: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    label: { type: 'string' },
                    value: { type: 'string' },
                  },
                  required: ['label', 'value'],
                },
              },
            },
            required: ['kind', 'title', 'body'],
          },
        },
      },
      required: ['title', 'subtitle', 'navLabel', 'slug', 'blocks'],
    },
    newCustomForm: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        description: { type: 'string' },
        submitLabel: { type: 'string' },
        successMessage: { type: 'string' },
        fields: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              label: { type: 'string' },
              type: { type: 'string', enum: ['text', 'email', 'phone', 'textarea', 'select', 'checkbox', 'rating'] },
              required: { type: 'boolean' },
              placeholder: { type: 'string' },
              options: { type: 'array', items: { type: 'string' } },
            },
            required: ['label', 'type', 'required'],
          },
        },
      },
      required: ['title', 'description', 'submitLabel', 'successMessage', 'fields'],
    },
    newAddon: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        category: { type: 'string', enum: ['AI', 'Security', 'Media', 'Learning', 'Operations', 'Custom'] },
        description: { type: 'string' },
        configSummary: { type: 'string' },
      },
      required: ['name', 'category', 'description'],
    },
  },
  required: ['summary'],
};

const SYSTEM_INSTRUCTION = `You are the SteamHub Site & Addon Architect assisting an authenticated SteamHub administrator.
Generate a clean JSON site configuration edit plan matching the requested JSON schema.
Never include raw HTML, <script> tags, or javascript: URLs. Keep copy clear, school-friendly, and specific to STEAM4Kids South Africa.
For any "links" block items, prefer internal section links like "#section:content", "#section:hub", "#section:forms", "#section:pages", or verified public "https://" links.
Only populate the patch objects relevant to the admin's request.`;

export function getAiBuilderProviderStatuses(): AiProviderStatus[] {
  const geminiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
  const opencodeKey = Boolean(
    process.env.OPENCODE_API_KEY && process.env.OPENCODE_API_KEY.trim()
  );
  const kiloKey = Boolean(process.env.KILO_API_KEY && process.env.KILO_API_KEY.trim());

  return [
    {
      id: 'gemini',
      label: 'Free Gemini AI',
      model: 'gemini-helium',
      available: geminiKey,
      setupHint: geminiKey
        ? 'Active server-side via free gemini-helium.'
        : 'Set GEMINI_API_KEY in server environment Secrets.',
    },
    {
      id: 'opencode',
      label: 'OpenCode AI',
      model: process.env.OPENCODE_MODEL || 'opencode/big-pickle',
      available: opencodeKey,
      setupHint: opencodeKey
        ? 'Connected via server OPENCODE_API_KEY.'
        : 'Add OPENCODE_API_KEY (and optional OPENCODE_BASE_URL) in Secrets, or run with Free Gemini.',
    },
    {
      id: 'kilo',
      label: 'Kilo AI',
      model: process.env.KILO_MODEL || 'kilo/auto-free',
      available: kiloKey,
      setupHint: kiloKey
        ? 'Connected via server KILO_API_KEY.'
        : 'Add KILO_API_KEY (and optional KILO_BASE_URL) in Secrets, or run with Free Gemini.',
    },
  ];
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return match ? match[1].trim() : trimmed;
}

function sanitizeSafeLink(value: unknown): string {
  if (typeof value !== 'string') return '#section:overview';
  const trimmed = value.trim();
  if (trimmed.startsWith('#section:')) {
    const sec = trimmed.slice('#section:'.length) as NavSection;
    return VALID_NAV_SECTIONS.has(sec) ? trimmed : '#section:overview';
  }
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' ? trimmed.slice(0, 240) : '#section:overview';
  } catch {
    return '#section:overview';
  }
}

export function parseAndSanitizeAiEditPlan(
  rawText: string,
  provider: AiBuilderProviderId,
  model: string
): AiSiteEditPlan | null {
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(stripJsonCodeFences(rawText)) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;

  const plan: AiSiteEditPlan = {
    summary: String(parsed.summary || 'AI configuration update ready to preview.').trim().slice(0, 240),
    provider,
    model,
  };

  if (parsed.homePagePatch && typeof parsed.homePagePatch === 'object') {
    const hp = parsed.homePagePatch as Record<string, unknown>;
    plan.homePagePatch = {
      ...(hp.theme === 'editorial' || hp.theme === 'midnight' ? { theme: hp.theme } : {}),
      ...(typeof hp.eyebrow === 'string' && hp.eyebrow.trim()
        ? { eyebrow: hp.eyebrow.trim().slice(0, 60) }
        : {}),
      ...(typeof hp.headline === 'string' && hp.headline.trim()
        ? { headline: hp.headline.trim().slice(0, 160) }
        : {}),
      ...(typeof hp.subheadline === 'string' && hp.subheadline.trim()
        ? { subheadline: hp.subheadline.trim().slice(0, 400) }
        : {}),
      ...(typeof hp.primaryCtaLabel === 'string' && hp.primaryCtaLabel.trim()
        ? { primaryCtaLabel: hp.primaryCtaLabel.trim().slice(0, 40) }
        : {}),
      ...(typeof hp.footerNote === 'string' && hp.footerNote.trim()
        ? { footerNote: hp.footerNote.trim().slice(0, 180) }
        : {}),
      ...(Array.isArray(hp.addSections) && hp.addSections.length > 0
        ? {
            addSections: hp.addSections.slice(0, 3).map((s) => {
              const sec = s as Record<string, unknown>;
              const target = typeof sec.ctaTarget === 'string' ? (sec.ctaTarget as NavSection) : undefined;
              return {
                kind: VALID_HOME_SECTION_KINDS.has(sec.kind as HomePageSection['kind'])
                  ? (sec.kind as HomePageSection['kind'])
                  : 'highlight',
                badge: String(sec.badge || 'AI Feature').trim().slice(0, 40),
                title: String(sec.title || 'New Highlight').trim().slice(0, 120),
                body: String(sec.body || '').trim().slice(0, 400),
                ctaLabel: typeof sec.ctaLabel === 'string' ? sec.ctaLabel.trim().slice(0, 40) : undefined,
                ctaTarget: target && VALID_NAV_SECTIONS.has(target) ? target : undefined,
              };
            }),
          }
        : {}),
    };
  }

  if (parsed.loginPagePatch && typeof parsed.loginPagePatch === 'object') {
    const lp = parsed.loginPagePatch as Record<string, unknown>;
    plan.loginPagePatch = {
      ...(typeof lp.eyebrow === 'string' && lp.eyebrow.trim()
        ? { eyebrow: lp.eyebrow.trim().slice(0, 60) }
        : {}),
      ...(typeof lp.title === 'string' && lp.title.trim()
        ? { title: lp.title.trim().slice(0, 100) }
        : {}),
      ...(typeof lp.subtitle === 'string' && lp.subtitle.trim()
        ? { subtitle: lp.subtitle.trim().slice(0, 240) }
        : {}),
      ...(typeof lp.showcaseHeadline === 'string' && lp.showcaseHeadline.trim()
        ? { showcaseHeadline: lp.showcaseHeadline.trim().slice(0, 160) }
        : {}),
      ...(typeof lp.showcaseBody === 'string' && lp.showcaseBody.trim()
        ? { showcaseBody: lp.showcaseBody.trim().slice(0, 400) }
        : {}),
      ...(typeof lp.googleButtonLabel === 'string' && lp.googleButtonLabel.trim()
        ? { googleButtonLabel: lp.googleButtonLabel.trim().slice(0, 60) }
        : {}),
      ...(typeof lp.noticeBanner === 'string'
        ? { noticeBanner: lp.noticeBanner.trim().slice(0, 240) }
        : {}),
      ...(typeof lp.footerSupportText === 'string' && lp.footerSupportText.trim()
        ? { footerSupportText: lp.footerSupportText.trim().slice(0, 200) }
        : {}),
      ...(typeof lp.showStaffLogin === 'boolean' ? { showStaffLogin: lp.showStaffLogin } : {}),
      ...(typeof lp.showDemoPreview === 'boolean' ? { showDemoPreview: lp.showDemoPreview } : {}),
    };
  }

  if (parsed.whatsappPatch && typeof parsed.whatsappPatch === 'object') {
    const wa = parsed.whatsappPatch as Record<string, unknown>;
    plan.whatsappPatch = {
      ...(typeof wa.enabled === 'boolean' ? { enabled: wa.enabled } : {}),
      ...(typeof wa.displayName === 'string' && wa.displayName.trim()
        ? { displayName: wa.displayName.trim().slice(0, 64) }
        : {}),
      ...(typeof wa.welcomeMessage === 'string' && wa.welcomeMessage.trim()
        ? { welcomeMessage: wa.welcomeMessage.trim().slice(0, 240) }
        : {}),
      ...(typeof wa.buttonLabel === 'string' && wa.buttonLabel.trim()
        ? { buttonLabel: wa.buttonLabel.trim().slice(0, 40) }
        : {}),
    };
  }

  if (parsed.newCustomPage && typeof parsed.newCustomPage === 'object') {
    const pg = parsed.newCustomPage as Record<string, unknown>;
    const title = String(pg.title || '').trim().slice(0, 100);
    if (title) {
      const blocks = Array.isArray(pg.blocks)
        ? pg.blocks.slice(0, 6).map((b) => {
            const blk = b as Record<string, unknown>;
            const kind = VALID_PAGE_BLOCK_KINDS.has(
              blk.kind as Exclude<CustomPageBlockKind, 'form'>
            )
              ? (blk.kind as Exclude<CustomPageBlockKind, 'form'>)
              : 'text';
            return {
              kind,
              title: String(blk.title || 'Section').trim().slice(0, 120),
              body: String(blk.body || '').trim().slice(0, 800),
              items: Array.isArray(blk.items)
                ? blk.items.slice(0, 8).map((it) => {
                    const row = it as Record<string, unknown>;
                    return {
                      label: String(row.label || '').trim().slice(0, 120),
                      value:
                        kind === 'links'
                          ? sanitizeSafeLink(row.value)
                          : String(row.value || '').trim().slice(0, 400),
                    };
                  })
                : undefined,
            };
          })
        : [];
      const slug =
        String(pg.slug || title)
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 40) || `page-${Date.now().toString(36)}`;
      plan.newCustomPage = {
        title,
        subtitle: String(pg.subtitle || '').trim().slice(0, 220),
        navLabel: String(pg.navLabel || title).trim().slice(0, 28),
        slug,
        showInSidebar: pg.showInSidebar !== false,
        blocks,
      };
    }
  }

  if (parsed.newCustomForm && typeof parsed.newCustomForm === 'object') {
    const fm = parsed.newCustomForm as Record<string, unknown>;
    const title = String(fm.title || '').trim().slice(0, 100);
    if (title) {
      const fields = Array.isArray(fm.fields)
        ? fm.fields.slice(0, 10).map((f) => {
            const fld = f as Record<string, unknown>;
            const type = VALID_FORM_FIELD_TYPES.has(fld.type as FormFieldType)
              ? (fld.type as FormFieldType)
              : 'text';
            return {
              label: String(fld.label || 'Response').trim().slice(0, 90),
              type,
              required: Boolean(fld.required),
              placeholder:
                typeof fld.placeholder === 'string'
                  ? fld.placeholder.trim().slice(0, 100)
                  : undefined,
              options:
                type === 'select' && Array.isArray(fld.options)
                  ? fld.options.map((o) => String(o).trim().slice(0, 60)).filter(Boolean).slice(0, 10)
                  : type === 'select'
                  ? ['Option A', 'Option B']
                  : undefined,
            };
          })
        : [];
      plan.newCustomForm = {
        title,
        description: String(fm.description || '').trim().slice(0, 260),
        submitLabel: String(fm.submitLabel || 'Submit').trim().slice(0, 40),
        successMessage: String(fm.successMessage || 'Thank you! Submission recorded.').trim().slice(0, 200),
        fields,
      };
    }
  }

  if (parsed.newAddon && typeof parsed.newAddon === 'object') {
    const ad = parsed.newAddon as Record<string, unknown>;
    const name = String(ad.name || '').trim().slice(0, 80);
    if (name) {
      plan.newAddon = {
        name,
        category: VALID_ADDON_CATS.has(ad.category as AddonConfig['category'])
          ? (ad.category as AddonConfig['category'])
          : 'Custom',
        description: String(ad.description || '').trim().slice(0, 220),
        configSummary:
          typeof ad.configSummary === 'string'
            ? ad.configSummary.trim().slice(0, 80)
            : 'Enabled via AI Builder',
      };
    }
  }

  return plan;
}

async function generateWithGemini(promptText: string): Promise<{ text: string; model: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server environment variables.');
  }
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  const model = 'gemini-helium';
  const interaction = await ai.interactions.create({
    model,
    system_instruction: SYSTEM_INSTRUCTION,
    input: promptText,
    response_format: AI_SITE_PLAN_SCHEMA,
    generation_config: {
      temperature: 0.35,
      max_output_tokens: 1400,
    },
    store: false,
  });
  const text = (interaction.output_text || '').trim();
  if (!text) {
    throw new Error('Gemini returned an empty site plan.');
  }
  return { text, model };
}

async function generateWithOpenAiCompatible(opts: {
  providerLabel: string;
  apiKeyEnv: string;
  baseUrl: string;
  model: string;
  promptText: string;
}): Promise<{ text: string; model: string }> {
  const apiKey = process.env[opts.apiKeyEnv]?.trim();
  if (!apiKey) {
    throw Object.assign(
      new Error(
        `${opts.providerLabel} requires ${opts.apiKeyEnv} in server Secrets. Configure ${opts.apiKeyEnv} or switch to Free Gemini AI.`
      ),
      { statusCode: 503 }
    );
  }
  const resp = await fetch(opts.baseUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify({
      model: opts.model,
      temperature: 0.35,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `${SYSTEM_INSTRUCTION}\nRespond ONLY with a valid JSON object matching keys: summary, homePagePatch, loginPagePatch, whatsappPatch, newCustomPage, newCustomForm, newAddon.`,
        },
        { role: 'user', content: opts.promptText },
      ],
    }),
  });
  if (!resp.ok) {
    const body = await resp.text().catch(() => '');
    throw Object.assign(
      new Error(
        `${opts.providerLabel} returned HTTP ${resp.status}. ${body.slice(0, 140) || 'Try Free Gemini AI instead.'}`
      ),
      { statusCode: 502 }
    );
  }
  const data = (await resp.json().catch(() => ({}))) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content || '';
  if (!text) {
    throw Object.assign(new Error(`${opts.providerLabel} returned an empty response.`), {
      statusCode: 502,
    });
  }
  return { text, model: opts.model };
}

export async function generateAiSiteEdit(params: {
  provider: AiBuilderProviderId;
  prompt: string;
  focus: AiFocusArea;
  currentBrand: string;
  currentHomeTheme: string;
}): Promise<
  | { ok: true; plan: AiSiteEditPlan }
  | { ok: false; status: number; error: string }
> {
  const promptText = [
    `Platform brand: ${params.currentBrand}`,
    `Current Home theme: ${params.currentHomeTheme}`,
    `Requested focus area: ${params.focus}`,
    `Administrator instruction: ${params.prompt}`,
  ].join('\n');

  try {
    let raw: { text: string; model: string };
    if (params.provider === 'opencode') {
      raw = await generateWithOpenAiCompatible({
        providerLabel: 'OpenCode AI',
        apiKeyEnv: 'OPENCODE_API_KEY',
        baseUrl:
          process.env.OPENCODE_BASE_URL?.trim() ||
          'https://api.opencode.ai/v1/chat/completions',
        model: process.env.OPENCODE_MODEL?.trim() || 'opencode/big-pickle',
        promptText,
      });
    } else if (params.provider === 'kilo') {
      raw = await generateWithOpenAiCompatible({
        providerLabel: 'Kilo AI',
        apiKeyEnv: 'KILO_API_KEY',
        baseUrl:
          process.env.KILO_BASE_URL?.trim() ||
          'https://api.kilo.ai/api/gateway/chat/completions',
        model: process.env.KILO_MODEL?.trim() || 'kilo/auto-free',
        promptText,
      });
    } else {
      raw = await generateWithGemini(promptText);
    }

    const plan = parseAndSanitizeAiEditPlan(raw.text, params.provider, raw.model);
    if (!plan) {
      return {
        ok: false,
        status: 502,
        error: 'The AI engine returned an invalid plan format. Try rephrasing your prompt.',
      };
    }
    return { ok: true, plan };
  } catch (err) {
    const status =
      err && typeof err === 'object' && 'statusCode' in err && typeof err.statusCode === 'number'
        ? err.statusCode
        : 502;
    const message = err instanceof Error ? err.message : 'Unable to reach AI builder provider.';
    return { ok: false, status, error: message };
  }
}
