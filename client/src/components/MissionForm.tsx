import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useToast } from '../context/AppContext';
import { Button, DifficultyBadge, Field, Modal, Select } from './ui';
import { DIFFICULTIES, DIFFICULTY_META, MISSION_CATEGORIES, SUGGESTED_REWARD, XP_BY_DIFFICULTY } from '../lib/domain';
import { fmtInt, toInputDate } from '../lib/format';
import type { Mission } from '../types';

const blank: { title: string; description: string; category: string; difficulty: string; reward: number; deadline: string } = { title: '', description: '', category: 'Investigation', difficulty: 'C', reward: SUGGESTED_REWARD.C, deadline: '' };
type Form = typeof blank;

export function MissionForm({ open, mission, onClose, onSaved }: { open: boolean; mission: Mission | null; onClose: () => void; onSaved: (m: Mission) => void }) {
  const toast = useToast();
  const [f, setF] = useState<Form>(blank);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [busy, setBusy] = useState(false);
  const locked = mission?.status === 'COMPLETED';

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setF(mission ? { title: mission.title, description: mission.description, category: mission.category, difficulty: mission.difficulty, reward: mission.reward, deadline: toInputDate(mission.deadline) } : blank);
  }, [open, mission]);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF((x) => ({ ...x, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };

  async function save() {
    const e: typeof errors = {};
    if (f.title.trim().length < 3) e.title = 'Give the mission a title (3+ characters)';
    if (!(f.reward >= 0)) e.reward = 'Reward must be 0 or more';
    if (!mission && f.deadline && new Date(f.deadline) < new Date(new Date().toDateString())) e.deadline = 'Deadline cannot be in the past';
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const body = { ...f, reward: Number(f.reward), deadline: f.deadline || null };
      const saved = mission ? await api.put<Mission>(`/missions/${mission.id}`, body) : await api.post<Mission>('/missions', body);
      toast('success', mission ? `Mission ${saved.code} updated` : `Mission ${saved.code} posted`);
      onSaved(saved);
    } catch (err) { toast('error', (err as Error).message); } finally { setBusy(false); }
  }

  return (
    <Modal open={open} onClose={onClose} width={640} eyebrow={mission ? `Mission ${mission.code}` : 'New posting'} title={mission ? 'Edit mission' : 'Post a mission'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={save}>{mission ? 'Save changes' : 'Post mission'}</Button></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Title" error={errors.title} className="col-span-2"><input className="input" value={f.title} onChange={(e) => set('title', e.target.value)} aria-invalid={!!errors.title} /></Field>
        <Field label="Category"><Select value={f.category} onChange={(v) => set('category', v)} options={MISSION_CATEGORIES} /></Field>
        <Field label="Deadline" hint="Optional" error={errors.deadline}><input className="input" type="date" value={f.deadline} onChange={(e) => set('deadline', e.target.value)} /></Field>
        <div className="col-span-2">
          <span className="field-label">Difficulty {locked && <span className="normal-case tracking-normal text-muted">— locked: XP already paid</span>}</span>
          <div className="grid grid-cols-6 gap-2">
            {DIFFICULTIES.map((d) => (
              <button key={d} type="button" disabled={locked} onClick={() => { set('difficulty', d); if (!mission) set('reward', SUGGESTED_REWARD[d]); }}
                className="flex flex-col items-center gap-1 rounded-xl border py-2.5 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                style={{ borderColor: f.difficulty === d ? DIFFICULTY_META[d].color : 'var(--line)', background: f.difficulty === d ? `color-mix(in oklab, ${DIFFICULTY_META[d].color} 10%, transparent)` : 'transparent' }}>
                <DifficultyBadge level={d} size={30} />
                <span className="text-[10.5px] text-muted">{DIFFICULTY_META[d].label}</span>
                <span className="font-mono text-[10px] text-gold">+{fmtInt(XP_BY_DIFFICULTY[d])} XP</span>
              </button>
            ))}
          </div>
        </div>
        <Field label="Reward (Jenny)" error={errors.reward} hint={`Suggested for ${f.difficulty}: ${fmtInt(SUGGESTED_REWARD[f.difficulty as keyof typeof SUGGESTED_REWARD])} J`} className="col-span-2">
          <input className="input font-mono" type="number" min={0} step={1000} value={f.reward} onChange={(e) => set('reward', Number(e.target.value))} />
        </Field>
        <Field label="Briefing" className="col-span-2"><textarea className="input" rows={4} value={f.description} onChange={(e) => set('description', e.target.value)} maxLength={2000} /></Field>
      </div>
    </Modal>
  );
}
