
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  FileText, 
  Plus, 
  Trash2, 
  Download, 
  Sparkles, 
  Loader2,
  Settings2,
  Italic,
  Type as TypeIcon,
  Bold,
  Highlighter,
  Eraser,
  Table as TableIcon,
  Printer,
  Save,
  Clock,
  ExternalLink,
  History,
  Info,
  FileCode,
  Palette,
  Eye,
  EyeOff
} from 'lucide-react';
import { DocumentData, DocumentType, Language, Currency, LineItem } from './types';
import { translations } from './translations';
import { generateProductDescription, generateProposalIntro } from './services/geminiService';
import { exportToPdf, exportToDocx } from './services/exportService';

const BRAND_BLUE = '#4B91F1';
const DEFAULT_LOGO_URL = "https://icomp.az/uploads/2025/08/logo-1.png";

// Helper to render rich text as HTML for the preview
const RichTextRenderer: React.FC<{ text: string }> = ({ text }) => {
  if (!text) return null;
  const processed = text
    .replace(/<b>/g, '<strong class="font-bold">')
    .replace(/<\/b>/g, '</strong>')
    .replace(/<i>/g, '<em class="italic">')
    .replace(/<\/i>/g, '</em>')
    .replace(/<mark>/g, '<mark class="bg-yellow-200">')
    .replace(/<\/mark>/g, '</mark>')
    .replace(/\n/g, '<br/>');
  return <div dangerouslySetInnerHTML={{ __html: processed }} />;
};

