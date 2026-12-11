/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AppShell } from './components/AppShell';
import { StandalonePortalView } from './components/business/StandalonePortalView';
import { decodePortalSnapshotToken } from './calculations/businessManagement';
import { useWorkshopStore } from './hooks/useWorkshopStore';
import { useAuth } from './hooks/useAuth';
import { I18nProvider } from './i18n/I18nContext';
import { AdvancedGeometryPage } from './pages/AdvancedGeometryPage';
import { AssistantPage } from './pages/AssistantPage';
import {
  BusinessManagementPage,
  type BusinessSubTab,
} from './pages/BusinessManagementPage';
import { CostingPage } from './pages/CostingPage';
import { CutListPage } from './pages/CutListPage';
import { DashboardPage } from './pages/DashboardPage';
import { DesignStudioPage } from './pages/DesignStudioPage';
import { EdgeBandingPage } from './pages/EdgeBandingPage';
import { HardwarePage } from './pages/HardwarePage';
import { JoineryPage } from './pages/JoineryPage';
import { MaterialsPage } from './pages/MaterialsPage';
import { MeasurePage } from './pages/MeasurePage';
import { OptimizerPage } from './pages/OptimizerPage';
import { PlannerPage } from './pages/PlannerPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { SettingsPage } from './pages/SettingsPage';
import { SignInPage } from './pages/SignInPage';
import { SignUpPage } from './pages/SignUpPage';
import { WorkshopPage } from './pages/WorkshopPage';
import {
  WorkshopIntelligencePage,
  type IntelligenceSubTab,
} from './pages/WorkshopIntelligencePage';
import type {
  AiInnovationSubTab,
  AppTab,
  CostLineItem,
  CutList,
  LengthUnit,
  MaterialEstimateRecord,
  MeasurementRecord,
  StudioSpec,
} from './types/karumate';

