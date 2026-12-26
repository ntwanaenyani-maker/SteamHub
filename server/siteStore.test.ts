import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizePlatformSettings } from './siteStore.ts';
import { createDefaultSiteConfig } from '../src/data/defaultSiteConfig.ts';

test('sanitizePlatformSettings clamps infrastructure quotas, rejects unsafe nav links, and preserves built-in infrastructure services', () => {
  const base = createDefaultSiteConfig();
  const sanitized = sanitizePlatformSettings({
    ...base,
    infrastructure: {
      environmentLabel: 'staging-za',
      defaultTimezone: 'Africa/Johannesburg',
      defaultLocale: 'en-ZA',
      currencyCode: 'ZAR',
      maxUploadSizeMb: 5000,
      apiRateLimitPerMinute: 1,
      mediaCacheTtlSeconds: 10,
      auditLogRetentionDays: 99999,
      backupFrequency: 'weekly',
      featureFlags: {
        enablePublicPortal: true,
        enableApiAccess: true,
        enableCustomModules: true,
        enableAuditExport: false,
        enableWebhookRetries: true,
        readOnlyMaintenanceMode: true,
      },
      customNavLinks: [
        { id: 'n1', label: 'Bad JS', target: 'javascript:alert(1)', allowedRoles: 'all' },
        { id: 'n2', label: 'Modules', target: '#section:custom_module', allowedRoles: 'all' },
      ],
      customSettings: [
        {
          id: 's1',
          key: 'allow extra!',
          label: 'Allow Extra',
          value: 'yes',
          category: 'Feature',
        },
      ],
      infrastructureModules: [
        {
          id: 'infra-custom-edge',
          name: 'Durban Edge Relay',
          description: 'Local school cache node',
          kind: 'cdn_cache',
          enabled: true,
          builtin: false,
          regionScope: 'KZN',
        },
      ],
    },
  });

  assert.ok(sanitized.infrastructure);
  assert.equal(sanitized.infrastructure!.maxUploadSizeMb, 250);
  assert.equal(sanitized.infrastructure!.apiRateLimitPerMinute, 30);
  assert.equal(sanitized.infrastructure!.mediaCacheTtlSeconds, 60);
  assert.equal(sanitized.infrastructure!.auditLogRetentionDays, 3650);
  assert.equal(sanitized.infrastructure!.featureFlags.readOnlyMaintenanceMode, true);
  assert.equal(sanitized.infrastructure!.customNavLinks.length, 1);
  assert.equal(sanitized.infrastructure!.customNavLinks[0].target, '#section:custom_module');
  assert.equal(sanitized.infrastructure!.customSettings[0].key, 'ALLOW_EXTRA_');
  // Must preserve built-in infrastructure modules alongside the newly added custom module
  assert.ok(
    sanitized.infrastructure!.infrastructureModules.some((m) => m.id === 'infra-custom-edge')
  );
  assert.ok(
    sanitized.infrastructure!.infrastructureModules.some((m) => m.id === 'infra-cdn-cache')
  );
});

