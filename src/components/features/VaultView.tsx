import React, { useState, useEffect } from 'react';
import { Shield, FileText, Key, Eye, EyeOff, Copy, Image as IconImage, Plus, Loader2, AlertCircle, Edit2, Trash2, Download, ExternalLink } from 'lucide-react';
import { createVaultItem, getVaultItems, revealPassword, updateVaultItem, deleteVaultItem } from '@/services/vault.service';
import { createVaultDocument, getVaultDocuments, getDocumentSignedUrl, deleteVaultDocument } from '@/services/document.service';
import { useScreenSize } from '@/hooks/useScreenSize';
import { getUserSubscription } from '@/services/userSubscription.service';
import { canAccessFeature } from '@/services/subscriptionLimit.service';
import UpgradePrompt from '@/components/common/UpgradePrompt';
import { Tab, type VaultItem, type CreateVaultItemData, type VaultDocument, type CreateVaultDocumentData } from '@/types';
import CredentialForm from './CredentialForm';
import DocumentForm from './DocumentForm';

interface VaultViewProps {
  setActiveTab?: (tab: Tab) => void;
  initialSection?: 'creds' | 'docs';
}

const VaultView: React.FC<VaultViewProps> = ({ setActiveTab: setAppTab, initialSection = 'creds' }) => {
  const [activeTab, setActiveTab] = useState<'creds' | 'docs'>(initialSection);
  const [userSubscription, setUserSubscription] = useState<any>(null);
  const [isLoadingSubscription, setIsLoadingSubscription] = useState(true);
  const [showVaultUpgradePrompt, setShowVaultUpgradePrompt] = useState(false);
  const [showDocsUpgradePrompt, setShowDocsUpgradePrompt] = useState(false);
  
  // Credentials state
  const [credentials, setCredentials] = useState<VaultItem[]>([]);
  const [isLoadingCreds, setIsLoadingCreds] = useState(false);
  const [isSubmittingCreds, setIsSubmittingCreds] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCredFormOpen, setIsCredFormOpen] = useState(false);
  const [editingCredential, setEditingCredential] = useState<VaultItem | null>(null);
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Documents state
  const [documents, setDocuments] = useState<VaultDocument[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [isSubmittingDocs, setIsSubmittingDocs] = useState(false);
  const [isDocFormOpen, setIsDocFormOpen] = useState(false);
  const [editingDocument, setEditingDocument] = useState<VaultDocument | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const screenSize = useScreenSize();

  // Fetch subscription
  useEffect(() => {
    const fetchSubscription = async () => {
      try {
        setIsLoadingSubscription(true);
        const response = await getUserSubscription();
        console.log('[VaultView] Subscription loaded:', response.data);
        setUserSubscription(response.data);
      } catch (err) {
        console.error('Error fetching subscription:', err);
      } finally {
        setIsLoadingSubscription(false);
      }
    };
    fetchSubscription();
  }, []);

  // Fetch credentials only when credentials tab is active
  const fetchCredentials = async () => {
    if (activeTab !== 'creds') return;
    
    try {
      setIsLoadingCreds(true);
      setError(null);
      const response = await getVaultItems();
      setCredentials(response.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load credentials');
      console.error('Fetch credentials error:', err);
    } finally {
      setIsLoadingCreds(false);
    }
  };

  // Fetch documents only when documents tab is active
  const fetchDocuments = async () => {
    if (activeTab !== 'docs') return;
    
    try {
      setIsLoadingDocs(true);
      setError(null);
      const response = await getVaultDocuments({
        isArchived: false,
        category: categoryFilter || undefined
      });
      setDocuments(response.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load documents');
      console.error('Fetch documents error:', err);
    } finally {
      setIsLoadingDocs(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'creds') {
      fetchCredentials();
    } else if (activeTab === 'docs') {
      fetchDocuments();
    }
  }, [activeTab, categoryFilter]);

  // Credentials handlers
  const handleCreateCredential = async (data: CreateVaultItemData) => {
    try {
      setIsSubmittingCreds(true);
      setError(null);
      await createVaultItem(data);
      setIsCredFormOpen(false);
      fetchCredentials();
    } catch (err: any) {
      setError(err.message || 'Failed to create credential');
      throw err;
    } finally {
      setIsSubmittingCreds(false);
    }
  };

  const handleEditCredential = async (data: CreateVaultItemData) => {
    if (!editingCredential) return;
    
    try {
      setIsSubmittingCreds(true);
      setError(null);
      await updateVaultItem(editingCredential._id, data);
      setIsCredFormOpen(false);
      setEditingCredential(null);
      setRevealedPasswords(prev => {
        const updated = { ...prev };
        delete updated[editingCredential._id];
        return updated;
      });
      fetchCredentials();
    } catch (err: any) {
      setError(err.message || 'Failed to update credential');
      throw err;
    } finally {
      setIsSubmittingCreds(false);
    }
  };

  const handleDeleteCredential = async (id: string) => {
    if (!confirm('Are you sure you want to delete this credential?')) {
      return;
    }

    try {
      await deleteVaultItem(id);
      setRevealedPasswords(prev => {
        const updated = { ...prev };
        delete updated[id];
        return updated;
      });
      fetchCredentials();
    } catch (err: any) {
      setError(err.message || 'Failed to delete credential');
      alert(err.message || 'Failed to delete credential');
    }
  };

  const handleRevealPassword = async (id: string) => {
    if (revealedPasswords[id]) {
      setRevealedPasswords(prev => {
        const updated = { ...prev };
        delete updated[id];
        return updated;
      });
      return;
    }

    try {
      const response = await revealPassword(id);
      setRevealedPasswords(prev => ({
        ...prev,
        [id]: response.data.password
      }));
    } catch (err: any) {
      setError(err.message || 'Failed to reveal password');
      alert(err.message || 'Failed to reveal password');
    }
  };

  const handleCopyPassword = async (id: string) => {
    const password = revealedPasswords[id];
    if (!password) {
      try {
        const response = await revealPassword(id);
        const pwd = response.data.password;
        setRevealedPasswords(prev => ({
          ...prev,
          [id]: pwd
        }));
        await navigator.clipboard.writeText(pwd);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
      } catch (err: any) {
        setError(err.message || 'Failed to copy password');
        alert(err.message || 'Failed to copy password');
      }
    } else {
      await navigator.clipboard.writeText(password);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  // Documents handlers
  const handleCreateDocument = async (data: CreateVaultDocumentData) => {
    try {
      setIsSubmittingDocs(true);
      setError(null);
      await createVaultDocument(data);
      setIsDocFormOpen(false);
      fetchDocuments();
    } catch (err: any) {
      setError(err.message || 'Failed to upload document');
      throw err;
    } finally {
      setIsSubmittingDocs(false);
    }
  };

  const handleEditDocument = async (data: CreateVaultDocumentData) => {
    // Note: Document update functionality not yet implemented in backend
    // For now, treat edit as create (form will handle the state)
    return handleCreateDocument(data);
  };

  const handleDeleteDocument = async (id: string) => {
    if (!confirm('Are you sure you want to delete this document?')) {
      return;
    }

    try {
      await deleteVaultDocument(id);
      fetchDocuments();
    } catch (err: any) {
      setError(err.message || 'Failed to delete document');
      alert(err.message || 'Failed to delete document');
    }
  };

  const handleViewDocument = async (id: string) => {
    try {
      const response = await getDocumentSignedUrl(id);
      // Open signed URL in new tab
      window.open(response.data.signedUrl, '_blank');
    } catch (err: any) {
      setError(err.message || 'Failed to load document');
      alert(err.message || 'Failed to load document');
    }
  };

  const handleDownloadDocument = async (id: string) => {
    try {
      const response = await getDocumentSignedUrl(id);
      // Download the file
      const link = document.createElement('a');
      link.href = response.data.signedUrl;
      link.download = '';
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: any) {
      setError(err.message || 'Failed to download document');
      alert(err.message || 'Failed to download document');
    }
  };

  const getFileIcon = (format?: string) => {
    if (format === 'pdf') {
      return <FileText className="w-6 h-6 text-rose-400" />;
    }
    return <IconImage className="w-6 h-6 text-indigo-400" />;
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return null;
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const openCreateCredForm = () => {
    // Don't check access while subscription is still loading
    if (isLoadingSubscription) {
      return;
    }
  
    const hasAccess = canAccessFeature(userSubscription, 'vault');
    
    if (!hasAccess) {
      setShowVaultUpgradePrompt(true);
      return;
    }
    setEditingCredential(null);
    setIsCredFormOpen(true);
  };

  const openEditCredForm = (credential: VaultItem) => {
    setEditingCredential(credential);
    setIsCredFormOpen(true);
  };

  const openCreateDocForm = () => {
    
    // Don't check access while subscription is still loading
    if (isLoadingSubscription) {
      return;
    }
    
    const hasAccess = canAccessFeature(userSubscription, 'documents');
    
    if (!hasAccess) {
      setShowDocsUpgradePrompt(true);
      return;
    }
    setEditingDocument(null);
    setIsDocFormOpen(true);
  };

  const categories = [
    { value: '', label: 'All Categories' },
    { value: 'identity', label: 'Identity' },
    { value: 'insurance', label: 'Insurance' },
    { value: 'finance', label: 'Finance' },
    { value: 'medical', label: 'Medical' },
    { value: 'property', label: 'Property' },
    { value: 'education', label: 'Education' },
    { value: 'other', label: 'Other' },
  ];

  return (
    <div className={`mx-auto animate-enter ${
      screenSize === 'mobile' ? 'space-y-4' : 'max-w-4xl space-y-8'
    }`}>
      <div className="flex justify-between items-center">
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <h2 className={`font-bold text-white flex items-center gap-2 ${
              screenSize === 'mobile' ? 'text-xl' : 'text-2xl'
            }`}>
              <Shield className={`text-emerald-400 ${screenSize === 'mobile' ? 'w-5 h-5' : 'w-6 h-6'}`} /> 
              <span>Secure Vault</span>
            </h2>
            {/* Mobile: Small add button on the right */}
            {screenSize === 'mobile' && (
              <button
                onClick={activeTab === 'creds' ? openCreateCredForm : openCreateDocForm}
                className="w-8 h-8 rounded-lg bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white flex items-center justify-center transition-all shadow-md shadow-emerald-500/30 flex-shrink-0 ml-3"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className={`text-gray-400 ${screenSize === 'mobile' ? 'text-sm' : ''}`}>Shared credentials and important docs.</p>
        </div>
        {/* Desktop/Tablet: Show button in header */}
        {activeTab === 'creds' && (
          <button
            onClick={openCreateCredForm}
            className="hidden sm:flex bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white px-5 py-2 rounded-xl text-sm font-bold transition-all shadow-lg shadow-emerald-500/20 items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Credential
          </button>
        )}
        {activeTab === 'docs' && (
          <button
            onClick={openCreateDocForm}
            className="hidden sm:flex bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white px-5 py-2 rounded-xl text-sm font-bold transition-all shadow-lg shadow-emerald-500/20 items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Upload Document
          </button>
        )}
      </div>

      {/* Tabs - Horizontal scroll on mobile */}
      <div className={`flex p-1 bg-[#151B28] rounded-xl border border-white/5 ${
        screenSize === 'mobile' ? 'overflow-x-auto scroll-smooth snap-x snap-mandatory w-full scrollbar-hide -mx-4 px-4' : 'w-fit'
      }`}>
        {/* Spacer for proper left padding on mobile */}
        {screenSize === 'mobile' && <div className="w-0.5 flex-shrink-0"></div>}
         <button 
           onClick={() => setActiveTab('creds')}
           className={`px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap snap-start ${activeTab === 'creds' ? 'bg-emerald-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
         >
           Credentials
         </button>
         <button 
           onClick={() => setActiveTab('docs')}
           className={`px-4 sm:px-6 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap snap-start ${activeTab === 'docs' ? 'bg-emerald-600 text-white shadow-lg' : 'text-gray-400 hover:text-white'}`}
         >
           Documents
         </button>
        {/* Spacer for proper right padding on mobile */}
        {screenSize === 'mobile' && <div className="w-0.5 flex-shrink-0"></div>}
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {activeTab === 'creds' ? (
        <div className="grid grid-cols-1 gap-4">
          {isLoadingCreds && credentials.length === 0 ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
            </div>
          ) : credentials.length === 0 ? (
            <div className="border-2 border-dashed border-gray-800 rounded-[1.5rem] flex flex-col items-center justify-center min-h-[300px] text-gray-600 hover:border-emerald-500/50 hover:bg-white/5 transition-all cursor-pointer" onClick={openCreateCredForm}>
              <Key className="w-8 h-8 mb-4 opacity-50" />
              <span className="font-bold">No credentials yet</span>
              <span className="text-sm text-gray-500 mt-2">Click to add your first credential</span>
            </div>
          ) : (
            credentials.map(cred => (
              <div key={cred._id} className={`modern-card group hover:border-emerald-500/30 ${
                screenSize === 'mobile' ? 'p-3' : 'p-4'
              }`}>
                {screenSize === 'mobile' ? (
                  // Mobile: Vertical layout
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-gray-800 flex items-center justify-center flex-shrink-0">
                        <Key className="w-4 h-4 text-gray-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-bold text-white truncate">{cred.title}</h3>
                        {cred.username && (
                          <p className="text-xs text-gray-500 truncate">{cred.username}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <button 
                          onClick={() => handleRevealPassword(cred._id)}
                          className="text-gray-500 hover:text-white transition-colors p-1"
                          title={revealedPasswords[cred._id] ? 'Hide password' : 'Reveal password'}
                        >
                          {revealedPasswords[cred._id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                        <button 
                          onClick={() => handleCopyPassword(cred._id)}
                          className={`transition-colors p-1 ${copiedId === cred._id ? 'text-emerald-400' : 'text-gray-500 hover:text-emerald-400'}`}
                          title="Copy password"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-[#0B0F17] px-3 py-2 rounded border border-gray-700 font-mono text-xs text-gray-300 text-center overflow-hidden">
                        <span className="truncate block">{revealedPasswords[cred._id] || '••••••••••••'}</span>
                      </div>
                      <button
                        onClick={() => openEditCredForm(cred)}
                        className="text-gray-500 hover:text-white transition-colors p-2"
                        title="Edit"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteCredential(cred._id)}
                        className="text-gray-500 hover:text-red-400 transition-colors p-2"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  // Desktop/Tablet: Horizontal layout
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center flex-shrink-0">
                        <Key className="w-5 h-5 text-gray-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-base font-bold text-white truncate">{cred.title}</h3>
                        {cred.username && (
                          <p className="text-xs text-gray-500 truncate">{cred.username}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <div className="bg-[#0B0F17] px-3 py-1.5 rounded border border-gray-700 font-mono text-sm text-gray-300 min-w-[120px] text-center">
                        {revealedPasswords[cred._id] || '••••••••••••'}
                      </div>
                      <button 
                        onClick={() => handleRevealPassword(cred._id)}
                        className="text-gray-500 hover:text-white transition-colors"
                        title={revealedPasswords[cred._id] ? 'Hide password' : 'Reveal password'}
                      >
                        {revealedPasswords[cred._id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button 
                        onClick={() => handleCopyPassword(cred._id)}
                        className={`transition-colors ${copiedId === cred._id ? 'text-emerald-400' : 'text-gray-500 hover:text-emerald-400'}`}
                        title="Copy password"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openEditCredForm(cred)}
                        className="text-gray-500 hover:text-white transition-colors opacity-0 group-hover:opacity-100"
                        title="Edit credential"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteCredential(cred._id)}
                        className="text-gray-500 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                        title="Delete credential"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
             </div>
            ))
          )}
        </div>
      ) : (
        <>
          {/* Category Filter */}
          <div className={`flex gap-2 ${
            screenSize === 'mobile' ? 'overflow-x-auto scroll-smooth snap-x snap-mandatory scrollbar-hide pb-2 -mx-4 px-4' : 'flex-wrap'
          }`}>
            {screenSize === 'mobile' && <div className="w-0.5 flex-shrink-0"></div>}
            {categories.map(cat => (
              <button
                key={cat.value}
                onClick={() => setCategoryFilter(cat.value)}
                className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap snap-start ${
                  categoryFilter === cat.value
                    ? 'bg-emerald-500 text-white'
                    : 'bg-white/5 text-gray-400 hover:bg-white/10'
                }`}
              >
                {cat.label}
              </button>
            ))}
            {screenSize === 'mobile' && <div className="w-0.5 flex-shrink-0"></div>}
          </div>

          {/* Documents Grid */}
          {isLoadingDocs && documents.length === 0 ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
            </div>
          ) : documents.length === 0 ? (
            <div className="border-2 border-dashed border-gray-800 rounded-[1.5rem] flex flex-col items-center justify-center min-h-[300px] text-gray-600 hover:border-emerald-500/50 hover:bg-white/5 transition-all cursor-pointer" onClick={openCreateDocForm}>
              <FileText className="w-8 h-8 mb-4 opacity-50" />
              <span className="font-bold">No documents yet</span>
              <span className="text-sm text-gray-500 mt-2">Click to upload your first document</span>
            </div>
          ) : (
            <div className={`grid gap-4 ${
              screenSize === 'mobile' 
                ? 'grid-cols-1' 
                : screenSize === 'tablet' 
                ? 'grid-cols-2' 
                : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
            }`}>
              {documents.map(doc => (
                <div key={doc._id} className={`modern-card flex flex-col items-center justify-center text-center group hover:bg-[#1A2235] relative ${
                  screenSize === 'mobile' ? 'p-4' : 'p-5'
                }`}>
                  <div className="w-12 h-12 bg-gray-800 rounded-xl flex items-center justify-center mb-3">
                    {getFileIcon(doc.file.format)}
                  </div>
                  <h3 className="font-bold text-white text-sm mb-1 line-clamp-2">{doc.title}</h3>
                  {doc.expiryDate && (
                    <p className="text-xs text-gray-500 mb-2">
                      Expires: {formatDate(doc.expiryDate)}
                    </p>
                  )}
                  {doc.issuedDate && (
                    <p className="text-xs text-gray-500 mb-2">
                      Issued: {formatDate(doc.issuedDate)}
                    </p>
                  )}
                  
                  {/* Action Buttons */}
                  <div className="flex gap-2 mt-3 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleViewDocument(doc._id)}
                      className="p-2 bg-emerald-500/20 hover:bg-emerald-500/30 rounded-lg transition-colors"
                      title="View document"
                    >
                      <ExternalLink className="w-4 h-4 text-emerald-400" />
                    </button>
                    <button
                      onClick={() => handleDownloadDocument(doc._id)}
                      className="p-2 bg-indigo-500/20 hover:bg-indigo-500/30 rounded-lg transition-colors"
                      title="Download document"
                    >
                      <Download className="w-4 h-4 text-indigo-400" />
                    </button>
                    <button
                      onClick={() => handleDeleteDocument(doc._id)}
                      className="p-2 bg-red-500/20 hover:bg-red-500/30 rounded-lg transition-colors"
                      title="Delete document"
                    >
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Credential Form Modal */}
      <CredentialForm
        isOpen={isCredFormOpen}
        onClose={() => {
          setIsCredFormOpen(false);
          setEditingCredential(null);
        }}
        onSubmit={editingCredential ? handleEditCredential : handleCreateCredential}
        credential={editingCredential}
        isLoading={isSubmittingCreds}
      />

      {/* Document Form Modal */}
      <DocumentForm
        isOpen={isDocFormOpen}
        onClose={() => {
          setIsDocFormOpen(false);
          setEditingDocument(null);
        }}
        onSubmit={editingDocument ? handleEditDocument : handleCreateDocument}
        vaultDocument={editingDocument}
        isLoading={isSubmittingDocs}
      />

      {/* Upgrade Prompts - Only render when needed */}
      {showVaultUpgradePrompt && (
        <UpgradePrompt
          isOpen={showVaultUpgradePrompt}
          onClose={() => setShowVaultUpgradePrompt(false)}
          featureName="Vault Credentials"
          currentCount={0}
          limit={0}
          isFeatureBlocked={true}
          onUpgrade={setAppTab ? () => setAppTab(Tab.SubscriptionPlans) : undefined}
        />
      )}
      {showDocsUpgradePrompt && (
        <UpgradePrompt
          isOpen={showDocsUpgradePrompt}
          onClose={() => setShowDocsUpgradePrompt(false)}
          featureName="Vault Documents"
          currentCount={0}
          limit={0}
          isFeatureBlocked={true}
          onUpgrade={setAppTab ? () => setAppTab(Tab.SubscriptionPlans) : undefined}
        />
      )}
    </div>
  );
};

export default VaultView;
