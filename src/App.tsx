import React, { useState, useEffect } from 'react';
import { Brain, ChevronDown, Crown, Sparkles } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import BrainSource, { sourceSections, type SourceModule } from '@/components/features/BrainSource';
import { Tab } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import { getUserSubscription } from '@/services/userSubscription.service';
import type { UserSubscription } from '@/types';
import Login from '@/components/auth/Login';
import PlannerDashboard from '@/components/features/PlannerDashboard';
import '@/styles/planner.css';
import WatchView from '@/components/features/WatchView';
import DateNightView from '@/components/features/DateNightView';
import MoneyView from '@/components/features/MoneyView';
import VaultView from '@/components/features/VaultView';
import TravelView from '@/components/features/TravelView';
import SubscriptionsView from '@/components/features/SubscriptionsView';
import SubscriptionPlansView from '@/components/features/SubscriptionPlansView';
import JournalView from '@/components/features/JournalView';
import IdeaInboxView from '@/components/features/IdeaInboxView';
import ProfileModal from './components/features/ProfileModal';

const BrainView = React.lazy(() => import('@/components/features/BrainView'));

const App: React.FC = () => {
  const { isAuthenticated, isLoading, user, logout } = useAuth();
  const [searchParams] = useSearchParams();
  const sourceParam = searchParams.get('source');
  const source = sourceParam && Object.hasOwn(sourceSections, sourceParam) ? sourceParam as SourceModule : null;
  const recordId = searchParams.get('record');
  const sourceTab = searchParams.get('section') === 'vault' ? Tab.Vault : source && Tab[sourceSections[source]];
  const [activeTab, setActiveTab] = useState<Tab>(sourceTab || (searchParams.has('google-calendar') ? Tab.Brain : Tab.Dashboard));
  useEffect(() => {
    if (sourceTab) setActiveTab(sourceTab);
  }, [sourceTab, recordId]);
  const [userSubscription, setUserSubscription] = useState<UserSubscription | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Fetch user subscription
  useEffect(() => {
    if (isAuthenticated) {
      fetchSubscription();
    }
  }, [isAuthenticated]);

  const fetchSubscription = async () => {
    try {
      const response = await getUserSubscription();
      setUserSubscription(response.data);
    } catch (err) {
      console.error('Error fetching subscription:', err);
      // Default to FREE if fetch fails
      setUserSubscription({
        plan: 'FREE',
        billingCycle: 'NONE',
        price: 0,
        startedAt: null,
        expiresAt: null,
        isActive: true,
        daysRemaining: null
      });
    }
  };

  const primaryTabs: Array<[Tab, string]> = [
    [Tab.Dashboard, 'Today'], [Tab.Money, 'Money'], [Tab.Journal, 'Journal'],
    [Tab.Entertainment, 'Watchlist'], [Tab.Travel, 'Travel'], [Tab.Ideas, 'Ideas'],
  ];
  const extraTabs: Array<[Tab, string]> = [
    [Tab.Vault, 'Vault & docs'], [Tab.Dates, 'Dates & gifting'],
    [Tab.Subscriptions, 'Subscriptions'], [Tab.SubscriptionPlans, 'Plans'],
  ];
  const canUseBrain = userSubscription?.plan === 'LIFETIME';
  if (canUseBrain) extraTabs.unshift([Tab.Brain, 'AI Brain']);

  // Show loading state
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0B0F17]">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 shadow-lg shadow-purple-500/20 mb-4 animate-pulse">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  // Show login if not authenticated
  if (!isAuthenticated) {
    return <Login />;
  }

  return (
    <div className="lifeos-shell">
      <header className="planner-nav">
        <div className="planner-nav-inner">
          <button type="button" className="planner-brand" aria-label="LifeOS home" title="LifeOS" onClick={() => setActiveTab(Tab.Dashboard)}>
            <span className="planner-brand-mark" aria-hidden="true"><i/><i/><i/></span>
          </button>
          <nav aria-label="LifeOS sections" className="planner-tabs">
            {primaryTabs.map(([tab, label]) => <button key={tab} type="button" aria-current={activeTab === tab ? 'page' : undefined} onClick={() => setActiveTab(tab)}>{label}</button>)}
          </nav>
          <div className="planner-nav-actions">
            <details className="planner-more">
              <summary className={extraTabs.some(([tab]) => tab === activeTab) ? 'is-current' : ''}>More <ChevronDown size={14}/></summary>
              <div className="planner-menu">
                {extraTabs.map(([tab, label]) => <button key={tab} type="button" aria-current={activeTab === tab ? 'page' : undefined} onClick={(e) => {e.currentTarget.closest('details')?.removeAttribute('open'); setActiveTab(tab);}}>{label}</button>)}
                <button type="button" onClick={(e) => { e.currentTarget.closest('details')?.removeAttribute('open'); logout(); }}>Log out</button>
              </div>
            </details>
            <button type="button" className="planner-profile" aria-label="Open profile" onClick={() => setIsProfileOpen(true)}>
              {user?.profileImage ? <img src={typeof user.profileImage === 'string' ? user.profileImage : user.profileImage.url} alt=""/> : (user?.name || 'U').slice(0,1).toUpperCase()}
            </button>
          </div>
        </div>
      </header>
        {/* Scrollable Canvas */}
        <main data-brain={activeTab === Tab.Brain && canUseBrain ? "" : undefined} data-planner={activeTab === Tab.Dashboard ? "" : undefined} className={`lifeos-view flex-1 min-h-0 ${activeTab === Tab.Brain ? 'overflow-hidden flex flex-col' : 'overflow-y-auto'} custom-scrollbar relative z-10`}>
          <div className={`${activeTab === Tab.Brain ? 'flex-1 min-h-0 flex flex-col w-full' : ''} max-w-7xl mx-auto p-4 sm:p-6 md:p-8 lg:p-10`}>
            <div className={`animate-enter ${activeTab === Tab.Brain ? 'flex-1 min-h-0 flex flex-col' : ''}`}>
              {source && recordId && activeTab === sourceTab && <BrainSource module={source} id={recordId} />}
              {activeTab === Tab.Dashboard && <PlannerDashboard setActiveTab={setActiveTab} canUseBrain={canUseBrain} />}
              {activeTab === Tab.Entertainment && <WatchView />}
              {activeTab === Tab.Dates && <DateNightView />}
              {activeTab === Tab.Money && <MoneyView />}
              {activeTab === Tab.Vault && <VaultView setActiveTab={setActiveTab}
                initialSection={searchParams.get('documents') === '1' ? 'docs' : 'creds'} />}
              {activeTab === Tab.Travel && <TravelView />}
              {activeTab === Tab.Subscriptions && <SubscriptionsView />}
              {activeTab === Tab.SubscriptionPlans && <SubscriptionPlansView />}
              {activeTab === Tab.Journal && <JournalView setActiveTab={setActiveTab} />}
              {activeTab === Tab.Ideas && <IdeaInboxView />}
              {activeTab === Tab.Brain && (
                userSubscription?.plan === 'LIFETIME' ? (
                  <React.Suspense fallback={<div className="brain-loading" role="status">Loading AI Brain…</div>}>
                    <BrainView />
                  </React.Suspense>
                ) : (
                  <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8 bg-[#0F131F]/60 backdrop-blur-xl border border-white/10 rounded-2xl max-w-xl mx-auto">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20 mb-6">
                      <Brain className="w-8 h-8 text-white" />
                    </div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold mb-3">
                      <Crown className="w-3.5 h-3.5" />
                      Lifetime Exclusive
                    </div>
                    <h2 className="text-2xl font-bold text-white mb-2">AI Brain is Locked</h2>
                    <p className="text-gray-400 text-sm max-w-md mb-6">
                      AI Brain is an autonomous intelligent agent available exclusively to Lifetime plan members. Upgrade to get unlimited AI assistance across all your modules.
                    </p>
                    <button
                      onClick={() => setActiveTab(Tab.SubscriptionPlans)}
                      className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white font-semibold text-sm hover:opacity-90 transition-all shadow-lg shadow-amber-500/20 flex items-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      View Lifetime Plan
                    </button>
                  </div>
                )
              )}
            </div>
          </div>
        </main>
      {/* Profile Modal */}
      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
      />
    </div>
  );
};

export default App;