test('sanitizePlatformSettings sanitizes customModules and rejects javascript quickActions', () => {
  const base = createDefaultSiteConfig();
  const sanitized = sanitizePlatformSettings({
    ...base,
    customModules: [
      {
        id: 'mod-science-1',
        slug: 'Science Fair!',
        name: 'Science Fair Tracker',
        navLabel: 'Science Fair',
        description: 'Tracks team booth readiness',
        category: 'Learning',
        moduleType: 'tracker',
        enabled: true,
        showInSidebar: true,
        allowedRoles: ['teacher', 'learner'],
        kpis: [{ label: 'Teams', value: '12' }],
        checklistItems: [{ id: 'c1', label: 'Safety sign-off', completed: false }],
        fields: [{ id: 'team', label: 'Team Name', type: 'text', required: true }],
        seedEntries: [
          {
            id: 'e1',
            createdAt: '2026-01-01T00:00:00.000Z',
            status: 'Active',
            values: { 'Team Name': 'Solar Racers' },
          },
        ],
        quickActions: [
          { label: 'Exploit', target: 'javascript:alert(1)' },
          { label: 'Hub', target: '#section:hub' },
        ],
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  });

  assert.ok(sanitized.customModules);
  assert.equal(sanitized.customModules!.length, 1);
  assert.equal(sanitized.customModules![0].slug, 'science-fair');
  assert.deepEqual(sanitized.customModules![0].allowedRoles, ['teacher', 'learner']);
  assert.equal(sanitized.customModules![0].quickActions?.length, 1);
  assert.equal(sanitized.customModules![0].quickActions?.[0].target, '#section:hub');
});

test('sanitizePlatformSettings preserves valid sidebarNavOverrides and page overrides while blocking invalid keys and unsafe links', () => {
  const base = createDefaultSiteConfig();
  const sanitized = sanitizePlatformSettings({
    ...base,
    customAppCategories: ['  Robotics  ', 'Robotics', 'Space Tech'],
    sidebarNavOverrides: {
      school_portal: { label: '  School  ', order: 2, hidden: false },
      settings: { label: 'Admin Config', hidden: true },
      overview: { label: 'X'.repeat(80) },
      ['not_a_real_section' as never]: { label: 'Hacker Menu' },
    },
    sectionPageOverrides: {
      school_portal: {
        title: 'School Portal Home',
        subtitle: 'Custom campus view',
        eyebrow: 'Campus',
      },
      ['invalid_page' as never]: { title: 'Nope' },
    },
    pageDropdownOverrides: {
      school_portal: {
        regions: {
          groupLabel: 'Provinces',
          renamedItems: { Gauteng: 'Gauteng North' },
          customItems: ['Limpopo', 'Limpopo', 'Free State'],
          hiddenItems: ['Old Region'],
        },
      },
    },
    pageCustomItems: {
      school_portal: [
        { id: 'c1', label: 'Bad JS Link', value: 'javascript:alert(1)', kind: 'link' },
        { id: 'c2', label: 'Safe Handbook', value: '#section:digital_library', kind: 'link' },
        { id: 'c3', label: 'Term Notice', value: 'Term 2 starts Monday', kind: 'note' },
      ],
    },
  });

  assert.deepEqual(sanitized.customAppCategories, ['Robotics', 'Space Tech']);
  assert.equal(sanitized.sidebarNavOverrides?.school_portal?.label, 'School');
  assert.equal(sanitized.sidebarNavOverrides?.school_portal?.order, 2);
  assert.equal(sanitized.sidebarNavOverrides?.settings?.label, 'Admin Config');
  assert.equal(sanitized.sidebarNavOverrides?.settings?.hidden, false);
  assert.equal(sanitized.sidebarNavOverrides?.overview?.label?.length, 40);
  assert.equal((sanitized.sidebarNavOverrides as Record<string, unknown>)['not_a_real_section'], undefined);

  assert.equal(sanitized.sectionPageOverrides?.school_portal?.title, 'School Portal Home');
  assert.equal((sanitized.sectionPageOverrides as Record<string, unknown>)['invalid_page'], undefined);

  assert.equal(sanitized.pageDropdownOverrides?.school_portal?.regions?.groupLabel, 'Provinces');
  assert.equal(sanitized.pageDropdownOverrides?.school_portal?.regions?.renamedItems?.Gauteng, 'Gauteng North');
  assert.deepEqual(sanitized.pageDropdownOverrides?.school_portal?.regions?.customItems, ['Limpopo', 'Free State']);

  assert.equal(sanitized.pageCustomItems?.school_portal?.length, 2);
  assert.equal(sanitized.pageCustomItems?.school_portal?.[0].label, 'Safe Handbook');
  assert.equal(sanitized.pageCustomItems?.school_portal?.[1].label, 'Term Notice');
});

test('sanitizePlatformSettings preserves long Lesson Planner ui_labels up to 240 chars', () => {
  const base = createDefaultSiteConfig();
  const longSubtitle = 'A'.repeat(180);
  const sanitized = sanitizePlatformSettings({
    ...base,
    pageDropdownOverrides: {
      ai_lessons: {
        ui_labels: {
          renamedItems: {
            pageTitle: 'Custom Curriculum Builder',
            pageSubtitle: longSubtitle,
            topicLabel: 'Unit Name',
          },
        },
        grade_levels: {
          customItems: ['University Year 1'],
        },
      },
    },
  });

  assert.equal(sanitized.pageDropdownOverrides?.ai_lessons?.ui_labels?.renamedItems?.pageTitle, 'Custom Curriculum Builder');
  assert.equal(sanitized.pageDropdownOverrides?.ai_lessons?.ui_labels?.renamedItems?.pageSubtitle?.length, 180);
  assert.equal(sanitized.pageDropdownOverrides?.ai_lessons?.ui_labels?.renamedItems?.topicLabel, 'Unit Name');
  assert.deepEqual(sanitized.pageDropdownOverrides?.ai_lessons?.grade_levels?.customItems, ['University Year 1']);
});


