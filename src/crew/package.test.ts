import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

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
    expect(p.api).toEqual([]);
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
