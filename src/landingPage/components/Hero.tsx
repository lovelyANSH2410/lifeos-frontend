import { ArrowUpRight, BookOpen, CalendarDays, ShieldCheck, Wallet } from 'lucide-react';

const activity = [{ Icon: BookOpen, name: 'Weekend in the city', detail: 'Journal · Sunday' },
  { Icon: CalendarDays, name: 'Train to Jaipur', detail: 'Travel · 22 December' }];

function DashboardPreview() {
  return (
    <figure className="lifeos-preview" aria-label="Sample LifeOS dashboard">
      <div className="lifeos-preview-navigation">
        <span className="lifeos-preview-wordmark">LifeOS</span>
        <div role="presentation"><span className="current">Today</span><span>Money</span><span>Journal</span></div>
      </div>
      <div className="lifeos-preview-main">
        <div className="lifeos-preview-date"><CalendarDays size={16} aria-hidden="true" /> Monday, 14 December</div>
        <div className="lifeos-preview-balance">
          <div><p><Wallet size={15} aria-hidden="true" /> Available balance</p><strong>₹48,250</strong></div>
          <div className="lifeos-preview-bars" aria-hidden="true">
            {[28, 46, 39, 52, 35, 64, 56, 72, 59, 82, 71, 96].map((height, index) =>
              <span key={index} style={{ height: `${height}%` }} />)}
          </div>
        </div>
        <div className="lifeos-preview-activity">
          <p>Recent activity</p>
          {activity.map(({ Icon, name, detail }) => (
            <div className="lifeos-preview-row" key={name}>
              <span className="lifeos-preview-icon"><Icon size={16} aria-hidden="true" /></span>
              <div><strong>{name}</strong><span>{detail}</span></div>
            </div>
          ))}
        </div>
      </div>
    </figure>
  );
}

export default function Hero() {
  return (
    <section className="lifeos-hero">
      <div className="lifeos-hero-grid">
        <div className="lifeos-hero-content">
          <h1>A place for everything <em>you want to keep.</em></h1>
          <p>Keep your journal, spending, trips, and ideas together. Find what you need without opening five different apps.</p>
          <div className="lifeos-hero-actions">
            <a className="lifeos-hero-primary" href="/dashboard">Get early access <ArrowUpRight size={17} aria-hidden="true" /></a>
            <a className="lifeos-hero-secondary" href="#features">Explore LifeOS</a>
          </div>
          <p className="lifeos-hero-privacy"><ShieldCheck size={16} aria-hidden="true" /> A private space for your life.</p>
        </div>
        <DashboardPreview />
      </div>
    </section>
  );
}
