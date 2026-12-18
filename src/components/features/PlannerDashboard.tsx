import React, { useEffect, useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight, BookOpen, Brain, CalendarDays, Film, Lightbulb, Plane, Repeat, Wallet } from 'lucide-react';
import { Tab, type DashboardData } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { getDashboard } from '@/services/dashboard.service';

type Props = { setActiveTab: (tab: Tab) => void; canUseBrain: boolean };
const activityTabs = { DIARY: Tab.Journal, TRAVEL: Tab.Travel, MONEY: Tab.Money, IDEA: Tab.Ideas, WATCH: Tab.Entertainment };
const activityNames = { DIARY: 'Journal', TRAVEL: 'Travel', MONEY: 'Money', IDEA: 'Ideas', WATCH: 'Watchlist' };
const when = (days: number) => days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days < 0 ? `${-days}d overdue` : `In ${days} days`;
const dateLabel = (d: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-IN', options).format(d);

export default function PlannerDashboard({ setActiveTab, canUseBrain }: Props) {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState(false);
  const [attempt, retry] = useState(0);
  const [brainPrompt, setBrainPrompt] = useState('');
  useEffect(() => {
    let current = true;
    getDashboard().then(({data}) => { if (current) data ? setData(data) : setError(true); })
      .catch(() => { if (current) setError(true); });
    return () => { current = false; };
  }, [attempt]);
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - (now.getDay() + 6) % 7);
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(d.getDate()+i); return d; });
  const currency = (n: number, code = user?.currency || 'INR') => new Intl.NumberFormat('en-IN', { style: 'currency', currency: code, maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(n);
  const { nextPayment, nextSubscription, nextTrip } = data?.upcoming ?? {};
  const upcoming = [
    ...(nextPayment ? [{ icon: Wallet, title: nextPayment.title, meta: 'Payment · ' + when(nextPayment.dueInDays), amount: currency(nextPayment.amount), days: nextPayment.dueInDays, tab: Tab.Money }] : []),
    ...(nextSubscription ? [{ icon: Repeat, title: nextSubscription.name, meta: 'Renewal · ' + when(nextSubscription.renewsInDays), amount: currency(nextSubscription.amount, nextSubscription.currency), days: nextSubscription.renewsInDays, tab: Tab.Subscriptions }] : []),
    ...(nextTrip ? [{ icon: Plane, title: nextTrip.title, meta: 'Trip · ' + when(nextTrip.startsInDays), amount: '', days: nextTrip.startsInDays, tab: Tab.Travel }] : []),
  ].sort((a,b) => a.days - b.days);
  const money = data?.moneySnapshot;
  const watch = data?.continueWatching;
  const budgetPercent = money && money.monthlyBudget > 0 ? Math.round(100 * money.monthlySpent / money.monthlyBudget) : null;
  const open = (tab: Tab) => () => setActiveTab(tab);
  return (
    <div className="planner">
      <header className="planner-heading">
        <div><p className="planner-eyebrow"><CalendarDays size={14} aria-hidden="true"/> {dateLabel(now, {month:'long', year:'numeric'})}</p>
        <h1>{dateLabel(now, { weekday: 'long', day: 'numeric', month: 'short' })}</h1>
        <p>Your day at a glance.</p></div>
        <button type="button" className="planner-primary" onClick={open(Tab.Journal)}><BookOpen size={16}/> Open journal</button>
      </header>
      <ol className="planner-week" aria-label="This week">
        {week.map((day) => <li key={day.toDateString()} aria-current={day.toDateString() === now.toDateString() ? 'date' : undefined}><span>{dateLabel(day, { weekday:'short' })}</span><strong>{day.getDate()}</strong></li>)}
      </ol>
      {error ? <div className="planner-card" role="alert"><h2>Couldn’t load your overview</h2><p className="planner-muted">Try again to refresh today’s details.</p><button type="button" className="planner-link" onClick={() => {setError(false); retry(n => n+1);}}>Try again <ArrowRight size={14}/></button></div> : !data ? <div className="planner-card planner-muted" role="status">Loading your overview…</div> :
        <div className="planner-grid">
          <section className="planner-card planner-money" aria-labelledby="planner-money">
            <div className="planner-card-head"><h2 id="planner-money"><Wallet size={17}/> Money</h2><button className="planner-link" type="button" onClick={open(Tab.Money)}>Open <ArrowUpRight size={14}/></button></div>
            {money && <><p className="planner-muted">Available balance</p><p className="planner-balance">{currency(money.currentBalance)}</p>
            <dl className="planner-money-values"><div><dt>Spent this month</dt><dd>{currency(money.monthlySpent)}</dd></div><div><dt>Monthly budget</dt><dd>{money.monthlyBudget > 0 ? currency(money.monthlyBudget) : 'Not set'}</dd></div></dl>
            {budgetPercent !== null && <div className="planner-budget"><progress max={100} value={Math.min(100, Math.max(0,budgetPercent))} aria-label="Monthly budget used"/><span>{budgetPercent}% used</span></div>}</>}
          </section>
          <section className="planner-card planner-upcoming" aria-labelledby="planner-upcoming">
            <div className="planner-card-head"><h2 id="planner-upcoming"><CalendarDays size={17}/> Coming up</h2><span className="planner-count">{upcoming.length}</span></div>
            {upcoming.length ? <div>{upcoming.map(({ tab, title, meta, amount, icon: Icon }) => <button key={tab} type="button" className="planner-row" onClick={open(tab)}><span className="planner-row-icon"><Icon size={17}/></span><span className="planner-row-copy"><strong>{title}</strong><small>{meta}</small></span>{amount && <span className="planner-amount">{amount}</span>}<ArrowUpRight size={14} className="planner-row-arrow"/></button>)}</div> : <p className="planner-muted">No upcoming payments, renewals or trips.</p>}
          </section>
          <section className="planner-card planner-activity" aria-labelledby="planner-activity">
            <div className="planner-card-head"><h2 id="planner-activity"><ArrowDownRight size={17}/> Recent activity</h2></div>
            {data.recentActivity.length ? data.recentActivity.slice(0,5).map((item,i) => <button key={item.createdAt+i} type="button" className="planner-row" onClick={open(activityTabs[item.type])}><span className="planner-row-copy"><strong>{item.message}</strong><small>{activityNames[item.type]}</small></span><time dateTime={item.createdAt}>{dateLabel(new Date(item.createdAt), { day:'numeric', month:'short' })}</time></button>) : <p className="planner-muted">New entries will appear here.</p>}
          </section>
          <div className="planner-stack">
            <section className="planner-card"><div className="planner-card-head"><h2><Film size={17}/> Continue watching</h2><button type="button" className="planner-link" onClick={open(Tab.Entertainment)}>Watchlist <ArrowUpRight size={14}/></button></div>
              {watch ? <button type="button" className="planner-row" onClick={open(Tab.Entertainment)}>{watch.poster && <img src={watch.poster} alt="" className="planner-poster"/>}<span className="planner-row-copy"><strong>{watch.title}</strong><small>{[watch.type === 'series' && watch.season && watch.episode ? `S${watch.season} · E${watch.episode}` : watch.type === 'movie' ? 'Movie' : 'Series',watch.platform].filter(Boolean).join(' · ')}</small></span><ArrowRight size={16}/></button> : <p className="planner-muted">Nothing in progress.</p>}
            </section>
            {canUseBrain && <section className="planner-card" aria-label="AI Brain">
              <div className="planner-card-head"><h2><Brain size={17}/> AI Brain</h2></div>
              <form className="planner-brain-form" onSubmit={(event) => { event.preventDefault(); if (brainPrompt.trim()) localStorage.setItem('lifeos_prefill_chat', brainPrompt.trim()); setActiveTab(Tab.Brain); }}>
                <input aria-label="Draft a question for AI Brain" placeholder="Draft a question…" value={brainPrompt} onChange={(event) => setBrainPrompt(event.target.value)}/>
                <button type="submit" className="planner-link">Open <ArrowRight size={14}/></button>
              </form>
            </section>}
            <section className="planner-card"><div className="planner-card-head"><h2>Shortcuts</h2></div><div className="planner-shortcuts"><button type="button" onClick={open(Tab.Ideas)}><Lightbulb size={15}/> Ideas</button><button type="button" onClick={open(Tab.Travel)}><Plane size={15}/> Travel</button><button type="button" onClick={open(Tab.Journal)}><BookOpen size={15}/> Journal</button></div></section>
          </div>
        </div>}
    </div>
  );
}
