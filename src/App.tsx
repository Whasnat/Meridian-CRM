import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { Menu, Plus, Search, X } from 'lucide-react';
import { auth, authFetch, logOut } from './lib/firebase.ts';
import {
  DEAL_STAGE_DEFAULT_PROBABILITY,
  type CompanyRecord,
  type ContactRecord,
  type CrmBootstrapResponse,
  type DealRecord,
  type DealStage,
  type ForecastSummary,
  type WorkspaceUser,
} from './shared/types.ts';
import { AuthScreen } from './components/AuthScreen.tsx';
import { Sidebar, type NavSection } from './components/Sidebar.tsx';
import { PipelineView } from './components/PipelineView.tsx';
import { ForecastView } from './components/ForecastView.tsx';
import { CompaniesView } from './components/CompaniesView.tsx';
import { ContactsView } from './components/ContactsView.tsx';
import { DealDrawer } from './components/DealDrawer.tsx';
import { CompanyDrawer } from './components/CompanyDrawer.tsx';
import {
  CompanyModal,
  ContactModal,
  NewDealModal,
  type CompanyPayload,
  type ContactPayload,
  type NewDealPayload,
} from './components/Modals.tsx';

const SECTION_TITLES: Record<NavSection, string> = {
  pipeline: 'Deal Pipeline',
  forecast: 'Quarterly Forecast',
  companies: 'Companies',
  contacts: 'Contacts',
};

const EMPTY_FORECAST: ForecastSummary = {
  totalOpenPipeline: 0,
  weightedOpenPipeline: 0,
  closedWonTotal: 0,
  closedLostTotal: 0,
  projectedTotal: 0,
  openDealCount: 0,
  closedWonCount: 0,
  closedLostCount: 0,
  winRate: 0,
  avgDealSize: 0,
  quarters: [],
  byStage: [],
  byType: [],
};

