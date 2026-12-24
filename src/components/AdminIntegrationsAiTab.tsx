import React, { useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Send,
  Sparkles,
  Trash2,
  Webhook,
} from 'lucide-react';
import type {
  AiBuilderProviderId,
  AiSiteEditPlan,
  ApiIntegrationKind,
  ApiIntegrationSummary,
  ApiIntegrationTrigger,
  PlatformSettings,
  RoleKey,
} from '../types/steamhub';
import { ROLE_LABELS } from '../utils/rbac';
import { getAuthHeaders } from '../lib/authHeaders';

interface ProviderStatus {
  id: AiBuilderProviderId;
  label: string;
  model: string;
  available: boolean;
  setupHint: string;
}

const ROLE_KEYS = Object.keys(ROLE_LABELS) as RoleKey[];

/* -------------------------------------------------------------------------- */
/* 1. WhatsApp Chat & Engagement Controls                                     */
/* -------------------------------------------------------------------------- */
export const AdminWhatsAppTab: React.FC<{
  draft: PlatformSettings;
  onChangeDraft: (next: PlatformSettings) => void;
  onCommit: (next: PlatformSettings, auditLabel: string) => void;
}> = ({ draft, onChangeDraft, onCommit }) => {
  const wa = draft.whatsapp;

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              WhatsApp support chat widget
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure the floating WhatsApp help composer across logged-in workspaces and the sign-in screen.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onCommit(draft, 'Saved WhatsApp support widget settings')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            Save WhatsApp config
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-5 py-2 border-y border-slate-100 dark:border-slate-800">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={wa.enabled}
              onChange={(e) =>
                onCommit(
                  { ...draft, whatsapp: { ...wa, enabled: e.target.checked } },
                  `${e.target.checked ? 'Enabled' : 'Disabled'} WhatsApp chat widget`
                )
              }
              className="w-4 h-4 accent-[#3B5BDB]"
            />
            Enable floating WhatsApp chat button
          </label>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={wa.showOnLoginPage}
              onChange={(e) =>
                onCommit(
                  { ...draft, whatsapp: { ...wa, showOnLoginPage: e.target.checked } },
                  `${e.target.checked ? 'Shown' : 'Hidden'} WhatsApp chat on Login page`
                )
              }
              className="w-4 h-4 accent-[#3B5BDB]"
            />
            Show on Login Page before sign-in
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="wa-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              WhatsApp number (with country code)
            </label>
            <input
              id="wa-phone"
              value={wa.phoneNumber}
              onChange={(e) =>
                onChangeDraft({ ...draft, whatsapp: { ...wa, phoneNumber: e.target.value } })
              }
              placeholder="+27 11 555 0148"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="wa-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Support desk name
            </label>
            <input
              id="wa-name"
              value={wa.displayName}
              onChange={(e) =>
                onChangeDraft({ ...draft, whatsapp: { ...wa, displayName: e.target.value } })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="wa-btn" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Floating button label
            </label>
            <input
              id="wa-btn"
              value={wa.buttonLabel}
              onChange={(e) =>
                onChangeDraft({ ...draft, whatsapp: { ...wa, buttonLabel: e.target.value } })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label htmlFor="wa-prefill" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Default pre-filled message
            </label>
            <input
              id="wa-prefill"
              value={wa.prefillTemplate}
              onChange={(e) =>
                onChangeDraft({ ...draft, whatsapp: { ...wa, prefillTemplate: e.target.value } })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="wa-welcome" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Greeting inside chat card
            </label>
            <textarea
              id="wa-welcome"
              rows={2}
              value={wa.welcomeMessage}
              onChange={(e) =>
                onChangeDraft({ ...draft, whatsapp: { ...wa, welcomeMessage: e.target.value } })
              }
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Role visibility */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3 text-xs">
          <span className="font-semibold text-slate-600 dark:text-slate-400">Allowed roles:</span>
          <label className="inline-flex items-center gap-1 cursor-pointer">
            <input
              type="checkbox"
              checked={wa.allowedRoles === 'all'}
              onChange={(e) =>
                onCommit(
                  { ...draft, whatsapp: { ...wa, allowedRoles: e.target.checked ? 'all' : ['parent', 'teacher'] } },
                  'Updated WhatsApp role visibility'
                )
              }
            />
            All Roles
          </label>
          {wa.allowedRoles !== 'all' &&
            ROLE_KEYS.filter((r) => r !== 'super_admin' && r !== 'admin').map((rk) => {
              const active = Array.isArray(wa.allowedRoles) && wa.allowedRoles.includes(rk);
              return (
                <label key={rk} className="inline-flex items-center gap-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => {
                      const curr = Array.isArray(wa.allowedRoles) ? wa.allowedRoles : [];
                      const nextRoles = e.target.checked
                        ? [...curr, rk]
                        : curr.filter((x) => x !== rk);
                      onCommit(
                        {
                          ...draft,
                          whatsapp: {
                            ...wa,
                            allowedRoles: nextRoles.length ? nextRoles : ['parent'],
                          },
                        },
                        'Updated WhatsApp role permissions'
                      );
                    }}
                  />
                  {ROLE_LABELS[rk]}
                </label>
              );
            })}
        </div>
      </section>

      {/* Recommended Engagement Controls */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Recommended campus engagement controls
        </h3>
        <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.onboardingChecklistEnabled}
            onChange={(e) =>
              onCommit(
                { ...draft, onboardingChecklistEnabled: e.target.checked },
                `${e.target.checked ? 'Enabled' : 'Disabled'} onboarding checklist`
              )
            }
            className="mt-0.5 w-4 h-4 accent-[#3B5BDB]"
          />
          <span>
            <strong>New-User Onboarding Checklist</strong> — Highlight starter lessons and Custom Pages on Home Page for new learners and parents.
          </span>
        </label>
        <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={draft.quickSupportLinksEnabled}
            onChange={(e) =>
              onCommit(
                { ...draft, quickSupportLinksEnabled: e.target.checked },
                `${e.target.checked ? 'Enabled' : 'Disabled'} quick support directory links`
              )
            }
            className="mt-0.5 w-4 h-4 accent-[#3B5BDB]"
          />
          <span>
            <strong>Quick Campus Support Links</strong> — Display direct links to FAQ Pages and Support Forms inside Home Page footers.
          </span>
        </label>
      </section>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. External API Integrations & Webhooks Hub                                */
/* -------------------------------------------------------------------------- */
export const AdminApiIntegrationsTab: React.FC<{ hasServerAuth: boolean }> = ({
  hasServerAuth,
}) => {
  const [integrations, setIntegrations] = useState<ApiIntegrationSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [kind, setKind] = useState<ApiIntegrationKind>('webhook');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [trigger, setTrigger] = useState<ApiIntegrationTrigger>('form_submitted');
  const [authSecret, setAuthSecret] = useState('');

  const loadList = async () => {
    if (!hasServerAuth) return;
    setLoading(true);
    setError(null);
    try {
      const headers = await getAuthHeaders();
      const resp = await fetch('/api/integrations', { headers, credentials: 'same-origin' });
      const data = await resp.json().catch(() => null);
      if (!resp.ok) {
        setError(data?.error || 'Unable to load API integrations.');
        return;
      }
      setIntegrations(Array.isArray(data?.integrations) ? data.integrations : []);
    } catch {
      setError('Unable to reach server integrations API.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadList();
  }, [hasServerAuth]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const resp = await fetch('/api/integrations', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({
          name,
          kind,
          endpointUrl,
          eventTrigger: trigger,
          ...(authSecret.trim() ? { authSecret: authSecret.trim() } : {}),
        }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok) {
        setError(data?.error || 'Failed to register integration.');
        return;
      }
      setIntegrations((prev) => [data.integration as ApiIntegrationSummary, ...prev]);
      setName('');
      setEndpointUrl('');
      setAuthSecret('');
      setStatusMsg(`Registered integration "${data.integration.name}".`);
    } catch {
      setError('Network error saving integration.');
    }
  };

  const handleToggle = async (item: ApiIntegrationSummary) => {
    setError(null);
    const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
    const resp = await fetch(`/api/integrations/${encodeURIComponent(item.id)}`, {
      method: 'PATCH',
      headers,
      credentials: 'same-origin',
      body: JSON.stringify({ enabled: !item.enabled }),
    });
    const data = await resp.json().catch(() => null);
    if (resp.ok && data?.integration) {
      setIntegrations((prev) =>
        prev.map((x) => (x.id === item.id ? (data.integration as ApiIntegrationSummary) : x))
      );
    }
  };

  const handleTest = async (item: ApiIntegrationSummary) => {
    setError(null);
    setStatusMsg(`Testing ${item.name}…`);
    const headers = await getAuthHeaders();
    const resp = await fetch(`/api/integrations/${encodeURIComponent(item.id)}/test`, {
      method: 'POST',
      headers,
      credentials: 'same-origin',
    });
    const data = await resp.json().catch(() => null);
    if (resp.ok && data?.integration) {
      setIntegrations((prev) =>
        prev.map((x) => (x.id === item.id ? (data.integration as ApiIntegrationSummary) : x))
      );
      setStatusMsg(`${item.name} test result: ${data.statusText}`);
    } else {
      setError(data?.error || 'Integration test failed.');
    }
  };

  const handleDelete = async (item: ApiIntegrationSummary) => {
    const headers = await getAuthHeaders();
    const resp = await fetch(`/api/integrations/${encodeURIComponent(item.id)}`, {
      method: 'DELETE',
      headers,
      credentials: 'same-origin',
    });
    if (resp.ok) {
      setIntegrations((prev) => prev.filter((x) => x.id !== item.id));
    }
  };

  return (
    <div className="space-y-6">
      {!hasServerAuth && (
        <div
          role="note"
          className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-950 dark:text-amber-200"
        >
          You are currently in unauthenticated preview mode. Sign in with your Google Admin account or Staff Password (`director.steamhub`) to manage live server webhooks and masked API credentials.
        </div>
      )}

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            External API & Webhook integrations
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Connect Zapier, n8n, Slack, LMS sync endpoints, or WhatsApp Cloud webhooks. Endpoints must use public HTTPS, and optional Bearer tokens are stored server-side and never sent back to browsers.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-900 px-3 py-2 text-xs text-red-800 dark:text-red-300">
            {error}
          </div>
        )}
        {statusMsg && (
          <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/40 dark:border-emerald-800 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">
            {statusMsg}
          </div>
        )}

        <form onSubmit={handleCreate} className="grid sm:grid-cols-2 gap-3">
          <input
            required
            disabled={!hasServerAuth}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Integration name (e.g. Admissions Slack Webhook)"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 disabled:opacity-50"
          />
          <select
            aria-label="Integration type"
            disabled={!hasServerAuth}
            value={kind}
            onChange={(e) => setKind(e.target.value as ApiIntegrationKind)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 disabled:opacity-50"
          >
            <option value="webhook">JSON Webhook (Zapier / n8n / Slack)</option>
            <option value="rest_api">External REST API</option>
            <option value="whatsapp_cloud">WhatsApp Business Cloud API</option>
            <option value="lms_sync">LMS / Student Roster Sync</option>
            <option value="ai_bridge">External AI Agent Bridge</option>
          </select>
          <input
            required
            type="url"
            disabled={!hasServerAuth}
            value={endpointUrl}
            onChange={(e) => setEndpointUrl(e.target.value)}
            placeholder="https://hooks.example.org/steamhub"
            className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 disabled:opacity-50"
          />
          <select
            aria-label="Event trigger"
            disabled={!hasServerAuth}
            value={trigger}
            onChange={(e) => setTrigger(e.target.value as ApiIntegrationTrigger)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 disabled:opacity-50"
          >
            <option value="form_submitted">On Form Submission</option>
            <option value="user_created">On New User Created</option>
            <option value="quiz_completed">On Quiz Completed</option>
            <option value="all">All Platform Events</option>
            <option value="manual_test">Manual Trigger Only</option>
          </select>
          <input
            type="password"
            disabled={!hasServerAuth}
            value={authSecret}
            onChange={(e) => setAuthSecret(e.target.value)}
            placeholder="Optional Bearer token (stored masked on server)"
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 disabled:opacity-50"
          />
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={!hasServerAuth}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add API integration
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Configured endpoints ({integrations.length})
          </h3>
          {loading && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
        </div>

        {integrations.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">
            No webhooks or external REST integrations registered yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {integrations.map((item) => (
              <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                    <Webhook className="w-3.5 h-3.5 text-[#3B5BDB] shrink-0" aria-hidden="true" />
                    <span>{item.name}</span>
                    <span className="font-normal text-slate-400">
                      · {item.kind} · {item.eventTrigger}
                    </span>
                    {item.hasAuthSecret && (
                      <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                        · Bearer configured
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                    {item.endpointUrl}
                  </div>
                  {item.lastStatus && (
                    <div className="mt-0.5 text-[11px] text-slate-500">
                      Last check: {item.lastStatus}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={() => void handleToggle(item)}
                      className="w-4 h-4 accent-[#3B5BDB]"
                    />
                    Active
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleTest(item)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Test
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item)}
                    aria-label={`Delete ${item.name}`}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. AI Site & Addon Builder (Free Gemini / OpenCode AI / Kilo AI)           */
/* -------------------------------------------------------------------------- */
const STARTER_AI_PROMPTS = [
  'Create a Robotics Club Onboarding custom page with FAQ items and switch Home theme to midnight',
  'Create an AI Study Feedback custom form with rating and comment fields',
  'Update Login Page copy for Term 1 2027 parent and learner enrollment',
  'Build a new custom Exam Proctoring addon module',
];

export const AdminAiBuilderTab: React.FC<{
  draft: PlatformSettings;
  hasServerAuth: boolean;
  onCommit: (next: PlatformSettings, auditLabel: string) => void;
}> = ({ draft, hasServerAuth, onCommit }) => {
  const [providers, setProviders] = useState<ProviderStatus[]>([
    {
      id: 'gemini',
      label: 'Free Gemini AI',
      model: 'gemini-helium',
      available: true,
      setupHint: 'Active server-side via free gemini-helium.',
    },
    {
      id: 'opencode',
      label: 'OpenCode AI',
      model: 'opencode/big-pickle',
      available: false,
      setupHint: 'Requires OPENCODE_API_KEY in server Secrets (or use Free Gemini).',
    },
    {
      id: 'kilo',
      label: 'Kilo AI',
      model: 'kilo/auto-free',
      available: false,
      setupHint: 'Requires KILO_API_KEY in server Secrets (or use Free Gemini).',
    },
  ]);
  const [provider, setProvider] = useState<AiBuilderProviderId>('gemini');
  const [focus, setFocus] = useState<
    'auto' | 'home_page' | 'login_page' | 'custom_page' | 'custom_form' | 'addon' | 'whatsapp'
  >('auto');
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<AiSiteEditPlan | null>(null);
  const [previousSnapshot, setPreviousSnapshot] = useState<PlatformSettings | null>(null);
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!hasServerAuth) return;
    let cancelled = false;
    getAuthHeaders()
      .then((headers) =>
        fetch('/api/ai-builder/providers', { headers, credentials: 'same-origin' })
      )
      .then(async (resp) => {
        if (!resp.ok || cancelled) return;
        const data = await resp.json().catch(() => null);
        if (Array.isArray(data?.providers) && !cancelled) {
          setProviders(data.providers as ProviderStatus[]);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [hasServerAuth]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || !hasServerAuth) return;
    setError(null);
    setAppliedMsg(null);
    setBusy(true);
    try {
      const headers = await getAuthHeaders({ 'Content-Type': 'application/json' });
      const resp = await fetch('/api/ai-builder/generate', {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: JSON.stringify({ provider, focus, prompt }),
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok) {
        setError(data?.error || 'Could not generate AI site edit plan.');
        return;
      }
      setPlan(data.plan as AiSiteEditPlan);
    } catch {
      setError('Unable to reach server AI builder.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyPlan = () => {
    if (!plan) return;
    setPreviousSnapshot(draft);
    let next: PlatformSettings = { ...draft };

    if (plan.homePagePatch) {
      const hp = plan.homePagePatch;
      next = {
        ...next,
        homePage: {
          ...next.homePage,
          ...(hp.theme ? { theme: hp.theme } : {}),
          ...(hp.eyebrow ? { eyebrow: hp.eyebrow } : {}),
          ...(hp.headline ? { headline: hp.headline } : {}),
          ...(hp.subheadline ? { subheadline: hp.subheadline } : {}),
          ...(hp.primaryCtaLabel ? { primaryCtaLabel: hp.primaryCtaLabel } : {}),
          ...(hp.footerNote ? { footerNote: hp.footerNote } : {}),
          sections: [
            ...next.homePage.sections,
            ...(hp.addSections || []).map((s, idx) => ({
              id: `hs-ai-${Date.now().toString(36)}-${idx}`,
              kind: s.kind,
              badge: s.badge,
              title: s.title,
              body: s.body,
              ctaLabel: s.ctaLabel,
              ctaTarget: s.ctaTarget,
              visible: true,
            })),
          ],
          updatedAt: new Date().toISOString(),
        },
      };
    }

    if (plan.loginPagePatch) {
      next = {
        ...next,
        loginPage: {
          ...next.loginPage,
          ...plan.loginPagePatch,
        },
      };
    }

    if (plan.whatsappPatch) {
      next = {
        ...next,
        whatsapp: {
          ...next.whatsapp,
          ...plan.whatsappPatch,
        },
      };
    }

    if (plan.newCustomForm) {
      const fm = plan.newCustomForm;
      const newFormId = `form-ai-${Date.now().toString(36)}`;
      next = {
        ...next,
        customForms: [
          {
            id: newFormId,
            title: fm.title,
            description: fm.description,
            submitLabel: fm.submitLabel,
            successMessage: fm.successMessage,
            published: true,
            fields: fm.fields.map((fld, idx) => ({
              id: `fld-ai-${Date.now().toString(36)}-${idx}`,
              ...fld,
            })),
            updatedAt: new Date().toISOString(),
          },
          ...next.customForms,
        ],
      };
    }

    if (plan.newCustomPage) {
      const pg = plan.newCustomPage;
      next = {
        ...next,
        customPages: [
          {
            id: `page-ai-${Date.now().toString(36)}`,
            slug: pg.slug,
            title: pg.title,
            subtitle: pg.subtitle,
            navLabel: pg.navLabel,
            published: true,
            showInSidebar: pg.showInSidebar !== false,
            allowedRoles: 'all',
            blocks: pg.blocks.map((blk, idx) => ({
              id: `blk-ai-${Date.now().toString(36)}-${idx}`,
              ...blk,
            })),
            updatedAt: new Date().toISOString(),
          },
          ...next.customPages,
        ],
      };
    }

    if (plan.newAddon) {
      const ad = plan.newAddon;
      next = {
        ...next,
        addons: [
          ...next.addons,
          {
            id: `addon-ai-${Date.now().toString(36)}`,
            name: ad.name,
            category: ad.category,
            description: ad.description,
            configSummary: ad.configSummary || 'Created with AI Builder',
            enabled: true,
            builtin: false,
          },
        ],
      };
    }

    onCommit(next, `Applied AI edit (${plan.provider}): ${plan.summary}`);
    setAppliedMsg(`Applied AI changes from ${plan.provider.toUpperCase()}.`);
    setPlan(null);
  };

  return (
    <div className="space-y-6">
      {!hasServerAuth && (
        <div
          role="note"
          className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-950 dark:text-amber-200"
        >
          Sign in with your Google Admin account or Staff Password (`director.steamhub`) to generate live AI edits with Gemini, OpenCode AI, or Kilo AI.
        </div>
      )}

      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Bot className="w-4 h-4 text-[#3B5BDB]" aria-hidden="true" />
              AI Site & Addon Builder
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Edit the Home Page, Login Screen, Custom Pages, Forms, WhatsApp copy, or register new Addons using natural-language instructions.
            </p>
          </div>
          {previousSnapshot && (
            <button
              type="button"
              onClick={() => {
                onCommit(previousSnapshot, 'Reverted last AI Builder change');
                setPreviousSnapshot(null);
                setAppliedMsg('Reverted last AI change cleanly.');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Revert last AI edit
            </button>
          )}
        </div>

        {/* Provider Selector */}
        <div className="grid sm:grid-cols-3 gap-3">
          {providers.map((p) => {
            const active = provider === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setProvider(p.id);
                  setError(null);
                }}
                className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#3B5BDB] ring-2 ring-[#3B5BDB]/20 bg-blue-50/40 dark:bg-blue-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {p.label}
                  </span>
                  <span
                    className={`text-[11px] font-mono ${
                      p.available
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {p.available ? 'Ready' : 'Needs Key'}
                  </span>
                </div>
                <div className="mt-1 text-[11px] font-mono text-slate-500 truncate">{p.model}</div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  {p.setupHint}
                </p>
              </button>
            );
          })}
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-300 flex flex-wrap items-center justify-between gap-2"
          >
            <span>{error}</span>
            {provider !== 'gemini' && (
              <button
                type="button"
                onClick={() => {
                  setProvider('gemini');
                  setError(null);
                }}
                className="rounded-md bg-[#3B5BDB] text-white px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
              >
                Switch to Free Gemini AI
              </button>
            )}
          </div>
        )}

        {appliedMsg && (
          <div
            role="status"
            className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            {appliedMsg}
          </div>
        )}

        <form onSubmit={handleGenerate} className="space-y-3">
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="ai-focus" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Target area
              </label>
              <select
                id="ai-focus"
                value={focus}
                onChange={(e) => setFocus(e.target.value as typeof focus)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="auto">Auto-detect from prompt</option>
                <option value="home_page">Edit Home Page & Theme</option>
                <option value="login_page">Edit Login Page</option>
                <option value="custom_page">Build Custom Page</option>
                <option value="custom_form">Build Custom Form</option>
                <option value="addon">Build New Addon Module</option>
                <option value="whatsapp">Update WhatsApp Support Copy</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Quick starter instructions
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STARTER_AI_PROMPTS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setPrompt(sp)}
                    className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-600 dark:text-slate-300 hover:border-[#3B5BDB] truncate max-w-[260px] cursor-pointer"
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <textarea
            rows={3}
            required
            maxLength={1500}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe what to change or build (e.g., 'Create a Parent Orientation page with an RSVP form and update the login notice banner')"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
          />

          <button
            type="submit"
            disabled={busy || !hasServerAuth || !prompt.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#3B5BDB] hover:bg-[#324FC4] disabled:opacity-50 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            {busy ? 'Generating safe preview…' : `Generate with ${providers.find((p) => p.id === provider)?.label}`}
          </button>
        </form>

        {/* Preview & Apply Plan */}
        {plan && (
          <div className="rounded-xl border border-[#3B5BDB]/40 bg-blue-50/40 dark:bg-blue-950/20 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-mono text-[#3B5BDB] dark:text-[#7493FF]">
                  Preview · {plan.provider.toUpperCase()} ({plan.model})
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {plan.summary}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlan(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={handleApplyPlan}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  Apply AI changes live
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs text-slate-700 dark:text-slate-300">
              {plan.homePagePatch && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] p-3">
                  <div className="font-bold">Home Page updates</div>
                  {plan.homePagePatch.theme && <div>Theme: {plan.homePagePatch.theme}</div>}
                  {plan.homePagePatch.headline && <div>Headline: {plan.homePagePatch.headline}</div>}
                  {plan.homePagePatch.addSections?.length ? (
                    <div>+{plan.homePagePatch.addSections.length} new Home section(s)</div>
                  ) : null}
                </div>
              )}
              {plan.loginPagePatch && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] p-3">
                  <div className="font-bold">Login Page updates</div>
                  {plan.loginPagePatch.title && <div>Title: {plan.loginPagePatch.title}</div>}
                  {plan.loginPagePatch.noticeBanner && (
                    <div>Notice: {plan.loginPagePatch.noticeBanner}</div>
                  )}
                </div>
              )}
              {plan.newCustomPage && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] p-3">
                  <div className="font-bold">New Custom Page: {plan.newCustomPage.title}</div>
                  <div>
                    /{plan.newCustomPage.slug} · {plan.newCustomPage.blocks.length} structured blocks
                  </div>
                </div>
              )}
              {plan.newCustomForm && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] p-3">
                  <div className="font-bold">New Custom Form: {plan.newCustomForm.title}</div>
                  <div>{plan.newCustomForm.fields.length} interactive fields</div>
                </div>
              )}
              {plan.newAddon && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] p-3">
                  <div className="font-bold">New Addon: {plan.newAddon.name}</div>
                  <div>
                    {plan.newAddon.category} · {plan.newAddon.description}
                  </div>
                </div>
              )}
              {plan.whatsappPatch && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] p-3">
                  <div className="font-bold">WhatsApp Support updates</div>
                  {plan.whatsappPatch.welcomeMessage && (
                    <div>Greeting: {plan.whatsappPatch.welcomeMessage}</div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
