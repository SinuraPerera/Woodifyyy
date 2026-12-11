export type LengthUnit = 'mm' | 'cm' | 'm' | 'in' | 'ft';
export type LanguageCode = 'en' | 'si' | 'ta';
export type FurnitureType = 'wardrobe' | 'bed' | 'table' | 'door' | 'cupboard' | 'custom';
export type ProjectStatus = 'inquiry' | 'quoted' | 'in_progress' | 'completed';
export type MaterialCategory = 'plywood' | 'mdf' | 'melamine' | 'timber' | 'hardware' | 'other';
export type PricingMode = 'markup' | 'margin';
export type GrainLock = 'none' | 'length' | 'width';

export type StudioFurnitureType =
  | 'wardrobe'
  | 'kitchen_cupboard'
  | 'office_table'
  | 'bed'
  | 'bookshelf'
  | 'shoe_rack'
  | 'drawer_chest'
  | 'tv_cabinet'
  | 'custom';

export type StudioJoineryConstruction = 'between_sides' | 'over_sides';
export type StudioBaseStyle = 'plinth' | 'tapered_legs' | 'straight_legs' | 'flush';
export type StudioDoorStyle = 'inset' | 'overlay';
export type StudioBackMethod = 'rabbeted' | 'surface' | 'none';
export type StudioFinishId =
  | 'natural_teak'
  | 'warm_oak'
  | 'dark_walnut'
  | 'cream_melamine'
  | 'charcoal_matte'
  | 'honey_pine';

export interface StudioConstructionRules {
  joineryConstruction: StudioJoineryConstruction;
  baseStyle: StudioBaseStyle;
  doorStyle: StudioDoorStyle;
  backMethod: StudioBackMethod;
  backThicknessMm: number;
  doorGapMm: number;
}

export interface StudioSpec {
  name: string;
  furnitureType: StudioFurnitureType;
  unit: LengthUnit;
  width: number;
  height: number;
  depth: number;
  boardThickness: number;
  baseHeight: number;
  doorCount: number;
  drawerCount: number;
  shelfCount: number;
  verticalDividers: number;
  hasHangingRod: boolean;
  finishId: StudioFinishId;
  materialPresetId: string;
  backPresetId: string;
  wastagePercent: number;
  rules: StudioConstructionRules;
}

