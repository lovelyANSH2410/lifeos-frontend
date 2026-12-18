import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getDiaryEntryById } from '@/services/diary.service';
import { getTransactionById } from '@/services/transaction.service';
import { getTripById } from '@/services/trip.service';
import { useAuth } from '@/contexts/AuthContext';

type Source = { title: string; detail?: string; date?: string; body?: string };

export const sourceSections = { diary: 'Journal', money: 'Money', trips: 'Travel' } as const;
export type SourceModule = keyof typeof sourceSections;

export default function BrainSource({ module, id }: { module: SourceModule; id: string }) {
  const [record, setRecord] = useState<Source>();
  const [error, setError] = useState('');
  const { user } = useAuth();
  const currency = user?.currency || 'INR';

  useEffect(() => {
    let active = true;
    setRecord(undefined);
    setError('');
    const load = async (): Promise<Source> => {
      if (module === 'diary') {
        const { data: entry } = await getDiaryEntryById(id);
        return { title: entry.title || 'Journal entry', date: entry.entryDate, body: entry.content };
      }
      if (module === 'trips') {
        const { data: trip } = await getTripById(id);
        return { title: trip.title, date: trip.startDate, detail: trip.location.city, body: trip.notes };
      }
      const { data: transaction } = await getTransactionById(id);
      const amount = new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(transaction.amount);
      return { title: amount, date: transaction.date, detail: `${transaction.type} · ${transaction.category}`, body: transaction.note };
    };
    load().then(record => { if (active) setRecord(record); }).catch(() => {
      if (active) setError('This record is no longer available.');
    });
    return () => { active = false; };
  }, [module, id, currency]);

  return (
    <section className="mb-5 rounded-xl border border-white/10 p-4 space-y-2">
      <div className="flex justify-between gap-4 text-sm">
        <span>{sourceSections[module]} record</span>
        <Link to="/dashboard" className="underline">Close record</Link>
      </div>
      {error ? <p role="alert">{error}</p> : record ? <>
        <h2 className="font-semibold">{record.title}</h2>
        <p className="text-sm">{[record.detail, record.date && new Date(record.date).toLocaleDateString()].filter(Boolean).join(' · ')}</p>
        {record.body && <p className="whitespace-pre-wrap">{record.body}</p>}
      </> : <p role="status">Loading record…</p>}
    </section>
  );
}
