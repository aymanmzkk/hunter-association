import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { useToast } from '../context/AppContext';
import { Button, ConfirmDialog, ErrorState, Loading } from '../components/ui';
import { ProfileView } from '../components/ProfileView';
import { HunterForm } from '../components/HunterForm';
import type { HunterProfile } from '../types';

export default function HunterProfilePage() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useAsync(() => api.get<HunterProfile>(`/hunters/${id}`), [id]);
  const [editOpen, setEditOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? 'Hunter not found'} onRetry={reload} />;

  async function remove() {
    setBusy(true);
    try { await api.del(`/hunters/${data!.id}`); toast('success', `${data!.fullName} was removed`); nav('/hunters'); }
    catch (e) { toast('error', (e as Error).message); setBusy(false); }
  }

  return (
    <>
      <Link to="/hunters" className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] text-muted hover:text-gold"><ArrowLeft size={14} /> Back to registry</Link>
      <ProfileView h={data} actions={<>
        <Button size="sm" icon={Pencil} onClick={() => setEditOpen(true)}>Edit record</Button>
        <Button size="sm" variant="danger" icon={Trash2} onClick={() => setConfirm(true)}>Delete</Button>
      </>} />
      <HunterForm open={editOpen} hunter={data} onClose={() => setEditOpen(false)} onSaved={(h) => { setEditOpen(false); setData(h); }} />
      <ConfirmDialog open={confirm} danger busy={busy} title={`Delete ${data.fullName}?`} confirmLabel="Delete Hunter" onClose={() => setConfirm(false)} onConfirm={remove}
        message={<>This permanently removes the Hunter, their license, assignments, achievements and XP history. This cannot be undone.</>} />
    </>
  );
}
