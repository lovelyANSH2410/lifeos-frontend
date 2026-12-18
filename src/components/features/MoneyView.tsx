import React, { useState } from 'react';
import { Wallet, TrendingUp, TrendingDown, PiggyBank, Users, ShoppingBag, DollarSign, Calendar, AlertCircle } from 'lucide-react';
import MoneyOverviewTab from './money/MoneyOverviewTab';
import IncomeTab from './money/IncomeTab';
import FixedExpensesTab from './money/FixedExpensesTab';
import TransactionsTab from './money/TransactionsTab';
import FundsTab from './money/FundsTab';
import DebtsTab from './money/DebtsTab';
import WishlistTab from './money/WishlistTab';

type MoneyTab = 'overview' | 'income' | 'fixed' | 'transactions' | 'funds' | 'debts' | 'wishlist';

const MoneyView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<MoneyTab>('overview');

  const tabs = [
    { id: 'overview' as MoneyTab, label: 'Overview', icon: Wallet },
    { id: 'income' as MoneyTab, label: 'Income', icon: TrendingUp },
    { id: 'fixed' as MoneyTab, label: 'Fixed Expenses', icon: Calendar },
    { id: 'transactions' as MoneyTab, label: 'Transactions', icon: DollarSign },
    { id: 'funds' as MoneyTab, label: 'Funds', icon: PiggyBank },
    { id: 'debts' as MoneyTab, label: 'Debts', icon: Users },
    { id: 'wishlist' as MoneyTab, label: 'Wishlist', icon: ShoppingBag },
  ];

  return (
    <div className="space-y-5">
      <header className="planner-page-heading">
        <h2>Money</h2>
        <p>Spending, income and upcoming bills.</p>
      </header>
      <nav className="planner-section-tabs" aria-label="Money sections">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-pressed={activeTab === id} onClick={() => setActiveTab(id)}>
            <Icon size={15} aria-hidden="true"/> {label}
          </button>
        ))}
      </nav>

      {/* Tab Content */}
      <div>
        {activeTab === 'overview' && <MoneyOverviewTab />}
        {activeTab === 'income' && <IncomeTab />}
        {activeTab === 'fixed' && <FixedExpensesTab />}
        {activeTab === 'transactions' && <TransactionsTab />}
        {activeTab === 'funds' && <FundsTab />}
        {activeTab === 'debts' && <DebtsTab />}
        {activeTab === 'wishlist' && <WishlistTab />}
      </div>
    </div>
  );
};

export default MoneyView;
