import { useEffect, useState } from 'react';
import { api } from '@/api/client';
import { usePlayerStore } from '@/store/playerStore';
import type { Club } from '@/lib/types';

export function SettingsPage() {
  const { profile, load, update } = usePlayerStore();
  const [draft, setDraft] = useState<{
    name: string; handedness: 'right' | 'left';
    currentHandicap: number; goalShort: number; goalLong: number;
    knownFaults: string;
  } | null>(null);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [apiKeyConfigured, setApiKeyConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    if (!profile) load();
    api.get<Club[]>('/clubs').then(setClubs);
    api.get<{ apiKeyConfigured: boolean }>('/coach/status').then((r) => setApiKeyConfigured(r.apiKeyConfigured));
  }, [profile, load]);

  useEffect(() => {
    if (profile && !draft) {
      setDraft({
        name: profile.name,
        handedness: profile.handedness,
        currentHandicap: profile.currentHandicap,
        goalShort: profile.goalHandicapShortTerm,
        goalLong: profile.goalHandicapLongTerm,
        knownFaults: profile.knownFaults.join(', '),
      });
    }
  }, [profile, draft]);

  if (!profile || !draft) return <div className="text-ink/60">Loading…</div>;

  async function saveProfile() {
    if (!draft) return;
    setSavingProfile(true);
    try {
      await update({
        name: draft.name,
        handedness: draft.handedness,
        currentHandicap: Number(draft.currentHandicap),
        goalHandicapShortTerm: Number(draft.goalShort),
        goalHandicapLongTerm: Number(draft.goalLong),
        knownFaults: draft.knownFaults.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1200);
    } finally {
      setSavingProfile(false);
    }
  }

  async function toggleInBag(c: Club) {
    const updated = await api.patch<Club>(`/clubs/${c.id}`, { inBag: !c.inBag });
    setClubs(clubs.map((x) => (x.id === updated.id ? updated : x)));
  }

  return (
    <div className="space-y-4 pb-4">
      <h1 className="text-2xl font-bold">Settings</h1>

      <section className="card space-y-3">
        <h2 className="font-semibold">Profile</h2>
        <div>
          <label className="label">Name</label>
          <input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </div>
        <div>
          <label className="label">Handedness</label>
          <div className="flex gap-2">
            {(['right', 'left'] as const).map((h) => (
              <button key={h}
                className={`chip ${draft.handedness === h ? 'chip-active' : ''}`}
                onClick={() => setDraft({ ...draft, handedness: h })}
              >{h}</button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="label">Handicap</label>
            <input className="input" type="number" value={draft.currentHandicap}
              onChange={(e) => setDraft({ ...draft, currentHandicap: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Goal (3 mo)</label>
            <input className="input" type="number" value={draft.goalShort}
              onChange={(e) => setDraft({ ...draft, goalShort: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label">Goal (12 mo)</label>
            <input className="input" type="number" value={draft.goalLong}
              onChange={(e) => setDraft({ ...draft, goalLong: Number(e.target.value) })} />
          </div>
        </div>
        <div>
          <label className="label">Known faults (comma separated)</label>
          <input className="input" value={draft.knownFaults}
            onChange={(e) => setDraft({ ...draft, knownFaults: e.target.value })} />
        </div>
        <button className="btn-primary" disabled={savingProfile} onClick={saveProfile}>
          {savingProfile ? 'Saving…' : savedFlash ? 'Saved' : 'Save profile'}
        </button>
      </section>

      <section className="card">
        <h2 className="font-semibold mb-2">Bag</h2>
        <ul className="divide-y divide-ink/5">
          {clubs.map((c) => (
            <li key={c.id} className="flex justify-between items-center py-2">
              <div>
                <div className="font-medium">{c.name}</div>
                <div className="text-xs text-ink/60">{c.type}{c.loft ? ` · ${c.loft}°` : ''}</div>
              </div>
              <button className={`chip ${c.inBag ? 'chip-active' : ''}`} onClick={() => toggleInBag(c)}>
                {c.inBag ? 'In bag' : 'Out'}
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2 className="font-semibold mb-1">AI</h2>
        <p className="text-sm text-ink/60">
          Anthropic API key: {apiKeyConfigured === null ? 'checking…' : apiKeyConfigured ? '✓ configured' : 'not set — add ANTHROPIC_API_KEY in .env to enable AI features.'}
        </p>
      </section>
    </div>
  );
}