async function readJsonError(res: Response, fallback: string): Promise<string> {
  try {
    const body = (await res.json()) as { error?: string };
    return body.error || fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [workspaceUser, setWorkspaceUser] = useState<WorkspaceUser | null>(null);
  const [companies, setCompanies] = useState<CompanyRecord[]>([]);
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [deals, setDeals] = useState<DealRecord[]>([]);
  const [forecast, setForecast] = useState<ForecastSummary>(EMPTY_FORECAST);

  const [loadingData, setLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('pipeline');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedQuarter, setSelectedQuarter] = useState<string>('All');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Slide-over drawers
  const [activeDealId, setActiveDealId] = useState<number | null>(null);
  const [activeCompanyId, setActiveCompanyId] = useState<number | null>(null);

  // Modals
  const [dealModalState, setDealModalState] = useState<{
    open: boolean;
    defaultCompanyId?: number | null;
    defaultStage?: DealStage;
  }>({ open: false });

  const [companyModalState, setCompanyModalState] = useState<{
    open: boolean;
    existing?: CompanyRecord | null;
  }>({ open: false });

  const [contactModalState, setContactModalState] = useState<{
    open: boolean;
    existing?: ContactRecord | null;
    defaultCompanyId?: number | null;
  }>({ open: false });

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const loadWorkspace = useCallback(async () => {
    setLoadingData(true);
    setLoadError(null);
    try {
      const res = await authFetch('/api/bootstrap');
      if (!res.ok) {
        throw new Error(await readJsonError(res, 'Failed to load workspace data.'));
      }
      const data = (await res.json()) as CrmBootstrapResponse;
      setWorkspaceUser(data.user);
      setCompanies(data.companies);
      setContacts(data.contacts);
      setDeals(data.deals);
      setForecast(data.forecast);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load workspace data.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setWorkspaceUser(null);
        setCompanies([]);
        setContacts([]);
        setDeals([]);
        setForecast(EMPTY_FORECAST);
        setActiveDealId(null);
        setActiveCompanyId(null);
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (authReady && firebaseUser) {
      loadWorkspace();
    }
  }, [authReady, firebaseUser, loadWorkspace]);

  const handleSignOut = async () => {
    await logOut();
  };

  // CRUD handlers
  const handleCreateDeal = async (payload: NewDealPayload) => {
    const res = await authFetch('/api/deals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await readJsonError(res, 'Failed to create deal.'));
    const data = (await res.json()) as {
      deals: DealRecord[];
      companies: CompanyRecord[];
      contacts: ContactRecord[];
      forecast: ForecastSummary;
    };
    setDeals(data.deals);
    setCompanies(data.companies);
    setContacts(data.contacts);
    setForecast(data.forecast);
    showToast('Deal added to pipeline');
  };

  const handleUpdateDeal = async (dealId: number, payload: Partial<NewDealPayload>) => {
    const res = await authFetch(`/api/deals/${dealId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await readJsonError(res, 'Failed to update deal.'));
    const data = (await res.json()) as {
      deals: DealRecord[];
      companies: CompanyRecord[];
      contacts: ContactRecord[];
      forecast: ForecastSummary;
    };
    setDeals(data.deals);
    setCompanies(data.companies);
    setContacts(data.contacts);
    setForecast(data.forecast);
    showToast('Deal updated');
  };

  const handleMoveDealStage = async (dealId: number, nextStage: DealStage) => {
    const probability = DEAL_STAGE_DEFAULT_PROBABILITY[nextStage];
    try {
      const res = await authFetch(`/api/deals/${dealId}`, {
        method: 'PATCH',
        body: JSON.stringify({ stage: nextStage, probability }),
      });
      if (!res.ok) throw new Error(await readJsonError(res, 'Failed to move deal.'));
      const data = (await res.json()) as {
        deals: DealRecord[];
        companies: CompanyRecord[];
        contacts: ContactRecord[];
        forecast: ForecastSummary;
      };
      setDeals(data.deals);
      setCompanies(data.companies);
      setContacts(data.contacts);
      setForecast(data.forecast);
      showToast(`Moved to ${nextStage}`);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to update deal stage.');
    }
  };

  const handleDeleteDeal = async (dealId: number) => {
    const res = await authFetch(`/api/deals/${dealId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(await readJsonError(res, 'Failed to delete deal.'));
    const data = (await res.json()) as {
      deals: DealRecord[];
      companies: CompanyRecord[];
      contacts: ContactRecord[];
      forecast: ForecastSummary;
    };
    setDeals(data.deals);
    setCompanies(data.companies);
    setContacts(data.contacts);
    setForecast(data.forecast);
    setActiveDealId(null);
    showToast('Deal deleted');
  };

  const handleSaveCompany = async (payload: CompanyPayload) => {
    const existing = companyModalState.existing;
    if (existing) {
      const res = await authFetch(`/api/companies/${existing.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await readJsonError(res, 'Failed to update company.'));
      const data = (await res.json()) as {
        companies: CompanyRecord[];
        deals: DealRecord[];
        forecast: ForecastSummary;
      };
      setCompanies(data.companies);
      setDeals(data.deals);
      setForecast(data.forecast);
      showToast('Company updated');
    } else {
      const res = await authFetch('/api/companies', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await readJsonError(res, 'Failed to create company.'));
      const data = (await res.json()) as { companies: CompanyRecord[] };
      setCompanies(data.companies);
      showToast('Company added');
    }
  };

  const handleDeleteCompany = async (companyId: number) => {
    const res = await authFetch(`/api/companies/${companyId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(await readJsonError(res, 'Failed to delete company.'));
    const data = (await res.json()) as {
      companies: CompanyRecord[];
      contacts: ContactRecord[];
      deals: DealRecord[];
      forecast: ForecastSummary;
    };
    setCompanies(data.companies);
    setContacts(data.contacts);
    setDeals(data.deals);
    setForecast(data.forecast);
    setActiveCompanyId(null);
    showToast('Company deleted');
  };

  const handleSaveContact = async (payload: ContactPayload) => {
    const existing = contactModalState.existing;
    if (existing) {
      const res = await authFetch(`/api/contacts/${existing.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await readJsonError(res, 'Failed to update contact.'));
      const data = (await res.json()) as {
        contacts: ContactRecord[];
        companies: CompanyRecord[];
        deals: DealRecord[];
      };
      setContacts(data.contacts);
      setCompanies(data.companies);
      setDeals(data.deals);
      showToast('Contact updated');
    } else {
      const res = await authFetch('/api/contacts', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await readJsonError(res, 'Failed to create contact.'));
      const data = (await res.json()) as {
        contacts: ContactRecord[];
        companies: CompanyRecord[];
      };
      setContacts(data.contacts);
      setCompanies(data.companies);
      showToast('Contact added');
    }
  };

  const handleDeleteContact = async (contactId: number) => {
    const res = await authFetch(`/api/contacts/${contactId}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(await readJsonError(res, 'Failed to delete contact.'));
    const data = (await res.json()) as {
      contacts: ContactRecord[];
      companies: CompanyRecord[];
      deals: DealRecord[];
    };
    setContacts(data.contacts);
    setCompanies(data.companies);
    setDeals(data.deals);
    showToast('Contact deleted');
  };

  const handlePrimaryAction = () => {
    if (activeSection === 'companies') {
      setCompanyModalState({ open: true, existing: null });
    } else if (activeSection === 'contacts') {
      setContactModalState({ open: true, existing: null, defaultCompanyId: null });
    } else {
      setDealModalState({ open: true, defaultCompanyId: null, defaultStage: 'Prospecting' });
    }
  };

  const primaryActionLabel =
    activeSection === 'companies'
      ? 'New Company'
      : activeSection === 'contacts'
        ? 'New Contact'
        : 'New Deal';

  const searchPlaceholder =
    activeSection === 'companies'
      ? 'Search companies…'
      : activeSection === 'contacts'
        ? 'Search contacts…'
        : 'Search deals or companies…';

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f8f9fb] flex items-center justify-center">
        <p className="text-sm text-slate-500">Loading workspace…</p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthScreen />;
  }

  const activeDeal = activeDealId !== null ? deals.find((d) => d.id === activeDealId) ?? null : null;
  const activeCompany =
    activeCompanyId !== null ? companies.find((c) => c.id === activeCompanyId) ?? null : null;

  const sidebarUser: WorkspaceUser = workspaceUser ?? {
    id: 0,
    uid: firebaseUser.uid,
    email: firebaseUser.email ?? '',
    displayName: firebaseUser.displayName,
    photoUrl: firebaseUser.photoURL,
    hasSeeded: true,
  };

  return (
    <div className="h-screen overflow-hidden flex bg-[#f8f9fb] text-slate-900">
      <Sidebar
        active={activeSection}
        onSelect={(section) => {
          setActiveSection(section);
          setSearchQuery('');
        }}
        user={sidebarUser}
        counts={{
          openDeals: forecast.openDealCount,
          companies: companies.length,
          contacts: contacts.length,
        }}
        onSignOut={handleSignOut}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
        {/* Clean workspace header */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-lg font-semibold text-slate-900 whitespace-nowrap truncate">
              {SECTION_TITLES[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeSection !== 'forecast' && (
              <div className="relative hidden sm:block">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  className="w-56 md:w-64 pl-9 pr-8 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:border-blue-600 focus:outline-none text-slate-900"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handlePrimaryAction}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>{primaryActionLabel}</span>
            </button>
          </div>
        </header>

        {/* Main viewport */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
          {loadError && (
            <div
              role="alert"
              className="mb-5 px-4 py-3 rounded-lg border border-rose-200 bg-rose-50 text-sm text-rose-800 flex items-center justify-between gap-4"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={loadWorkspace}
                className="text-xs font-semibold text-rose-800 underline cursor-pointer whitespace-nowrap"
              >
                Retry
              </button>
            </div>
          )}

          {loadingData && deals.length === 0 && companies.length === 0 ? (
            <div className="space-y-6 animate-pulse">
              <div className="h-[92px] bg-white border border-slate-200 rounded-xl" />
              <div className="h-[360px] bg-white border border-slate-200 rounded-xl" />
            </div>
          ) : (
            <>
              {activeSection === 'pipeline' && (
                <PipelineView
                  deals={deals}
                  searchQuery={searchQuery}
                  selectedQuarter={selectedQuarter}
                  onSelectQuarter={setSelectedQuarter}
                  onOpenDeal={(deal) => setActiveDealId(deal.id)}
                  onOpenCompanyById={(companyId) => setActiveCompanyId(companyId)}
                  onMoveDealStage={handleMoveDealStage}
                  onNewDeal={(defaultStage) =>
                    setDealModalState({ open: true, defaultCompanyId: null, defaultStage })
                  }
                />
              )}

              {activeSection === 'forecast' && (
                <ForecastView
                  forecast={forecast}
                  onSelectQuarterPipeline={(quarter) => {
                    setSelectedQuarter(quarter);
                    setActiveSection('pipeline');
                  }}
                />
              )}

              {activeSection === 'companies' && (
                <CompaniesView
                  companies={companies}
                  searchQuery={searchQuery}
                  onSelectCompany={(company) => setActiveCompanyId(company.id)}
                  onNewCompany={() => setCompanyModalState({ open: true, existing: null })}
                />
              )}

              {activeSection === 'contacts' && (
                <ContactsView
                  contacts={contacts}
                  companies={companies}
                  searchQuery={searchQuery}
                  onEditContact={(contact) =>
                    setContactModalState({ open: true, existing: contact, defaultCompanyId: null })
                  }
                  onDeleteContact={handleDeleteContact}
                  onOpenCompanyById={(companyId) => setActiveCompanyId(companyId)}
                  onNewContact={() =>
                    setContactModalState({ open: true, existing: null, defaultCompanyId: null })
                  }
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Drawers */}
      {activeDeal && (
        <DealDrawer
          deal={activeDeal}
          companies={companies}
          contacts={contacts}
          onClose={() => setActiveDealId(null)}
          onUpdate={handleUpdateDeal}
          onDelete={handleDeleteDeal}
          onOpenCompanyById={(companyId) => {
            setActiveDealId(null);
            setActiveCompanyId(companyId);
          }}
        />
      )}

      {activeCompany && (
        <CompanyDrawer
          company={activeCompany}
          contacts={contacts}
          deals={deals}
          onClose={() => setActiveCompanyId(null)}
          onEditCompany={(company) => setCompanyModalState({ open: true, existing: company })}
          onDeleteCompany={handleDeleteCompany}
          onAddContact={(companyId) =>
            setContactModalState({ open: true, existing: null, defaultCompanyId: companyId })
          }
          onAddDeal={(companyId) =>
            setDealModalState({
              open: true,
              defaultCompanyId: companyId,
              defaultStage: 'Prospecting',
            })
          }
          onOpenDeal={(deal) => setActiveDealId(deal.id)}
        />
      )}

      {/* Modals */}
      {dealModalState.open && (
        <NewDealModal
          companies={companies}
          contacts={contacts}
          defaultCompanyId={dealModalState.defaultCompanyId}
          defaultStage={dealModalState.defaultStage}
          onClose={() => setDealModalState({ open: false })}
          onSubmit={handleCreateDeal}
        />
      )}

      {companyModalState.open && (
        <CompanyModal
          existing={companyModalState.existing}
          onClose={() => setCompanyModalState({ open: false })}
          onSubmit={handleSaveCompany}
        />
      )}

      {contactModalState.open && (
        <ContactModal
          companies={companies}
          existing={contactModalState.existing}
          defaultCompanyId={contactModalState.defaultCompanyId}
          onClose={() => setContactModalState({ open: false })}
          onSubmit={handleSaveContact}
        />
      )}

      {/* Subtle toast feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-slate-900 text-white text-xs font-medium shadow-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
