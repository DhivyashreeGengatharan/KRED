import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, API_URL } from '../context/AuthContext';
import { 
  Upload, 
  FileText, 
  AlertCircle, 
  CheckCircle2, 
  ArrowRight, 
  Info,
  Edit2,
  Trash2,
  Calendar,
  DollarSign,
  TrendingDown,
  PieChart as PieIcon,
  HelpCircle,
  Loader2
} from 'lucide-react';
import GlassCard from '../components/GlassCard';

const CATEGORIES = [
  'Food',
  'Transport',
  'Shopping',
  'Bills',
  'Entertainment',
  'Health',
  'Education',
  'Investments',
  'Other'
];

const CATEGORY_COLORS = {
  Food: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  Transport: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  Shopping: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  Bills: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  Entertainment: 'bg-pink-500/10 text-pink-400 border-pink-500/20',
  Health: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  Education: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  Investments: 'bg-gold-500/10 text-gold-400 border-gold-500/20',
  Other: 'bg-slate-500/10 text-slate-400 border-slate-500/20'
};

const ImportTransactions = () => {
  const { token } = useAuth();
  const navigate = useNavigate();
  
  // State variables
  const [file, setFile] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [step, setStep] = useState('upload'); // 'upload', 'processing', 'review', 'success'
  const [processingSubStep, setProcessingSubStep] = useState(''); // 'parsing', 'extracting', 'categorizing'
  const [rawTransactions, setRawTransactions] = useState([]);
  const [categorizedTransactions, setCategorizedTransactions] = useState([]);
  const [importedCount, setImportedCount] = useState(0);
  
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [importAlerts, setImportAlerts] = useState([]);
  
  // Recent Imports history
  const [importHistory, setImportHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  // Fetch import history on load
  const fetchImportHistory = async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/import/history`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setImportHistory(data);
      }
    } catch (err) {
      console.error('Failed to retrieve import history:', err);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    fetchImportHistory();
  }, [step]);

  // Drag and drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    setError('');
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      validateAndSetFile(droppedFile);
    }
  };

  const handleFileChange = (e) => {
    setError('');
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (selectedFile) => {
    const ext = selectedFile.name.split('.').pop().toLowerCase();
    if (['csv', 'xlsx', 'xls', 'pdf'].includes(ext)) {
      setFile(selectedFile);
    } else {
      setError('Unsupported file type. Please upload a CSV, Excel, or PDF bank statement.');
    }
  };

  // Process Statement Upload flow
  const handleUploadSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!file) return;

    setError('');
    setStep('processing');
    setProcessingSubStep('parsing');

    const formData = new FormData();
    formData.append('file', file);

    try {
      // 1. Upload File & Parse Content
      const uploadRes = await fetch(`${API_URL}/api/import/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.message || 'Error uploading file.');

      setRawTransactions(uploadData.transactions);
      setProcessingSubStep('extracting');
      
      // Simulate small extracting delay for smooth visual transition
      await new Promise(resolve => setTimeout(resolve, 800));

      setProcessingSubStep('categorizing');

      // 2. Call AI Categorizer endpoint
      const processRes = await fetch(`${API_URL}/api/import/process`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ transactions: uploadData.transactions })
      });

      const processData = await processRes.json();
      if (!processRes.ok) throw new Error(processData.message || 'Error processing AI categorizations.');

      setCategorizedTransactions(processData.transactions);
      setStep('review');
    } catch (err) {
      setError(err.message);
      setStep('upload');
    }
  };

  // Handle manual category change in review table
  const handleCategoryChange = (index, newCategory) => {
    const updated = [...categorizedTransactions];
    updated[index].category = newCategory;
    setCategorizedTransactions(updated);
  };

  // Remove single row from import review
  const handleRemoveTransaction = (index) => {
    const updated = categorizedTransactions.filter((_, i) => i !== index);
    setCategorizedTransactions(updated);
  };

  // Submit confirmed list
  const handleConfirmImport = async () => {
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/import/confirm`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ transactions: categorizedTransactions })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Import confirmation failed.');

      setImportedCount(data.count);
      setSuccessMsg(data.message);
      
      // Fetch budget threshold status to check if imports caused limit breaches
      const alertRes = await fetch(`${API_URL}/api/budget/status`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (alertRes.ok) {
        const alertData = await alertRes.json();
        const activeAlerts = (alertData.status || []).filter(s => ['Warning', 'Danger', 'Exceeded'].includes(s.alert_level));
        setImportAlerts(activeAlerts);
      }

      setStep('success');
      setFile(null);
    } catch (err) {
      setError(err.message);
    }
  };

  // Summarize review totals
  const totalCount = categorizedTransactions.length;
  const totalAmount = categorizedTransactions.reduce((sum, t) => sum + (t.amount || 0), 0);

  // Group amounts by category for summary breakdown
  const categoryBreakdown = categorizedTransactions.reduce((acc, t) => {
    const cat = t.category || 'Other';
    acc[cat] = (acc[cat] || 0) + (t.amount || 0);
    return acc;
  }, {});

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-8">
      
      {/* Header Area */}
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-white flex items-center gap-2">
          Smart Transaction Import
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Upload bank statements in CSV, Excel, or PDF to extract and auto-categorize transactions using AI.
        </p>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-300 rounded-xl p-4 mb-6 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: Upload File */}
      {step === 'upload' && (
        <div className="space-y-8">
          <GlassCard className="p-8">
            <form onSubmit={handleUploadSubmit} className="space-y-6">
              
              {/* Drag Drop Dropzone Container */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-2xl p-10 text-center transition-all cursor-pointer flex flex-col items-center justify-center min-h-[240px] ${
                  isDragOver 
                    ? 'border-gold-500 bg-gold-500/5' 
                    : file 
                      ? 'border-emerald-500/50 bg-emerald-500/5' 
                      : 'border-white/10 hover:border-white/20 hover:bg-white/[0.01]'
                }`}
                onClick={() => document.getElementById('file-picker').click()}
              >
                <input
                  type="file"
                  id="file-picker"
                  onChange={handleFileChange}
                  accept=".csv,.xlsx,.xls,.pdf"
                  className="hidden"
                />

                {file ? (
                  <>
                    <CheckCircle2 className="w-12 h-12 text-emerald-400 mb-4 animate-scale-in" />
                    <h3 className="text-white font-bold text-lg mb-1">{file.name}</h3>
                    <p className="text-slate-400 text-xs">{(file.size / 1024).toFixed(1)} KB</p>
                  </>
                ) : (
                  <>
                    <Upload className="w-12 h-12 text-gold-500/60 mb-4" />
                    <h3 className="text-white font-bold text-lg mb-1">Drag and drop your statement file here</h3>
                    <p className="text-slate-400 text-sm mb-3">or click to browse your local device</p>
                    <p className="text-slate-500 text-xs uppercase tracking-wider font-semibold border border-white/5 bg-white/[0.02] px-3 py-1 rounded-full">
                      Supported: CSV, XLSX, XLS, PDF
                    </p>
                  </>
                )}
              </div>

              {/* Upload Button */}
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={!file}
                  className={`font-bold px-6 py-3 rounded-xl flex items-center gap-2 transition-all shadow-gold-glow ${
                    file 
                      ? 'bg-gold-500 hover:bg-gold-600 text-navy-950 hover:scale-[1.02] active:scale-95' 
                      : 'bg-white/5 text-slate-500 cursor-not-allowed border border-white/5'
                  }`}
                >
                  Parse & Process <ArrowRight className="w-4 h-4" />
                </button>
              </div>

            </form>
          </GlassCard>

          {/* Import Instruction Guidelines Card */}
          <GlassCard className="p-5 border-l-4 border-l-gold-500/60 flex gap-4">
            <Info className="w-6 h-6 text-gold-400 flex-shrink-0 mt-0.5" />
            <div className="text-sm">
              <h4 className="text-white font-bold mb-1">Bank Statement Requirements</h4>
              <p className="text-slate-400 leading-relaxed">
                KRED parses HDFC, SBI, ICICI, and generic statements. Make sure your statement contains distinct column headers for <strong>Date</strong>, <strong>Description/Narration</strong>, and <strong>Amount</strong>. If parsing fails, you can copy column values into a CSV template and upload.
              </p>
            </div>
          </GlassCard>

          {/* Import History Logs list */}
          <div className="space-y-4">
            <h3 className="text-xl font-bold text-white">Import History</h3>
            
            {historyLoading ? (
              <div className="text-center text-slate-400 py-10">Loading history logs...</div>
            ) : importHistory.length === 0 ? (
              <GlassCard className="text-center py-8 text-slate-400 text-sm">
                No imported transactions found. Upload your first statement file above.
              </GlassCard>
            ) : (
              <GlassCard className="overflow-x-auto p-0">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 bg-white/[0.02] text-xs font-bold text-slate-400 uppercase tracking-wider">
                      <th className="py-4 px-6">Date</th>
                      <th className="py-4 px-6">Description</th>
                      <th className="py-4 px-6">Category</th>
                      <th className="py-4 px-6 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-sm">
                    {importHistory.slice(0, 5).map((exp) => (
                      <tr key={exp.id} className="hover:bg-white/[0.02] transition-colors">
                        <td className="py-3 px-6 text-slate-300">
                          {new Date(exp.date).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </td>
                        <td className="py-3 px-6 text-slate-200">{exp.description}</td>
                        <td className="py-3 px-6">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${CATEGORY_COLORS[exp.category] || CATEGORY_COLORS.Other}`}>
                            {exp.category}
                          </span>
                        </td>
                        <td className="py-3 px-6 text-right font-bold text-white">
                          ₹{exp.amount.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </GlassCard>
          )}
        </div>
      </div>
      )}

      {/* STEP 2: Processing Progress Indicators */}
      {step === 'processing' && (
        <GlassCard className="py-16 text-center max-w-md mx-auto">
          <Loader2 className="w-12 h-12 text-gold-500 animate-spin mx-auto mb-6" />
          <h3 className="text-xl font-bold text-white mb-6">Processing Statement File</h3>
          
          <div className="space-y-4 max-w-xs mx-auto text-left">
            <div className="flex items-center justify-between">
              <span className={processingSubStep === 'parsing' ? 'text-gold-400 font-bold' : 'text-slate-400'}>
                Parsing statement text...
              </span>
              {processingSubStep !== 'parsing' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            </div>
            <div className="flex items-center justify-between">
              <span className={processingSubStep === 'extracting' ? 'text-gold-400 font-bold' : processingSubStep === 'parsing' ? 'text-slate-600' : 'text-slate-400'}>
                Extracting transaction items...
              </span>
              {['categorizing'].includes(processingSubStep) && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            </div>
            <div className="flex items-center justify-between">
              <span className={processingSubStep === 'categorizing' ? 'text-gold-400 font-bold' : 'text-slate-600'}>
                AI Categorization process...
              </span>
              {processingSubStep === 'finished' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            </div>
          </div>
        </GlassCard>
      )}

      {/* STEP 3: Review Table & Summary */}
      {step === 'review' && (
        <div className="space-y-8 animate-fade-in">
          
          {/* Summary Dashboard widgets */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            <GlassCard className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Transactions</p>
                <h3 className="text-2xl font-black text-white mt-1">{totalCount}</h3>
              </div>
              <div className="p-3 bg-white/5 border border-white/10 rounded-xl text-slate-400">
                <FileText className="w-6 h-6" />
              </div>
            </GlassCard>

            <GlassCard className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Imported Spend</p>
                <h3 className="text-2xl font-black text-gold-400 mt-1">₹{totalAmount.toLocaleString('en-IN')}</h3>
              </div>
              <div className="p-3 bg-gold-500/10 border border-gold-500/20 rounded-xl text-gold-400">
                <TrendingDown className="w-6 h-6" />
              </div>
            </GlassCard>

            <GlassCard className="p-5 flex items-center justify-between">
              <div className="w-full">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Top Category</p>
                <h3 className="text-xl font-bold text-white mt-1">
                  {Object.keys(categoryBreakdown).length > 0 
                    ? Object.keys(categoryBreakdown).reduce((a, b) => categoryBreakdown[a] > categoryBreakdown[b] ? a : b)
                    : 'None'
                  }
                </h3>
              </div>
              <div className="p-3 bg-white/5 border border-white/10 rounded-xl text-slate-400">
                <PieIcon className="w-6 h-6" />
              </div>
            </GlassCard>

          </div>

          {/* Detailed breakdown drawer */}
          <GlassCard className="p-5">
            <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Estimated Category Spends</h4>
            <div className="flex flex-wrap gap-3">
              {Object.entries(categoryBreakdown).map(([cat, amt]) => (
                <div 
                  key={cat} 
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${CATEGORY_COLORS[cat] || CATEGORY_COLORS.Other}`}
                >
                  <span>{cat}:</span>
                  <span className="font-black text-white">₹{amt.toLocaleString('en-IN')}</span>
                </div>
              ))}
            </div>
          </GlassCard>

          {/* Interactive Review Table list */}
          <GlassCard className="p-0 overflow-hidden">
            <div className="p-6 border-b border-white/10 flex justify-between items-center bg-white/[0.01]">
              <h3 className="text-lg font-bold text-white">Review Extracted Records</h3>
              <p className="text-xs text-slate-400">Please audit categories before saving to database.</p>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.02] text-xs font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-4 px-6">Date</th>
                    <th className="py-4 px-6">Description</th>
                    <th className="py-4 px-6">Amount</th>
                    <th className="py-4 px-6">Suggested Category</th>
                    <th className="py-4 px-6 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-sm">
                  {categorizedTransactions.map((t, idx) => (
                    <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                      
                      {/* Date */}
                      <td className="py-3.5 px-6 whitespace-nowrap text-slate-300">
                        {t.date}
                      </td>
                      
                      {/* Merchant Description */}
                      <td className="py-3.5 px-6 text-slate-200 font-medium">
                        {t.description}
                      </td>
                      
                      {/* Amount */}
                      <td className="py-3.5 px-6 text-white font-bold text-base">
                        ₹{t.amount.toLocaleString('en-IN')}
                      </td>
                      
                      {/* Editable Suggested Category */}
                      <td className="py-3.5 px-6">
                        <select
                          value={t.category}
                          onChange={(e) => handleCategoryChange(idx, e.target.value)}
                          className="glass-input !py-1 !px-2.5 text-xs bg-navy-950 font-semibold border-white/10 hover:border-gold-500/50 cursor-pointer"
                        >
                          {CATEGORIES.map(cat => (
                            <option key={cat} value={cat} className="bg-navy-950 text-white">
                              {cat}
                            </option>
                          ))}
                        </select>
                      </td>
                      
                      {/* Remove Row Action */}
                      <td className="py-3.5 px-6 text-center">
                        <button
                          onClick={() => handleRemoveTransaction(idx)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/15 transition-colors"
                          title="Exclude Row"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                      
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Footer buttons */}
            <div className="p-6 border-t border-white/10 bg-white/[0.01] flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setStep('upload');
                  setCategorizedTransactions([]);
                }}
                className="px-4 py-2.5 rounded-xl border border-white/10 text-slate-300 hover:text-white hover:bg-white/5 text-sm font-semibold transition-colors"
              >
                Cancel / Reset
              </button>
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={categorizedTransactions.length === 0}
                className="bg-gold-500 hover:bg-gold-600 disabled:bg-white/5 disabled:text-slate-500 text-navy-950 font-bold px-6 py-2.5 rounded-xl text-sm transition-all shadow-gold-glow"
              >
                Confirm Import ({categorizedTransactions.length} Items)
              </button>
            </div>

          </GlassCard>
        </div>
      )}

      {/* STEP 4: Success Message */}
      {step === 'success' && (
        <GlassCard className="py-16 text-center max-w-md mx-auto animate-scale-in">
          <CheckCircle2 className="w-16 h-16 text-emerald-400 mx-auto mb-6" />
          <h3 className="text-2xl font-black text-white mb-2">Import Successful!</h3>
          <p className="text-slate-400 text-sm max-w-xs mx-auto mb-8">
            {successMsg || `Successfully imported ${importedCount} transactions into your KRED expense log.`}
          </p>

          {importAlerts.length > 0 && (
            <div className="mb-6 text-left space-y-2 bg-navy-950/60 p-4 rounded-xl border border-white/5 max-w-xs mx-auto">
              <span className="text-[10px] font-bold text-amber-500 uppercase tracking-wider block mb-1">Budget Warnings Triggered</span>
              {importAlerts.map(a => (
                <div key={a.category} className="text-xs flex justify-between items-center text-slate-300">
                  <span className="font-semibold text-white">{a.category}</span>
                  <span className={a.alert_level === 'Exceeded' ? 'text-red-400 font-bold' : 'text-orange-400 font-bold'}>
                    {a.alert_level} ({a.percentage_used}%)
                  </span>
                </div>
              ))}
            </div>
          )}
          
          <div className="flex flex-col gap-3 max-w-xs mx-auto">
            <button
              onClick={() => navigate('/dashboard')}
              className="bg-gold-500 hover:bg-gold-600 text-navy-950 font-bold py-3 rounded-xl text-sm hover:scale-[1.02] active:scale-95 transition-all shadow-gold-glow"
            >
              Go to Dashboard
            </button>
            <button
              onClick={() => {
                setStep('upload');
                setCategorizedTransactions([]);
              }}
              className="px-4 py-3 rounded-xl border border-white/10 text-slate-300 hover:text-white hover:bg-white/5 text-sm font-semibold transition-colors"
            >
              Import Another File
            </button>
          </div>
        </GlassCard>
      )}

    </div>
  );
};

export default ImportTransactions;