const App: React.FC = () => {
  const [activeLang, setActiveLang] = useState<Language>('az');
  const [activeCurrency, setActiveCurrency] = useState<Currency>('AZN');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [savedDocs, setSavedDocs] = useState<DocumentData[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [showBranding, setShowBranding] = useState(false);
  const [logoError, setLogoError] = useState(false);
  
  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, show: boolean, targetId: string | null, targetField: string | null }>({ 
    x: 0, y: 0, show: false, targetId: null, targetField: null 
  });
  const activeInputRef = useRef<HTMLTextAreaElement | HTMLInputElement | null>(null);

  const t = useMemo(() => translations[activeLang], [activeLang]);

  const warrantyOptions = useMemo(() => [
    t.days14, t.month1, t.month6, t.month12, t.month18, t.month24, t.month36, t.month60
  ], [t]);

  const initialDoc: DocumentData = {
    id: Math.random().toString(36).substr(2, 9),
    type: 'OFFER',
    number: `1048`,
    date: new Date().toISOString().split('T')[0],
    clientName: '',
    clientAddress: '',
    items: [{ id: '1', name: '', description: '', quantity: 1, price: 0, warranty: '12 Ay', serialNumber: 'SN: ' }],
    currency: activeCurrency,
    language: activeLang,
    taxRate: 18,
    vatIncluded: true,
    showPrices: true,
    notes: 'Təklifin Qüvvədə Olma Müddəti:',
    notesItalic: false,
    titleItalic: false,
    baseFontSize: 10,
    tableFontSize: 9,
    themeColor: BRAND_BLUE,
    logoUrl: DEFAULT_LOGO_URL
  };

  const [doc, setDoc] = useState<DocumentData>(initialDoc);

  useEffect(() => {
    const saved = localStorage.getItem('docugen_pro_history_v2');
    if (saved) {
      try {
        setSavedDocs(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse history");
      }
    }
  }, []);

  const saveToHistory = () => {
    const updatedHistory = [doc, ...savedDocs.filter(d => d.id !== doc.id)].slice(0, 20);
    setSavedDocs(updatedHistory);
    localStorage.setItem('docugen_pro_history_v2', JSON.stringify(updatedHistory));
    alert(t.successSave);
  };

  const loadDoc = (d: DocumentData) => {
    setDoc(d);
    setActiveLang(d.language);
    setActiveCurrency(d.currency);
    setShowHistory(false);
    setLogoError(false);
  };

  const deleteDoc = (id: string) => {
    if (confirm(t.confirmDelete)) {
      const updated = savedDocs.filter(d => d.id !== id);
      setSavedDocs(updated);
      localStorage.setItem('docugen_pro_history_v2', JSON.stringify(updated));
    }
  };

  const resetDoc = () => {
    setDoc({ ...initialDoc, id: Math.random().toString(36).substr(2, 9) });
    setLogoError(false);
  };

  const updateItem = (id: string, field: keyof LineItem, value: any) => {
    setDoc(prev => ({
      ...prev,
      items: prev.items.map(item => item.id === id ? { ...item, [field]: value } : item)
    }));
  };

  const addItem = () => {
    const newItem: LineItem = {
      id: Math.random().toString(36).substr(2, 9),
      name: '', description: '', quantity: 1, price: 0, warranty: '12 Ay', serialNumber: 'SN: '
    };
    setDoc(prev => ({ ...prev, items: [...prev.items, newItem] }));
  };

  const removeItem = (id: string) => {
    if (doc.items.length > 1) {
      setDoc(prev => ({ ...prev, items: prev.items.filter(item => item.id !== id) }));
    }
  };

  const handleTypeChange = (type: DocumentType) => {
    setDoc(prev => ({
      ...prev,
      type,
      // Auto-hide prices if switching to ACT, as requested
      showPrices: type === 'ACT' ? false : prev.showPrices
    }));
  };

  const handleAiDescription = async (itemId: string, productName: string) => {
    if (!productName) return;
    setIsAiLoading(true);
    const desc = await generateProductDescription(productName, activeLang);
    updateItem(itemId, 'description', desc);
    setIsAiLoading(false);
  };

  const handleAiIntro = async () => {
    if (!doc.clientName) return;
    setIsAiLoading(true);
    const intro = await generateProposalIntro(doc.clientName, activeLang);
    setDoc(prev => ({ ...prev, notes: (intro + "\n\n" + (prev.notes || "")) }));
    setIsAiLoading(false);
  };

  const handleContextMenu = (e: React.MouseEvent, itemId: string | null, field: string | null) => {
    const selection = window.getSelection();
    if (selection && selection.toString().length > 0) {
      e.preventDefault();
      activeInputRef.current = e.target as any;
      setContextMenu({ x: e.pageX, y: e.pageY, show: true, targetId: itemId, targetField: field });
    }
  };

  const applyStyle = (tag: string) => {
    const input = activeInputRef.current;
    if (!input) return;
    const start = input.selectionStart || 0;
    const end = input.selectionEnd || 0;
    const value = input.value;
    const selectedText = value.substring(start, end);
    const styledText = `<${tag}>${selectedText}</${tag}>`;
    const newValue = value.substring(0, start) + styledText + value.substring(end);
    if (contextMenu.targetId && contextMenu.targetField) {
      updateItem(contextMenu.targetId, contextMenu.targetField as any, newValue);
    } else if (contextMenu.targetField === 'notes') {
      setDoc(prev => ({ ...prev, notes: newValue }));
    }
    setContextMenu({ ...contextMenu, show: false, targetId: null, targetField: null });
  };

  const clearFormatting = () => {
    const input = activeInputRef.current;
    if (!input) return;
    const start = input.selectionStart || 0;
    const end = input.selectionEnd || 0;
    const value = input.value;
    const selectedText = value.substring(start, end);
    const cleanText = selectedText.replace(/<[^>]+>/g, "");
    const newValue = value.substring(0, start) + cleanText + value.substring(end);
    if (contextMenu.targetId && contextMenu.targetField) {
      updateItem(contextMenu.targetId, contextMenu.targetField as any, newValue);
    } else if (contextMenu.targetField === 'notes') {
      setDoc(prev => ({ ...prev, notes: newValue }));
    }
    setContextMenu({ ...contextMenu, show: false, targetId: null, targetField: null });
  };

  const lineSum = useMemo(() => 
    doc.items.reduce((acc, item) => acc + (item.quantity * item.price), 0),
  [doc.items]);

  // Detailed VAT Calculations
  const { subtotal, taxAmount, totalPrice } = useMemo(() => {
    const rate = doc.taxRate / 100;
    let sub: number;
    let tax: number;
    let total: number;

    if (doc.vatIncluded) {
      total = lineSum;
      sub = total / (1 + rate);
      tax = total - sub;
    } else {
      sub = lineSum;
      tax = sub * rate;
      total = sub + tax;
    }
    return { subtotal: sub, taxAmount: tax, totalPrice: total };
  }, [lineSum, doc.taxRate, doc.vatIncluded]);

  const handlePrint = () => window.print();

  return (
    <div className="min-h-screen bg-slate-50 pb-12 print:bg-white print:pb-0" onClick={() => setContextMenu({ ...contextMenu, show: false })}>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: white; margin: 0; padding: 0; }
          @page { margin: 15mm; }
          .print-container { width: 100%; box-shadow: none; border: none; margin: 0; padding: 0; }
        }
      `}</style>

      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50 shadow-sm no-print">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
             {!logoError && doc.logoUrl ? (
               <img src={doc.logoUrl} alt="Logo" className="h-10 w-auto" onError={() => setLogoError(true)} />
             ) : (
               <div className="flex items-center">
                 <span className="text-2xl font-black">i</span>
                 <span className="text-2xl font-black" style={{ color: BRAND_BLUE }}>Comp</span>
               </div>
             )}
             <button onClick={() => setShowBranding(!showBranding)} className="p-2 hover:bg-slate-100 rounded-lg text-slate-400" title={t.brandingSettings}>
               <Palette className="w-5 h-5" />
             </button>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => setShowHistory(!showHistory)} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors text-sm font-semibold">
              <History className="w-4 h-4" />
              <span className="hidden md:inline">{t.savedDocs}</span>
            </button>
            <div className="flex bg-slate-100 p-1 rounded-lg">
              {(['en', 'ru', 'az'] as Language[]).map(lang => (
                <button key={lang} onClick={() => { setActiveLang(lang); setDoc(prev => ({ ...prev, language: lang })); }} className={`px-3 py-1 rounded-md text-xs font-semibold uppercase transition-all ${activeLang === lang ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{lang}</button>
              ))}
            </div>
            <div className="flex bg-slate-100 p-1 rounded-lg">
              {(['USD', 'AZN'] as Currency[]).map(cur => (
                <button key={cur} onClick={() => { setActiveCurrency(cur); setDoc(prev => ({ ...prev, currency: cur })); }} className={`px-3 py-1 rounded-md text-xs font-semibold uppercase transition-all ${activeCurrency === cur ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{cur}</button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Branding Overlay */}
      {showBranding && (
        <div className="fixed inset-0 z-[60] bg-black/20 backdrop-blur-sm flex items-start justify-center pt-24 no-print">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold flex items-center gap-2"><Palette className="w-5 h-5 text-blue-600" /> {t.brandingSettings}</h2>
              <button onClick={() => setShowBranding(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">{t.logoUrlLabel}</label>
                <input 
                  value={doc.logoUrl} 
                  onChange={e => { setDoc(prev => ({ ...prev, logoUrl: e.target.value })); setLogoError(false); }} 
                  className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="https://example.com/logo.png"
                />
              </div>
              <div className="p-4 bg-blue-50 rounded-lg text-[10px] text-blue-700 leading-relaxed">
                <Info className="w-3 h-3 inline mb-1 mr-1" />
                Если картинка не отображается в PDF, убедитесь, что сервер изображений разрешает CORS запросы. В противном случае будет использован текстовый логотип.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Saved Documents Panel */}
      {showHistory && (
        <div className="fixed inset-0 z-[60] bg-black/20 backdrop-blur-sm flex justify-end no-print">
          <div className="w-full max-w-md bg-white h-full shadow-2xl p-6 overflow-y-auto animate-in slide-in-from-right duration-300">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-xl font-bold flex items-center gap-2"><Clock className="w-5 h-5 text-blue-600" /> {t.savedDocs}</h2>
              <button onClick={() => setShowHistory(false)} className="p-2 hover:bg-slate-100 rounded-full">✕</button>
            </div>
            <div className="space-y-3">
              {savedDocs.length === 0 ? (
                <div className="text-center py-12 text-slate-400"><FileText className="w-12 h-12 mx-auto mb-3 opacity-20" /><p>{t.noSavedDocs}</p></div>
              ) : (
                savedDocs.map(savedDoc => (
                  <div key={savedDoc.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50 hover:border-blue-200 transition-all group">
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">{savedDoc.type} #{savedDoc.number}</span>
                      <div className="flex gap-2">
                        <button onClick={() => loadDoc(savedDoc)} className="p-1.5 bg-white border border-slate-200 rounded-lg text-blue-600"><ExternalLink className="w-3.5 h-3.5" /></button>
                        <button onClick={() => deleteDoc(savedDoc.id)} className="p-1.5 bg-white border border-slate-200 rounded-lg text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    </div>
                    <p className="text-sm font-bold text-slate-800 mb-1">{savedDoc.clientName || '---'}</p>
                    <div className="text-[10px] text-slate-400">{savedDoc.date}</div>
                  </div>
                ))
              )}
            </div>
            <button onClick={resetDoc} className="mt-8 w-full py-3 bg-slate-900 text-white rounded-xl font-bold flex items-center justify-center gap-2">
              <Plus className="w-5 h-5" /> {t.newDocument}
            </button>
          </div>
        </div>
      )}

      {contextMenu.show && (
        <div className="fixed z-[100] bg-white border border-slate-200 shadow-xl rounded-lg p-1 min-w-[150px] animate-in fade-in zoom-in duration-100 no-print" style={{ top: contextMenu.y, left: contextMenu.x }} onClick={e => e.stopPropagation()}>
          <button onClick={() => applyStyle('b')} className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-100 rounded text-slate-700 font-bold"><Bold className="w-4 h-4" /> {t.bold}</button>
          <button onClick={() => applyStyle('i')} className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-100 rounded text-slate-700 italic"><Italic className="w-4 h-4" /> {t.italic}</button>
          <button onClick={() => applyStyle('mark')} className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-100 rounded text-slate-700 bg-yellow-50"><Highlighter className="w-4 h-4 text-yellow-600" /> {t.highlight}</button>
          <div className="h-px bg-slate-100 my-1"></div>
          <button onClick={clearFormatting} className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-slate-100 rounded text-red-600"><Eraser className="w-4 h-4" /> {t.clear}</button>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
        {/* Editor Side */}
        <div className="space-y-6 no-print">
          <section className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h2 className="text-lg font-bold flex items-center gap-2"><FileText className="w-5 h-5 text-blue-600" /> {t.newDocument}</h2>
              <div className="flex gap-1 bg-white p-1 rounded-lg border border-slate-200">
                {(['OFFER', 'WARRANTY', 'ACT'] as DocumentType[]).map(type => (
                  <button key={type} onClick={() => handleTypeChange(type)} className={`px-3 py-1.5 rounded-md text-[10px] font-bold transition-all ${doc.type === type ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>{type === 'OFFER' ? t.typeOffer : type === 'WARRANTY' ? t.typeWarranty : t.typeAct}</button>
                ))}
              </div>
            </div>

            <div className="p-6 grid grid-cols-2 gap-6">
              <div className="space-y-4">
                <div><label className="block text-xs font-semibold text-slate-500 uppercase mb-1">{t.docNumber}</label><input value={doc.number} onChange={e => setDoc(prev => ({ ...prev, number: e.target.value }))} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" /></div>
                <div><label className="block text-xs font-semibold text-slate-500 uppercase mb-1">{t.date}</label><input type="date" value={doc.date} onChange={e => setDoc(prev => ({ ...prev, date: e.target.value }))} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" /></div>
              </div>
              <div className="space-y-4">
                <div><label className="block text-xs font-semibold text-slate-500 uppercase mb-1">{t.clientName}</label><input value={doc.clientName} onChange={e => setDoc(prev => ({ ...prev, clientName: e.target.value }))} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" /></div>
                <div><label className="block text-xs font-semibold text-slate-500 uppercase mb-1">{t.clientAddress}</label><input value={doc.clientAddress} onChange={e => setDoc(prev => ({ ...prev, clientAddress: e.target.value }))} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500" /></div>
              </div>
            </div>

            <div className="p-6 border-t border-slate-100">
              <div className="flex items-center justify-between mb-4"><h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">{t.itemName}</h3></div>
              <div className="space-y-8">
                {doc.items.map((item) => (
                  <div key={item.id} className="p-6 bg-slate-50 rounded-2xl border border-slate-200 relative group transition-all hover:border-blue-200 shadow-md">
                    <button onClick={() => removeItem(item.id)} className="absolute -top-3 -right-3 p-2 bg-red-100 text-red-600 rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-200 shadow-lg z-10"><Trash2 className="w-4 h-4" /></button>
                    
                    <div className="flex flex-col gap-6">
                      <div className="flex flex-col gap-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase">{t.itemName}</label>
                        <div className="flex gap-3">
                          <input 
                            value={item.name} 
                            onContextMenu={(e) => handleContextMenu(e, item.id, 'name')}
                            onChange={e => updateItem(item.id, 'name', e.target.value)} 
                            className="w-full px-4 py-3 text-base font-semibold bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 shadow-sm" 
                            placeholder="Название (например: Сервер iComp Gen10)..." 
                          />
                          <button onClick={() => handleAiDescription(item.id, item.name)} disabled={isAiLoading || !item.name} className="px-5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:bg-slate-300 transition-all flex items-center justify-center shrink-0 shadow-lg"><Sparkles className="w-5 h-5" /></button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-6">
                        <div className="flex flex-col gap-2">
                          <label className="text-[10px] font-bold text-slate-400 uppercase">{t.itemDesc}</label>
                          <textarea 
                            rows={4} 
                            value={item.description} 
                            onContextMenu={(e) => handleContextMenu(e, item.id, 'description')}
                            onChange={e => updateItem(item.id, 'description', e.target.value)} 
                            className="w-full px-4 py-3 text-sm bg-white border border-slate-200 rounded-xl outline-none resize-y focus:ring-2 focus:ring-blue-500 shadow-sm min-h-[100px]" 
                            placeholder="Детальное описание, характеристики..."
                          />
                        </div>
                        <div className="flex flex-col gap-2">
                           <label className="text-[10px] font-bold text-slate-400 uppercase">{t.serialNumber}</label>
                           <textarea 
                            rows={4} 
                            value={item.serialNumber || ''} 
                            onChange={e => updateItem(item.id, 'serialNumber', e.target.value)} 
                            className="w-full px-4 py-3 text-sm bg-white border border-slate-200 rounded-xl outline-none resize-y focus:ring-2 focus:ring-blue-500 shadow-sm min-h-[100px]" 
                            placeholder="SN: 12345678, SN: 87654321..."
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div><label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase">{t.quantity}</label><input type="number" value={item.quantity} onChange={e => updateItem(item.id, 'quantity', parseFloat(e.target.value) || 0)} className="w-full px-4 py-2 text-sm bg-white border border-slate-200 rounded-lg text-center focus:ring-2 focus:ring-blue-500" /></div>
                        <div><label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase">{t.price} ({doc.currency})</label><input type="number" value={item.price} onChange={e => updateItem(item.id, 'price', parseFloat(e.target.value) || 0)} className="w-full px-4 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500" /></div>
                        <div><label className="block text-[10px] font-bold text-slate-400 mb-1 uppercase">{t.itemWarranty}</label><select value={item.warranty} onChange={e => updateItem(item.id, 'warranty', e.target.value)} className="w-full px-4 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500">{warrantyOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}</select></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={addItem} className="mt-8 w-full py-4 border-2 border-dashed border-slate-300 rounded-2xl text-slate-500 text-sm font-bold hover:border-blue-400 hover:text-blue-600 transition-all flex items-center justify-center gap-2 bg-slate-50/50"><Plus className="w-5 h-5" /> {t.addItem}</button>
            </div>

            <div className="p-6 border-t border-slate-100 bg-slate-50/10 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                   {doc.showPrices ? <Eye className="w-4 h-4 text-blue-500" /> : <EyeOff className="w-4 h-4 text-slate-400" />}
                   <span className="text-xs font-bold text-slate-700 uppercase">{t.showPrices}</span>
                </div>
                <button 
                  onClick={() => setDoc(prev => ({ ...prev, showPrices: !prev.showPrices }))} 
                  className={`w-12 h-6 rounded-full transition-colors relative ${doc.showPrices ? 'bg-blue-600' : 'bg-slate-300'}`}
                >
                  <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-transform ${doc.showPrices ? 'left-7' : 'left-1'}`}></div>
                </button>
              </div>

              {doc.showPrices && (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2"><Info className="w-4 h-4 text-blue-500" /><span className="text-xs font-bold text-slate-700 uppercase">{t.vatMode}</span></div>
                  <div className="flex bg-slate-100 p-1 rounded-lg border border-slate-200">
                    <button onClick={() => setDoc(prev => ({ ...prev, vatIncluded: true }))} className={`px-3 py-1.5 rounded-md text-[10px] font-bold transition-all ${doc.vatIncluded ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>{t.vatIncluded}</button>
                    <button onClick={() => setDoc(prev => ({ ...prev, vatIncluded: false }))} className={`px-3 py-1.5 rounded-md text-[10px] font-bold transition-all ${!doc.vatIncluded ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>{t.vatExcluded}</button>
                  </div>
                </div>
              )}
            </div>
            
            <div className="p-6 border-t border-slate-100 bg-slate-50/30">
               <div className="flex items-center justify-between mb-2">
                 <label className="text-xs font-semibold text-slate-500 uppercase">{t.notes}</label>
                 <button onClick={handleAiIntro} disabled={isAiLoading || !doc.clientName} className="text-[10px] flex items-center gap-1 text-blue-600 font-bold uppercase"><Sparkles className="w-3 h-3" /> AI Intro</button>
               </div>
               <textarea rows={4} value={doc.notes} onContextMenu={(e) => handleContextMenu(e, null, 'notes')} onChange={e => setDoc(prev => ({ ...prev, notes: e.target.value }))} className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl outline-none resize-none focus:ring-2 focus:ring-blue-500 shadow-sm" placeholder="Условия оплаты, доставки и прочее..." />
            </div>
          </section>

          <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 flex flex-wrap gap-4 no-print">
             <button onClick={saveToHistory} className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-all shadow-lg"><Save className="w-4 h-4" /> {t.save}</button>
             <button onClick={() => exportToPdf(doc, t)} className="flex-1 flex items-center justify-center gap-2 px-4 py-3 text-white rounded-xl font-bold hover:opacity-90 transition-all bg-blue-600 shadow-lg"><Download className="w-4 h-4" /> PDF</button>
             <button onClick={() => exportToDocx(doc, t)} className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-blue-800 text-white rounded-xl font-bold hover:bg-blue-900 transition-all shadow-lg"><FileCode className="w-4 h-4" /> Word</button>
          </section>
        </div>

        {/* Real-Time Preview Side */}
        <div className="sticky top-24 print-container pb-20">
          <div className="bg-white shadow-2xl rounded-sm border border-slate-200 overflow-hidden min-h-[842px] relative flex flex-col p-[15mm] text-slate-900 mx-auto" style={{ width: '100%', maxWidth: '210mm', minHeight: '297mm' }}>
            <div className="grid grid-cols-2 gap-4 items-start mb-10">
              <div className="flex flex-col items-start">
                {!logoError && doc.logoUrl ? (
                   <img src={doc.logoUrl} alt="Logo" className="h-16 w-auto mb-4 object-contain" onError={() => setLogoError(true)} />
                ) : (
                  <div className="mb-4 flex items-center">
                    <span className="text-4xl font-black">i</span>
                    <span className="text-4xl font-black" style={{ color: BRAND_BLUE }}>Comp</span>
                  </div>
                )}
                <div className="space-y-0.5"><p className="text-[11px] font-bold">ICOMP LTD MMC</p><p className="text-[10px] text-slate-500">58D Bülbül Prospekti, Bakı</p><p className="text-[10px] text-slate-500">Telefon: +99450 6707600</p></div>
              </div>
              <div className="text-right flex flex-col items-end">
                <h1 className={`font-black mb-4 uppercase tracking-tighter break-words text-right ${activeLang === 'ru' ? 'text-xl leading-tight' : 'text-3xl'}`} style={{ color: BRAND_BLUE, maxWidth: '300px' }}>
                  {doc.type === 'OFFER' ? t.typeOffer : doc.type === 'WARRANTY' ? t.typeWarranty : t.typeAct}
                </h1>
                <p className="text-[11px] font-bold">{t.docNumber} {doc.number}</p>
                <p className="text-[10px] text-slate-500">{t.date}: {doc.date}</p>
              </div>
            </div>
            
            <div className="mb-10 pt-6 border-t border-slate-100 flex justify-between">
              <div><p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Vendor</p><p className="text-[10px]">iComp LLC</p></div>
              <div className="text-right"><p className="text-[10px] font-bold text-slate-400 uppercase mb-2">Customer</p><p className="text-[11px] font-bold">{doc.clientName || '---'}</p></div>
            </div>

            <table className="w-full border-collapse mb-8 text-[9px]">
              <thead>
                <tr style={{ backgroundColor: BRAND_BLUE }} className="text-white">
                  <th className="p-2 text-center w-8">№</th>
                  <th className="p-2 text-left">{t.itemName}</th>
                  <th className="p-2 text-center w-12">{t.quantity}</th>
                  {doc.showPrices && <th className="p-2 text-right w-24">{t.price}</th>}
                  {doc.showPrices && <th className="p-2 text-right w-24">{t.total}</th>}
                  <th className="p-2 text-center w-20">{t.itemWarranty}</th>
                </tr>
              </thead>
              <tbody>
                {doc.items.map((item, idx) => (
                  <tr key={item.id} className="border-b border-slate-100">
                    <td className="p-2 text-center text-slate-400 align-top">{idx + 1}</td>
                    <td className="p-2 align-top">
                      <div className="font-bold"><RichTextRenderer text={item.name} /></div>
                      <div className="text-slate-500 mt-0.5"><RichTextRenderer text={item.description} /></div>
                      {item.serialNumber && (
                        <div className="mt-1 text-[8px] text-blue-600 font-bold border-l-2 border-blue-200 pl-2 bg-blue-50/50 py-0.5">
                          <RichTextRenderer text={item.serialNumber} />
                        </div>
                      )}
                    </td>
                    <td className="p-2 text-center align-top">{item.quantity}</td>
                    {doc.showPrices && <td className="p-2 text-right align-top">{item.price.toFixed(2)}</td>}
                    {doc.showPrices && <td className="p-2 text-right align-top font-bold">{(item.quantity * item.price).toFixed(2)}</td>}
                    <td className="p-2 text-center align-top whitespace-nowrap">{item.warranty}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Total Section with VAT Breakdown - only if Prices are shown */}
            {doc.showPrices && (
              <div className="flex flex-col items-end mb-10 space-y-1.5 pr-2">
                <div className="w-56 flex justify-between text-[10px] text-slate-500">
                  <span>{t.subtotal}:</span>
                  <span>{subtotal.toFixed(2)} {doc.currency}</span>
                </div>
                <div className="w-56 flex justify-between text-[10px] text-slate-500">
                  <span>{t.tax} ({doc.taxRate}%):</span>
                  <span>{taxAmount.toFixed(2)} {doc.currency}</span>
                </div>
                <div className="w-56 border-t border-slate-900 pt-2 flex justify-between">
                  <span className="text-[11px] font-black uppercase" style={{ color: BRAND_BLUE }}>{t.total}:</span>
                  <span className="text-[13px] font-black">{totalPrice.toFixed(2)} {doc.currency}</span>
                </div>
              </div>
            )}

            {doc.notes && (
              <div className="mb-12 pt-6 border-t border-slate-100">
                <p className="text-[10px] font-black uppercase text-slate-400 mb-3">{t.notes}:</p>
                <div className="text-[10px] leading-relaxed text-slate-700"><RichTextRenderer text={doc.notes} /></div>
              </div>
            )}

            <div className="mt-auto flex justify-between pt-10 border-t border-slate-100">
              <div className="w-48 text-center border-b border-slate-300 pb-2"><p className="text-[9px] font-bold text-slate-400 uppercase">Vendor Signature</p></div>
              <div className="w-48 text-center border-b border-slate-300 pb-2"><p className="text-[9px] font-bold text-slate-400 uppercase">Customer Signature</p></div>
            </div>
            <div className="mt-8 pt-4 text-center text-[8px] text-slate-300 uppercase tracking-[2px]">Generated via DocuGen Pro v3.6</div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