export interface FurnitureDesignTemplate {
  id: string;
  name: string;
  description: string;
  furnitureType: StudioFurnitureType;
  unit: LengthUnit;
  width: number;
  height: number;
  depth: number;
  boardThickness: number;
  baseHeight: number;
  doorCount: number;
  drawerCount: number;
  shelfCount: number;
  verticalDividers: number;
  hasHangingRod: boolean;
  finishId: StudioFinishId;
  rules: StudioConstructionRules;
  isBuiltIn: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AppTab =
  | 'dashboard'
  | 'measure'
  | 'studio'
  | 'planner'
  | 'materials'
  | 'cutlist'
  | 'optimizer'
  | 'joinery'
  | 'hardware'
  | 'edgebanding'
  | 'geometry'
  | 'assistant'
  | 'projects'
  | 'costing'
  | 'workshop'
  | 'intelligence'
  | 'business'
  | 'settings';

export type OffcutStatus = 'available' | 'reserved' | 'used';

export interface SavedOffcut {
  id: string;
  label: string;
  materialPresetId: string | null;
  materialCategory?: MaterialCategory;
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  quantity?: number;
  grainDirection: GrainLock;
  location?: string;
  sourceJob?: string;
  status?: OffcutStatus;
  notes: string;
  createdAt: string;
}

export interface OptimizerAdviceResult {
  summary: string;
  cuttingSequence: string[];
  wasteReductionTips: string[];
  offcutReuseIdeas: string[];
}

export interface AiFurnitureComponent {
  id: string;
  name: string;
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  quantity: number;
  materialCategory: MaterialCategory;
  grainLock: GrainLock;
  notes: string;
}

export interface AiFurnitureEstimate {
  furnitureName: string;
  furnitureType: FurnitureType;
  summary: string;
  preliminaryOverallDimensions: {
    lengthMm: number;
    widthMm: number;
    heightMm: number;
  };
  assumptions: string[];
  components: AiFurnitureComponent[];
  isEstimate: true;
  requiresManualVerification: true;
  verificationNotice: string;
}

export type VoiceLanguageHint = 'auto' | 'en' | 'si' | 'ta';

export interface VoiceMeasurementEntry {
  id: string;
  label: string;
  unit: LengthUnit;
  length: number;
  width: number | null;
  height: number | null;
  thickness: number | null;
  quantity: number;
  detectedLanguage: 'en' | 'si' | 'ta' | 'mixed';
  notes: string;
}

export interface VoiceMeasurementResult {
  transcript: string;
  detectedLanguage: 'en' | 'si' | 'ta' | 'mixed';
  entries: VoiceMeasurementEntry[];
}

export type AiInnovationSubTab =
  | 'scanner'
  | 'sinhala_voice'
  | 'design_assistant'
  | 'ar_placement'
  | 'workshop_consultant';

export type SinhalaVoiceCalculationIntent =
  | 'area'
  | 'volume'
  | 'perimeter'
  | 'sheet_estimate'
  | 'timber_volume'
  | 'unit_conversion'
  | 'general_calc';

export interface SinhalaVoiceComputedMetrics {
  areaSqFt: number | null;
  areaSqM: number | null;
  areaSqIn: number | null;
  perimeterFt: number | null;
  perimeterM: number | null;
  volumeCuFt: number | null;
  volumeCuM: number | null;
  boardFeet: number | null;
  estimatedSheets8x4: number | null;
}

export interface SinhalaVoiceAssistantResult {
  transcript: string;
  detectedLanguage: 'en' | 'si' | 'ta' | 'mixed';
  intent: SinhalaVoiceCalculationIntent;
  subject: string;
  unit: LengthUnit;
  length: number | null;
  width: number | null;
  height: number | null;
  thickness: number | null;
  quantity: number;
  spokenAnswer: string;
  formulaUsed: string;
  computed: SinhalaVoiceComputedMetrics;
  notes: string;
  source?: 'ai' | 'offline_calc';
}

export interface AiDesignProposal {
  title: string;
  summary: string;
  rationale: string;
  assumptions: string[];
  recommendedMaterialNote: string;
  requiresManualVerification: true;
  spec: StudioSpec;
}

export interface WorkshopConsultResponse {
  answer: string;
  keyPoints: string[];
  practicalNextSteps: string[];
  suggestedTool: AppTab | null;
}

export interface WorkshopConsultMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  keyPoints?: string[];
  practicalNextSteps?: string[];
  suggestedTool?: AppTab | null;
  createdAt: string;
}

export interface WorkshopSettings {
  id: 'default';
  language: LanguageCode;
  defaultLengthUnit: LengthUnit;
  defaultWastagePercent: number;
  currency: 'LKR';
  pricingMode: PricingMode;
  workshopName: string;
  workshopPhone: string;
  updatedAt: string;
}

