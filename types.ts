
export type Language = 'en' | 'ru' | 'az';
export type Currency = 'USD' | 'AZN';
export type DocumentType = 'OFFER' | 'WARRANTY' | 'ACT';

export interface LineItem {
  id: string;
  name: string;
  description: string;
  quantity: number;
  price: number;
  warranty: string;
  serialNumber?: string;
}

export interface DocumentData {
  id: string;
  type: DocumentType;
  number: string;
  date: string;
  clientName: string;
  clientAddress: string;
  items: LineItem[];
  currency: Currency;
  language: Language;
  warrantyPeriod?: string;
  notes?: string;
  taxRate: number;
  vatIncluded: boolean; 
  showPrices: boolean;
  // Styling properties
  notesItalic: boolean;
  titleItalic: boolean;
  baseFontSize: number;
  tableFontSize: number;
  themeColor: string;
  logoUrl: string;
}

export interface TranslationStrings {
  title: string;
  newDocument: string;
  typeOffer: string;
  typeWarranty: string;
  typeAct: string;
  clientName: string;
  clientAddress: string;
  date: string;
  docNumber: string;
  itemName: string;
  itemDesc: string;
  quantity: string;
  price: string;
  total: string;
  subtotal: string;
  tax: string;
  addItem: string;
  generateAI: string;
  exportPdf: string;
  exportWord: string;
  currency: string;
  language: string;
  warrantyPeriod: string;
  itemWarranty: string;
  notes: string;
  save: string;
  preview: string;
  days14: string;
  month1: string;
  month6: string;
  month12: string;
  month18: string;
  month24: string;
  month36: string;
  month60: string;
  themeColor: string;
  italicNotes: string;
  italicTitle: string;
  fontSize: string;
  tableFontSize: string;
  bold: string;
  italic: string;
  highlight: string;
  clear: string;
  print: string;
  savedDocs: string;
  noSavedDocs: string;
  delete: string;
  load: string;
  confirmDelete: string;
  successSave: string;
  vatIncluded: string;
  vatExcluded: string;
  vatMode: string;
  totalWithVat: string;
  totalWithoutVat: string;
  brandingSettings: string;
  logoUrlLabel: string;
  serialNumber: string;
  showPrices: string;
}