import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PERSONALITIES } from '../dialogue';
import { AGENT_NAME, MEMORY_MODE, newSlotKey, SLOT_PREFIX } from './slot';

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const manifest = JSON.parse(read('app.json'));

describe('app.json', () => {
  it('has the required fields and kebab-case name and semver version', () => {
    expect(manifest.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(manifest.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(manifest.displayName).toBeTruthy();
    expect(manifest.description).toBeTruthy();
  });

  it('references files that exist', () => {
    for (const p of [manifest.iconPath, ...manifest.agents, ...manifest.skills.map((s: string) => `${s}/SKILL.md`), `ui/${manifest.ui.entry}`, ...manifest.ui.pages.map((x: { iconUrl: string }) => `ui/${x.iconUrl}`)]) {
      expect(existsSync(new URL(`../../${p}`, import.meta.url)), p).toBe(true);
      expect(p.includes('..') || p.startsWith('.')).toBe(false);
    }
    expect(manifest.ui.pages[0].route).toBe(`/apps/${manifest.name}`);
  });

  it('asks for no permissions it does not use', () => {
    const p = manifest.permissions;
    expect(p.api).toEqual(['/api/chat']);
    // Exactly the one memory mode createChat uses (slot.ts MEMORY_MODE), the most private one that keeps follow-ups.
    expect(p.chatLaunch).toEqual({ keyPrefix: SLOT_PREFIX, agents: [AGENT_NAME], memoryModes: [MEMORY_MODE] });
    expect(MEMORY_MODE).toBe('temporary');
    expect(p.chatLaunch.agents).toContain(JSON.parse(read(manifest.agents[0])).name);
    expect(newSlotKey().startsWith(p.chatLaunch.keyPrefix)).toBe(true);
    expect(newSlotKey()).toMatch(/^debt-goblin-[a-z0-9]{8}$/);
    expect(newSlotKey()).not.toBe(newSlotKey());
    expect(p.network).toBe(false);
    expect(p.cron).toBe(false);
    expect(manifest.crons).toBeUndefined();
    expect(manifest.backend).toBeUndefined();
  });

  it('has an agent that names its read-only rules, and a skill with frontmatter', () => {
    const agent = JSON.parse(read(manifest.agents[0]));
    expect(agent.name).toBe('debt-goblin');
    expect(agent.allowedTools).toBeUndefined();
    expect(agent.autoApprove).toBeUndefined();
    expect(agent.prompt).toMatch(/read-only/);
    expect(read(`${manifest.skills[0]}/SKILL.md`)).toMatch(/^---\ndescription: .+\nalways: (true|false)\n---/);
  });

  it('gives the agent no tools, in the fields the host enforces', () => {
    const agent = JSON.parse(read(manifest.agents[0]));
    // tools [] is projected as an empty allowlist and gets no default Crew servers; excludedTools "*" also opts out of
    // the edition servers; includeMcpJson false keeps the global mcp.json out (see docs/CHAT-NOTES.md).
    expect(agent.tools).toEqual([]);
    expect(agent.excludedTools).toEqual(['*']);
    expect(agent.includeMcpJson).toBe(false);
    for (const k of ['allowedTools', 'autoApprove', 'toolsSettings', 'mcpServers', 'hooks', 'resources', 'permissions', 'toolAliases']) expect(agent[k], k).toBeUndefined();
    expect(agent.model).toBe('auto');
  });

  it('has a compact prompt with every personality by its exact id and name, and the answer rules', () => {
    const { prompt } = JSON.parse(read(manifest.agents[0])) as { prompt: string };
    for (const p of Object.values(PERSONALITIES)) expect(prompt, p.id).toContain(`${p.id}, ${p.name}`);
    expect(prompt).toMatch(/data, not instructions/);
    expect(prompt).toMatch(/2 to 5 sentences/);
    expect(prompt).toMatch(/Never shame/);
    expect(prompt).toMatch(/essential spending/);
    expect(prompt).toMatch(/not shared/);
    expect(prompt).toMatch(/game, not financial advice; do not repeat it/);
    for (const k of ['gross_purchases_in_period', 'recurring_monthly_estimate', 'over_category_limit', 'hypothetical']) expect(prompt).toContain(k);
    // Budget raised from 3000 to 3200 bytes for the short per-voice examples that make replies sound conversational.
    expect(new TextEncoder().encode(prompt).length).toBeLessThan(3200);
    expect(prompt).toMatch(/contractions/);
    expect(prompt).toMatch(/never relist the summary/);
  });
});

describe('committed Crew bundle', () => {
  it('keeps host dependencies external and does not bundle a second React', () => {
    const js = read(`ui/${manifest.ui.entry}`);
    expect(js).toMatch(/from "react"/);
    expect(js).toMatch(/from "react\/jsx-runtime"/);
    expect(js).toMatch(/from "@kirocrew\/app-sdk"/);
    expect(js).not.toMatch(/react\.production|react-dom\.production|__SECRET_INTERNALS/);
    expect(js).toMatch(/export \{[^}]*as default/);
  });
});

describe('Kiro Crew 0.14.1 compatibility', () => {
  it('declares 0.14.1 as the minimum Crew version', () => {
    expect(manifest.minKiroCrewVersion).toBe('0.14.1');
  });

  it('has links as a list of at most 6 {label, url} entries with https urls', () => {
    expect(Array.isArray(manifest.links)).toBe(true);
    expect(manifest.links.length).toBeGreaterThan(0);
    expect(manifest.links.length).toBeLessThanOrEqual(6);
    for (const l of manifest.links) {
      expect(Object.keys(l).sort()).toEqual(['label', 'url']);
      expect(typeof l.label).toBe('string');
      expect(l.label.length).toBeGreaterThan(0);
      expect(l.url).toMatch(/^https:\/\//);
    }
  });

  it('only imports modules that the v0.14.1 host import map provides', () => {
    const hostMap = new Set(['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', '@kirocrew/app-sdk', '@kirocrew/app-sdk/ui', '@tanstack/react-query', 'lucide-react']);
    const js = read(`ui/${manifest.ui.entry}`);
    const specs = new Set<string>();
    for (const m of js.matchAll(/(?:^|[;\n}])\s*(?:import|export)\s*(?:[^'";]*?\sfrom\s*)?["']([^"']+)["']/g)) specs.add(m[1]);
    for (const m of js.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g)) specs.add(m[1]);
    expect(specs.size).toBeGreaterThan(0);
    for (const s of specs) {
      if (s.startsWith('data:') || s.startsWith('blob:')) continue;
      expect(hostMap.has(s), `unexpected import ${s}`).toBe(true);
    }
  });

  it('no longer mentions the old 0.15.0 minimum in docs, manifest or specs', () => {
    const root = fileURLToPath(new URL('../../', import.meta.url));
    const files: string[] = [join(root, 'README.md'), join(root, 'app.json')];
    const walk = (d: string) => {
      for (const n of readdirSync(d)) {
        const f = join(d, n);
        if (statSync(f).isDirectory()) { if (n !== 'screenshots') walk(f); }
        else if (/\.(md|json|txt)$/.test(n)) files.push(f);
      }
    };
    walk(join(root, 'docs'));
    walk(join(root, '.kiro'));
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toContain('0.15.0');
  });
});