export default function App() {
  const store = useWorkshopStore();
  const auth = useAuth();
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [authView, setAuthView] = useState<'signin' | 'signup'>('signin');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [openProjectModal, setOpenProjectModal] = useState(false);
  const [activeCutListId, setActiveCutListId] = useState<string | null>(null);
  const [optimizerCutList, setOptimizerCutList] = useState<CutList | null>(null);
  const [edgeBandingCutList, setEdgeBandingCutList] = useState<CutList | null>(null);
  const [measureInitialRecord, setMeasureInitialRecord] = useState<MeasurementRecord | null>(null);
  const [materialsDraft, setMaterialsDraft] = useState<{
    length: string;
    width: string;
    unit: LengthUnit;
  } | null>(null);
  const [materialsInitialEstimate, setMaterialsInitialEstimate] =
    useState<MaterialEstimateRecord | null>(null);
  const [cutListDraftPart, setCutListDraftPart] = useState<{
    name: string;
    length: number;
    width: number;
    unit: LengthUnit;
  } | null>(null);
  const [draftQuote, setDraftQuote] = useState<{
    title: string;
    projectId: string | null;
    items: CostLineItem[];
  } | null>(null);
  const [intelligenceSubTab, setIntelligenceSubTab] = useState<IntelligenceSubTab | null>(null);
  const [businessSubTab, setBusinessSubTab] = useState<BusinessSubTab | null>(null);
  const [assistantSubTab, setAssistantSubTab] = useState<AiInnovationSubTab | null>(null);
  const [studioSpecDraft, setStudioSpecDraft] = useState<StudioSpec | null>(null);
  const [portalSnapshot, setPortalSnapshot] = useState(() => {
    if (typeof window === 'undefined') return null;
    const token = new URLSearchParams(window.location.search).get('portal');
    return token ? decodePortalSnapshotToken(token) : null;
  });

  const handleOpenAssistant = (subTab: AiInnovationSubTab) => {
    setAssistantSubTab(subTab);
    setActiveTab('assistant');
  };

  const handleOpenSpecInDesignStudio = (spec: StudioSpec) => {
    setStudioSpecDraft(spec);
    setActiveTab('studio');
  };

  const handleOpenIntelligence = (subTab: IntelligenceSubTab) => {
    setIntelligenceSubTab(subTab);
    setActiveTab('intelligence');
  };

  const handleOpenBusiness = (subTab: BusinessSubTab) => {
    setBusinessSubTab(subTab);
    setActiveTab('business');
  };

  const handleStartNewProject = () => {
    setOpenProjectModal(true);
    setActiveTab('projects');
  };

  const handleStartNewCutList = () => {
    setActiveCutListId(null);
    setActiveTab('cutlist');
  };

  const handleOpenProject = (projectId: string) => {
    setSelectedProjectId(projectId);
    setActiveTab('projects');
  };

  const handleOpenCutList = (cutListId: string) => {
    setActiveCutListId(cutListId);
    setActiveTab('cutlist');
  };

  const handleOpenMeasurement = (record: MeasurementRecord) => {
    setMeasureInitialRecord(record);
    setActiveTab('measure');
  };

  const handleOpenMaterialEstimate = (record: MaterialEstimateRecord) => {
    setMaterialsInitialEstimate(record);
    setActiveTab('materials');
  };

  const handleSendMeasureToMaterials = (draft: {
    length: string;
    width: string;
    unit: LengthUnit;
  }) => {
    setMaterialsDraft(draft);
    setActiveTab('materials');
  };

  const handleAddMeasurePartToCutList = (part: {
    name: string;
    length: number;
    width: number;
    unit: LengthUnit;
  }) => {
    setCutListDraftPart(part);
    setActiveTab('cutlist');
  };

  const handleSendToCostCalculator = (
    title: string,
    projectId: string | null,
    items: CostLineItem[]
  ) => {
    setDraftQuote({ title, projectId, items });
    setActiveTab('costing');
  };

  const handleOpenQuoteForProject = (projectId: string) => {
    const project = store.projects.find((p) => p.id === projectId);
    setDraftQuote({
      title: project ? `${project.name} Quote` : 'Project Quote',
      projectId,
      items: [],
    });
    setActiveTab('costing');
  };

  const handleOptimiseCutList = (cutList: CutList) => {
    setOptimizerCutList(cutList);
    setActiveTab('optimizer');
  };

  const handleEdgeBandCutList = (cutList: CutList) => {
    setEdgeBandingCutList(cutList);
    setActiveTab('edgebanding');
  };

  const handleImportAiCutList = async (cutList: CutList) => {
    await store.saveCutList(cutList);
    setActiveCutListId(cutList.id);
    setActiveTab('cutlist');
  };

  const handleExitStandalonePortal = () => {
    setPortalSnapshot(null);
    if (typeof window !== 'undefined') {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.delete('portal');
      window.history.replaceState({}, '', nextUrl.toString());
    }
  };

  if (portalSnapshot) {
    return (
      <StandalonePortalView
        snapshot={portalSnapshot}
        isStandaloneUrl
        onExit={handleExitStandalonePortal}
      />
    );
  }

  if (auth.isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2]">
        <div className="text-center">
          <img src="/logo.png" alt="Woodify" className="h-12 w-12 mx-auto mb-4 rounded-xl animate-pulse" />
          <p className="text-sm text-[#5C524A]">Loading...</p>
        </div>
      </div>
    );
  }

  if (!auth.isAuthenticated) {
    if (authView === 'signin') {
      return (
        <SignInPage
          onSignIn={auth.signIn}
          onSignUp={() => setAuthView('signup')}
        />
      );
    }
    return (
      <SignUpPage
        onSignUp={auth.signUp}
        onSignIn={() => setAuthView('signin')}
      />
    );
  }

  return (
    <I18nProvider language={store.settings.language}>
      <AppShell
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        language={store.settings.language}
        onChangeLanguage={(lang) => void store.updateSettings({ language: lang })}
        user={auth.user}
        onSignOut={auth.signOut}
      >
        {!store.isLoaded ? (
          <div className="space-y-4 py-8">
            <div className="h-32 rounded-2xl bg-[#EFE8DE] animate-pulse" />
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="h-24 rounded-2xl bg-[#EFE8DE] animate-pulse" />
              <div className="h-24 rounded-2xl bg-[#EFE8DE] animate-pulse" />
              <div className="h-24 rounded-2xl bg-[#EFE8DE] animate-pulse" />
              <div className="h-24 rounded-2xl bg-[#EFE8DE] animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardPage
                settings={store.settings}
                projects={store.projects}
                customers={store.customers}
                measurements={store.measurements}
                materialEstimates={store.materialEstimates}
                cutLists={store.cutLists}
                inventory={store.inventory}
                expenses={store.expenses}
                onNavigate={setActiveTab}
                onOpenAssistant={handleOpenAssistant}
                onOpenIntelligence={handleOpenIntelligence}
                onOpenBusiness={handleOpenBusiness}
                onStartNewProject={handleStartNewProject}
                onStartNewCutList={handleStartNewCutList}
                onOpenProject={handleOpenProject}
                onOpenCutList={handleOpenCutList}
                onOpenMeasurement={handleOpenMeasurement}
                onOpenMaterialEstimate={handleOpenMaterialEstimate}
              />
            )}

            {activeTab === 'measure' && (
              <MeasurePage
                defaultUnit={store.settings.defaultLengthUnit}
                defaultWastage={store.settings.defaultWastagePercent}
                projects={store.projects}
                presets={store.materialPresets}
                measurements={store.measurements}
                initialMeasurement={measureInitialRecord}
                onClearInitialMeasurement={() => setMeasureInitialRecord(null)}
                onSaveMeasurement={store.saveMeasurement}
                onDeleteMeasurement={store.deleteMeasurement}
                onSendVoiceEntriesToCutList={handleImportAiCutList}
                onSendToMaterials={handleSendMeasureToMaterials}
                onAddToCutList={handleAddMeasurePartToCutList}
              />
            )}

            {activeTab === 'studio' && (
              <DesignStudioPage
                settings={store.settings}
                presets={store.materialPresets}
                projects={store.projects}
                designTemplates={store.designTemplates}
                initialSpecDraft={studioSpecDraft}
                onClearInitialSpecDraft={() => setStudioSpecDraft(null)}
                onSaveDesignTemplate={store.saveDesignTemplate}
                onDeleteDesignTemplate={store.deleteDesignTemplate}
                onSendToCutList={handleImportAiCutList}
                onSendToOptimizer={handleOptimiseCutList}
                onSendToCostCalculator={handleSendToCostCalculator}
              />
            )}

            {activeTab === 'planner' && (
              <PlannerPage
                defaultUnit={store.settings.defaultLengthUnit}
                defaultWastage={store.settings.defaultWastagePercent}
                presets={store.materialPresets}
                projects={store.projects}
                onSaveMeasurement={store.saveMeasurement}
                onSendToCutList={handleImportAiCutList}
                onSendToOptimizer={handleOptimiseCutList}
              />
            )}

            {activeTab === 'materials' && (
              <MaterialsPage
                defaultUnit={store.settings.defaultLengthUnit}
                defaultWastage={store.settings.defaultWastagePercent}
                presets={store.materialPresets}
                materialEstimates={store.materialEstimates}
                initialDraft={materialsDraft}
                initialEstimateRecord={materialsInitialEstimate}
                onClearInitialDraft={() => setMaterialsDraft(null)}
                onClearInitialEstimateRecord={() => setMaterialsInitialEstimate(null)}
                onSavePreset={store.savePreset}
                onDeletePreset={store.deletePreset}
                onSaveEstimate={store.saveMaterialEstimate}
                onDeleteEstimate={store.deleteMaterialEstimate}
                onSendToCostCalculator={handleSendToCostCalculator}
              />
            )}

            {activeTab === 'cutlist' && (
              <CutListPage
                key={activeCutListId ?? 'new-cutlist'}
                defaultUnit={store.settings.defaultLengthUnit}
                defaultWastage={store.settings.defaultWastagePercent}
                presets={store.materialPresets}
                projects={store.projects}
                cutLists={store.cutLists}
                activeCutListId={activeCutListId}
                draftPart={cutListDraftPart}
                onClearDraftPart={() => setCutListDraftPart(null)}
                onSelectCutList={setActiveCutListId}
                onSaveCutList={store.saveCutList}
                onDeleteCutList={store.deleteCutList}
                onSendToCostCalculator={handleSendToCostCalculator}
                onOptimiseCutList={handleOptimiseCutList}
                onEdgeBandCutList={handleEdgeBandCutList}
              />
            )}

            {activeTab === 'optimizer' && (
              <OptimizerPage
                defaultUnit={store.settings.defaultLengthUnit}
                presets={store.materialPresets}
                cutLists={store.cutLists}
                savedOffcuts={store.savedOffcuts}
                initialCutList={optimizerCutList}
                onClearInitialCutList={() => setOptimizerCutList(null)}
                onSaveOffcut={store.saveOffcut}
                onDeleteOffcut={store.deleteOffcut}
                onSendToCostCalculator={handleSendToCostCalculator}
              />
            )}

            {activeTab === 'joinery' && (
              <JoineryPage defaultUnit={store.settings.defaultLengthUnit} />
            )}

            {activeTab === 'hardware' && (
              <HardwarePage
                defaultUnit={store.settings.defaultLengthUnit}
                onSendToCostCalculator={handleSendToCostCalculator}
              />
            )}

            {activeTab === 'edgebanding' && (
              <EdgeBandingPage
                defaultUnit={store.settings.defaultLengthUnit}
                cutLists={store.cutLists}
                initialCutList={edgeBandingCutList}
                onClearInitialCutList={() => setEdgeBandingCutList(null)}
                onSendToCostCalculator={handleSendToCostCalculator}
              />
            )}

            {activeTab === 'geometry' && (
              <AdvancedGeometryPage defaultUnit={store.settings.defaultLengthUnit} />
            )}

            {activeTab === 'assistant' && (
              <AssistantPage
                language={store.settings.language}
                defaultUnit={store.settings.defaultLengthUnit}
                defaultWastage={store.settings.defaultWastagePercent}
                presets={store.materialPresets}
                projects={store.projects}
                cutLists={store.cutLists}
                inventory={store.inventory}
                costEstimates={store.costEstimates}
                initialSubTab={assistantSubTab}
                onClearInitialSubTab={() => setAssistantSubTab(null)}
                onImportToCutList={handleImportAiCutList}
                onImportToOptimizer={handleOptimiseCutList}
                onOpenInDesignStudio={handleOpenSpecInDesignStudio}
                onOpenTool={setActiveTab}
              />
            )}

            {activeTab === 'projects' && (
              <ProjectsPage
                projects={store.projects}
                customers={store.customers}
                measurements={store.measurements}
                cutLists={store.cutLists}
                costEstimates={store.costEstimates}
                selectedProjectId={selectedProjectId}
                openCreateModalOnMount={openProjectModal}
                onClearCreateModalFlag={() => setOpenProjectModal(false)}
                onSelectProject={setSelectedProjectId}
                onSaveProject={store.saveProject}
                onDeleteProject={store.deleteProject}
                onOpenCutList={handleOpenCutList}
                onOpenQuoteForProject={handleOpenQuoteForProject}
              />
            )}

            {activeTab === 'costing' && (
              <CostingPage
                settings={store.settings}
                presets={store.materialPresets}
                projects={store.projects}
                costEstimates={store.costEstimates}
                draftFromCutList={draftQuote}
                onClearDraftFromCutList={() => setDraftQuote(null)}
                onSaveEstimate={store.saveCostEstimate}
                onDeleteEstimate={store.deleteCostEstimate}
              />
            )}

            {activeTab === 'business' && (
              <BusinessManagementPage
                settings={store.settings}
                customers={store.customers}
                projects={store.projects}
                costEstimates={store.costEstimates}
                expenses={store.expenses}
                suppliers={store.suppliers}
                purchases={store.purchases}
                jobSchedules={store.jobSchedules}
                qualityInspections={store.qualityInspections}
                quotations={store.quotations}
                invoices={store.invoices}
                supplierPrices={store.supplierPrices}
                warranties={store.warranties}
                initialSubTab={businessSubTab}
                onClearInitialSubTab={() => setBusinessSubTab(null)}
                onSaveQuotation={store.saveQuotation}
                onDeleteQuotation={store.deleteQuotation}
                onSaveInvoice={store.saveInvoice}
                onDeleteInvoice={store.deleteInvoice}
                onSaveSupplierPrice={store.saveSupplierPrice}
                onDeleteSupplierPrice={store.deleteSupplierPrice}
                onSaveWarranty={store.saveWarranty}
                onDeleteWarranty={store.deleteWarranty}
              />
            )}

            {activeTab === 'workshop' && (
              <WorkshopPage
                inventory={store.inventory}
                expenses={store.expenses}
                customers={store.customers}
                projects={store.projects}
                onSaveInventoryItem={store.saveInventoryItem}
                onAdjustInventoryQty={store.adjustInventoryQty}
                onDeleteInventoryItem={store.deleteInventoryItem}
                onSaveExpense={store.saveExpense}
                onDeleteExpense={store.deleteExpense}
                onSaveCustomer={store.saveCustomer}
                onDeleteCustomer={store.deleteCustomer}
              />
            )}

            {activeTab === 'intelligence' && (
              <WorkshopIntelligencePage
                defaultUnit={store.settings.defaultLengthUnit}
                presets={store.materialPresets}
                cutLists={store.cutLists}
                projects={store.projects}
                customers={store.customers}
                savedOffcuts={store.savedOffcuts}
                inventory={store.inventory}
                suppliers={store.suppliers}
                purchases={store.purchases}
                jobSchedules={store.jobSchedules}
                qualityInspections={store.qualityInspections}
                initialSubTab={intelligenceSubTab}
                onClearInitialSubTab={() => setIntelligenceSubTab(null)}
                onSaveOffcut={store.saveOffcut}
                onDeleteOffcut={store.deleteOffcut}
                onOpenInOptimizer={handleOptimiseCutList}
                onSaveInventoryItem={store.saveInventoryItem}
                onAdjustInventoryQty={store.adjustInventoryQty}
                onDeleteInventoryItem={store.deleteInventoryItem}
                onSaveSupplier={store.saveSupplier}
                onDeleteSupplier={store.deleteSupplier}
                onSavePurchaseOrder={store.savePurchaseOrder}
                onDeletePurchaseOrder={store.deletePurchaseOrder}
                onSaveExpense={store.saveExpense}
                onSaveJobSchedule={store.saveJobSchedule}
                onDeleteJobSchedule={store.deleteJobSchedule}
                onSaveQualityInspection={store.saveQualityInspection}
                onDeleteQualityInspection={store.deleteQualityInspection}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsPage
                settings={store.settings}
                onUpdateSettings={store.updateSettings}
                onExportBackup={store.exportBackup}
                onImportBackup={store.importBackup}
              />
            )}
          </>
        )}
      </AppShell>
    </I18nProvider>
  );
}