export interface MaterialPreset {
  id: string;
  name: string;
  category: MaterialCategory;
  unitType: 'sheet' | 'linear';
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  displayUnit: LengthUnit;
  unitPriceLkr: number | null;
  isCustom: boolean;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  furnitureType: FurnitureType;
  status: ProjectStatus;
  customerId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MeasurementRecord {
  id: string;
  projectId: string | null;
  label: string;
  mode: 'dimensions' | 'converter';
  inputUnit: LengthUnit;
  lengthInput: number | null;
  widthInput: number | null;
  heightInput: number | null;
  areaSqMm: number | null;
  perimeterMm: number | null;
  volumeCuMm: number | null;
  diagonal2dMm: number | null;
  diagonal3dMm: number | null;
  createdAt: string;
}

export interface MaterialEstimateRecord {
  id: string;
  label: string;
  mode: 'sheet' | 'timber';
  presetId: string;
  presetName: string;
  inputUnit: LengthUnit;
  partLength: number;
  partWidth: number | null;
  quantity: number;
  wastagePercent: number;
  estimatedUnits: number;
  exactUnits: number;
  grossMetricLabel: string;
  estimatedCostLkr: number | null;
  createdAt: string;
}

export interface CutPart {
  id: string;
  name: string;
  length: number;
  width: number;
  thickness: number;
  unit: LengthUnit;
  quantity: number;
  materialPresetId: string;
  grainLock?: GrainLock;
  notes?: string;
}

export interface CutList {
  id: string;
  projectId: string | null;
  title: string;
  wastagePercent: number;
  parts: CutPart[];
  createdAt: string;
  updatedAt: string;
}

export interface CostLineItem {
  id: string;
  label: string;
  materialPresetId: string | null;
  quantity: number;
  unitLabel: string;
  unitPriceLkr: number;
  lineTotalLkr: number;
}

export interface CostEstimate {
  id: string;
  projectId: string | null;
  title: string;
  materialItems: CostLineItem[];
  labourCostLkr: number;
  transportCostLkr: number;
  additionalExpensesLkr: number;
  profitPercent: number;
  pricingMode: PricingMode;
  subtotalCostLkr: number;
  profitAmountLkr: number;
  finalQuotationLkr: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: MaterialCategory;
  quantity: number;
  unitLabel: string;
  minThreshold: number;
  unitCostLkr: number | null;
  materialPresetId: string | null;
  sku?: string;
  supplierId?: string | null;
  location?: string;
  lastRestockedAt?: string;
  updatedAt: string;
}

export interface SupplierRecord {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  address: string;
  specialties: string;
  leadTimeDays: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type PurchaseOrderStatus = 'ordered' | 'received' | 'cancelled';

export interface PurchaseOrderRecord {
  id: string;
  supplierId: string | null;
  supplierName: string;
  inventoryItemId: string | null;
  itemName: string;
  quantity: number;
  unitLabel: string;
  unitCostLkr: number;
  totalCostLkr: number;
  status: PurchaseOrderStatus;
  orderDate: string;
  expectedDate: string;
  receivedDate: string | null;
  notes: string;
  createdAt: string;
}

export type ProductionStage =
  | 'design'
  | 'cutting'
  | 'joinery'
  | 'assembly'
  | 'finishing'
  | 'qc_ready'
  | 'delivered';

export type JobPriority = 'normal' | 'high' | 'urgent';

export interface JobScheduleItem {
  id: string;
  projectId: string | null;
  title: string;
  customerName: string;
  stage: ProductionStage;
  priority: JobPriority;
  assignedTo: string;
  startDate: string;
  dueDate: string;
  deliveryDate: string;
  estimatedHours: number;
  loggedHours: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type QcCategory = 'measurements' | 'assembly' | 'finishing' | 'installation';
export type QcCheckStatus = 'pending' | 'pass' | 'fail' | 'na';
export type QcInspectionStatus = 'in_progress' | 'passed' | 'rework_needed';

export interface QcChecklistItem {
  id: string;
  category: QcCategory;
  label: string;
  toleranceHint: string;
  status: QcCheckStatus;
  measuredNote: string;
}

export interface QualityInspection {
  id: string;
  projectId: string | null;
  jobTitle: string;
  inspectorName: string;
  inspectionDate: string;
  overallStatus: QcInspectionStatus;
  signOffNote: string;
  items: QcChecklistItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseRecord {
  id: string;
  projectId: string | null;
  date: string;
  category: 'materials' | 'labour' | 'transport' | 'tools' | 'utilities' | 'other';
  description: string;
  amountLkr: number;
  createdAt: string;
}

export interface BusinessLineItem {
  id: string;
  description: string;
  quantity: number;
  unitLabel: string;
  unitPriceLkr: number;
  lineTotalLkr: number;
}

export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'declined';

export interface QuotationRecord {
  id: string;
  quoteNumber: string;
  projectId: string | null;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  title: string;
  issueDate: string;
  validUntil: string;
  lineItems: BusinessLineItem[];
  labourCostLkr: number;
  transportCostLkr: number;
  discountLkr: number;
  subtotalLkr: number;
  totalLkr: number;
  warrantyMonths: number;
  terms: string;
  notes: string;
  status: QuotationStatus;
  linkedEstimateId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type PaymentType = 'deposit' | 'instalment' | 'final';
export type PaymentMethod = 'cash' | 'bank_transfer' | 'cheque' | 'card';
export type InvoiceStatus = 'unpaid' | 'deposit_paid' | 'partial' | 'paid' | 'overdue';

export interface PaymentEntry {
  id: string;
  date: string;
  amountLkr: number;
  paymentType: PaymentType;
  method: PaymentMethod;
  reference: string;
  notes: string;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  quotationId: string | null;
  projectId: string | null;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  title: string;
  issueDate: string;
  dueDate: string;
  lineItems: BusinessLineItem[];
  labourCostLkr: number;
  transportCostLkr: number;
  discountLkr: number;
  totalLkr: number;
  payments: PaymentEntry[];
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierPriceQuote {
  id: string;
  supplierId: string;
  itemName: string;
  category: MaterialCategory;
  unitLabel: string;
  unitPriceLkr: number;
  lastQuotedDate: string;
  notes: string;
}

export type ServiceRequestStatus = 'open' | 'scheduled' | 'resolved';

export interface ServiceRequestRecord {
  id: string;
  reportedDate: string;
  issueSummary: string;
  assignedTo: string;
  scheduledDate: string;
  status: ServiceRequestStatus;
  resolutionNotes: string;
}

export interface WarrantyRecord {
  id: string;
  projectId: string | null;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  projectTitle: string;
  completionDate: string;
  warrantyMonths: number;
  endDate: string;
  coverageTerms: string;
  serviceRequests: ServiceRequestRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomerPortalSnapshot {
  workshopName: string;
  workshopPhone: string;
  customerName: string;
  customerPhone: string;
  generatedAt: string;
  projects: {
    name: string;
    stageLabel: string;
    progressPercent: number;
    deliveryDate: string;
    qcStatusLabel: string;
  }[];
  invoices: {
    invoiceNumber: string;
    title: string;
    totalLkr: number;
    paidLkr: number;
    balanceDueLkr: number;
    status: InvoiceStatus;
  }[];
  warranties: {
    projectTitle: string;
    endDate: string;
    coverageTerms: string;
    openRequests: number;
  }[];
}

export interface WorkshopBackupPayload {
  version: number;
  exportedAt: string;
  settings: WorkshopSettings;
  materialPresets: MaterialPreset[];
  customers: Customer[];
  projects: Project[];
  measurements: MeasurementRecord[];
  cutLists: CutList[];
  costEstimates: CostEstimate[];
  inventory: InventoryItem[];
  expenses: ExpenseRecord[];
  materialEstimates?: MaterialEstimateRecord[];
  offcuts?: SavedOffcut[];
  designTemplates?: FurnitureDesignTemplate[];
  suppliers?: SupplierRecord[];
  purchases?: PurchaseOrderRecord[];
  jobSchedules?: JobScheduleItem[];
  qualityInspections?: QualityInspection[];
  quotations?: QuotationRecord[];
  invoices?: InvoiceRecord[];
  supplierPrices?: SupplierPriceQuote[];
  warranties?: WarrantyRecord[];
}

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Session {
  id: string;
  userId: string;
  token: string;
  expiresAt: string;
  createdAt: string;
}
