import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileUp,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { BrowserMode, TestSuite } from '../types/qa.ts';

interface WorkspaceToolbarProps {
  suites: TestSuite[];
  activeSuite: TestSuite;
  displayUrl: string;
  browserMode: BrowserMode;
  windowConnected: boolean;
  runningStepLabel: string | null;
  onSelectSuite: (id: string) => void;
  onCreateSuite: (input: { name: string; testCaseId: string; targetUrl: string }) => void;
  onRenameSuite: (suiteId: string, name: string) => void;
  onDeleteSuite: (id: string) => void;
  onResetSuites: () => void;
  onUpdateSuiteMeta: (patch: Partial<Pick<TestSuite, 'name' | 'testCaseId' | 'targetUrl'>>) => void;
  onLaunchWindow: (url: string) => void;
  onExportExcel: () => void;
  onExportJson: () => void;
  onImportFile: (file: File) => void;
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return 'https://demoqa.com/';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
  return `https://${trimmed}`;
}

export function WorkspaceToolbar({
  suites,
  activeSuite,
  displayUrl,
  browserMode,
  windowConnected,
  runningStepLabel,
  onSelectSuite,
  onCreateSuite,
  onRenameSuite,
  onDeleteSuite,
  onResetSuites,
  onUpdateSuiteMeta,
  onLaunchWindow,
  onExportExcel,
  onExportJson,
  onImportFile,
}: WorkspaceToolbarProps) {
  const [urlInput, setUrlInput] = useState(displayUrl);
  const [suiteMenuOpen, setSuiteMenuOpen] = useState(false);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);

  // Inline rename inside Saved Suites dropdown
  const [renamingSuiteId, setRenamingSuiteId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  // New Suite modal state (requires user to enter test suite name)
  const [newSuiteModalOpen, setNewSuiteModalOpen] = useState(false);
  const [newSuiteName, setNewSuiteName] = useState('');
  const [newSuiteTcId, setNewSuiteTcId] = useState('');
  const [newSuiteUrl, setNewSuiteUrl] = useState('');
  const [newSuiteError, setNewSuiteError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const launchLinkRef = useRef<HTMLAnchorElement | null>(null);
  const suiteMenuRef = useRef<HTMLDivElement | null>(null);
  const fileMenuRef = useRef<HTMLDivElement | null>(null);
  const newSuiteNameInputRef = useRef<HTMLInputElement | null>(null);
  const tcNameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setUrlInput(displayUrl);
  }, [displayUrl]);

  useEffect(() => {
    if (newSuiteModalOpen) {
      setTimeout(() => newSuiteNameInputRef.current?.focus(), 0);
    }
  }, [newSuiteModalOpen]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (suiteMenuRef.current && !suiteMenuRef.current.contains(target)) {
        setSuiteMenuOpen(false);
        setRenamingSuiteId(null);
      }
      if (fileMenuRef.current && !fileMenuRef.current.contains(target)) {
        setFileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const openNewSuiteModal = () => {
    setNewSuiteName('');
    setNewSuiteTcId(`TC-${suites.length + 101}`);
    setNewSuiteUrl(displayUrl || activeSuite.targetUrl || 'https://demoqa.com/');
    setNewSuiteError(null);
    setSuiteMenuOpen(false);
    setNewSuiteModalOpen(true);
  };

  const handleConfirmNewSuite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSuiteName.trim()) {
      setNewSuiteError('Please enter a name for the new test suite.');
      newSuiteNameInputRef.current?.focus();
      return;
    }
    onCreateSuite({
      name: newSuiteName.trim(),
      testCaseId: newSuiteTcId.trim() || `TC-${suites.length + 101}`,
      targetUrl: newSuiteUrl.trim() || 'https://demoqa.com/',
    });
    setNewSuiteModalOpen(false);
  };

  const commitInlineRename = (suiteId: string) => {
    if (renameDraft.trim()) {
      onRenameSuite(suiteId, renameDraft.trim());
    }
    setRenamingSuiteId(null);
  };

  const resolvedUrl = normalizeUrl(urlInput);
  const proxyHref = `/api/proxy?url=${encodeURIComponent(resolvedUrl)}&sf_target=record`;

  return (
    <>
      <div className="bg-white border border-slate-200 rounded-lg p-3.5 space-y-3">
        {/* Row 1: Suite selector dropdown + TC ID & TC Name fields + consolidated File dropdown */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            <div className="relative" ref={suiteMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setSuiteMenuOpen((v) => !v);
                  setRenamingSuiteId(null);
                }}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-md text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="max-w-[180px] truncate">{activeSuite.name}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {suiteMenuOpen && (
                <div className="absolute left-0 mt-1.5 w-80 bg-white border border-slate-200 rounded-lg shadow-lg z-30 py-1.5">
                  <div className="px-3 py-1 text-[11px] font-semibold text-slate-400">
                    Saved Suites ({suites.length})
                  </div>
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                    {suites.map((suite) => {
                      const isRenaming = renamingSuiteId === suite.id;
                      return (
                        <div
                          key={suite.id}
                          className={`flex items-center justify-between gap-1.5 px-3 py-2 text-xs ${
                            suite.id === activeSuite.id
                              ? 'bg-blue-50/70 text-blue-900 font-semibold'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {isRenaming ? (
                            <div className="flex items-center gap-1 flex-1 min-w-0">
                              <input
                                type="text"
                                autoFocus
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    commitInlineRename(suite.id);
                                  } else if (e.key === 'Escape') {
                                    setRenamingSuiteId(null);
                                  }
                                }}
                                aria-label="Rename Test Suite"
                                className="flex-1 min-w-0 px-2 py-1 text-xs font-normal bg-white border border-blue-500 rounded text-slate-900 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => commitInlineRename(suite.id)}
                                title="Save name"
                                className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingSuiteId(null)}
                                title="Cancel rename"
                                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectSuite(suite.id);
                                  setSuiteMenuOpen(false);
                                }}
                                className="flex-1 min-w-0 text-left truncate cursor-pointer"
                              >
                                {suite.testCaseId} · {suite.name}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRenamingSuiteId(suite.id);
                                  setRenameDraft(suite.name);
                                }}
                                title="Rename suite"
                                className="p-1 text-slate-400 hover:text-blue-600 cursor-pointer shrink-0"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              {suites.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteSuite(suite.id);
                                    setSuiteMenuOpen(false);
                                  }}
                                  title="Delete suite"
                                  className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="border-t border-slate-200 mt-1 pt-1 px-1.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={openNewSuiteModal}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50 rounded cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Test Suite</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetSuites();
                        setSuiteMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50 rounded cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restore Starter Suite</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={openNewSuiteModal}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white hover:bg-slate-50 border border-slate-300 rounded-md text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-blue-600" />
              <span>New Suite</span>
            </button>

            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 whitespace-nowrap">
              <span>TC ID</span>
              <input
                type="text"
                value={activeSuite.testCaseId}
                onChange={(e) => onUpdateSuiteMeta({ testCaseId: e.target.value })}
                aria-label="Test Case ID"
                className="w-24 px-2.5 py-1.5 text-xs font-mono font-semibold bg-slate-50 border border-slate-200 rounded-md text-slate-800"
              />
            </label>

            <label className="inline-flex items-center gap-1.5 flex-1 min-w-[220px] max-w-md text-[11px] font-semibold text-slate-500 whitespace-nowrap">
              <span>TC Name</span>
              <div className="relative flex-1 min-w-0 flex items-center">
                <input
                  ref={tcNameInputRef}
                  type="text"
                  value={activeSuite.name}
                  onChange={(e) => onUpdateSuiteMeta({ name: e.target.value })}
                  aria-label="Test Case Name"
                  className="w-full pr-7 pl-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:border-slate-300 focus:border-blue-600 rounded-md text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => {
                    tcNameInputRef.current?.focus();
                    tcNameInputRef.current?.select();
                  }}
                  title="Rename active TC suite"
                  className="absolute right-1.5 p-1 text-slate-400 hover:text-blue-600 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </button>
              </div>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative" ref={fileMenuRef}>
              <button
                type="button"
                onClick={() => setFileMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white hover:bg-slate-50 border border-slate-300 rounded-md text-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                <span>Excel & Files</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {fileMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-lg shadow-lg z-30 py-1">
                  <button
                    type="button"
                    onClick={() => {
                      onExportExcel();
                      setFileMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Export Excel (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      fileInputRef.current?.click();
                      setFileMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5 text-blue-600" />
                    <span>Import Excel / JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onExportJson();
                      setFileMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    <span>Export JSON Suite</span>
                  </button>
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onImportFile(file);
                    e.target.value = '';
                  }
                }}
              />
            </div>
          </div>
        </div>

        {/* Row 2: Target URL + Open Recorder Window */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-1 min-w-[260px]">
            <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">Target URL</span>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onBlur={() => onUpdateSuiteMeta({ targetUrl: resolvedUrl })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  launchLinkRef.current?.click();
                }
              }}
              placeholder="https://demoqa.com/text-box"
              aria-label="Target Website URL"
              className="flex-1 min-w-0 px-3 py-1.5 text-xs font-mono bg-slate-50 border border-slate-300 rounded-md text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
            />

            <a
              ref={launchLinkRef}
              href={proxyHref}
              target="stepforge_record_window"
              rel="opener"
              onClick={() => onLaunchWindow(resolvedUrl)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Recorder Window</span>
            </a>
          </div>
        </div>

        {/* Quiet inline status line */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-2 truncate">
            {runningStepLabel ? (
              <span className="text-emerald-700 font-medium tabular-nums">{runningStepLabel}</span>
            ) : browserMode === 'record' ? (
              <span className="text-red-700 font-medium">
                Recording active in Recorder Window — actions auto-convert into steps and Selenium code.
              </span>
            ) : browserMode === 'assert' ? (
              <span className="text-blue-700 font-medium">
                Assert Element spy active — click any element in the Recorder Window to capture a check.
              </span>
            ) : windowConnected ? (
              <span className="text-emerald-700 font-medium">
                Recorder window connected · Use Record or Assert Element in the opened window toolbar
              </span>
            ) : (
              <span>
                Click Open Recorder Window to record & assert manually, or click Run Automation / Run Headless above.
              </span>
            )}
          </div>
          <span className="font-mono text-slate-400 truncate max-w-sm">{displayUrl}</span>
        </div>
      </div>

      {newSuiteModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onKeyDown={(e) => {
            if (e.key === 'Escape') setNewSuiteModalOpen(false);
          }}
        >
          <form
            onSubmit={handleConfirmNewSuite}
            className="w-full max-w-md bg-white border border-slate-200 rounded-lg shadow-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Create New Test Suite</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Set the suite name, test case ID, and target website URL before recording.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewSuiteModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Test Suite / TC Name
                </label>
                <input
                  ref={newSuiteNameInputRef}
                  type="text"
                  value={newSuiteName}
                  onChange={(e) => {
                    setNewSuiteName(e.target.value);
                    if (newSuiteError) setNewSuiteError(null);
                  }}
                  placeholder="e.g. DemoQA Registration Flow"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-blue-600"
                />
                {newSuiteError && (
                  <p className="mt-1 text-[11px] text-red-600">{newSuiteError}</p>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">TC ID</label>
                  <input
                    type="text"
                    value={newSuiteTcId}
                    onChange={(e) => setNewSuiteTcId(e.target.value)}
                    placeholder="TC-102"
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-md text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Target URL
                  </label>
                  <input
                    type="text"
                    value={newSuiteUrl}
                    onChange={(e) => setNewSuiteUrl(e.target.value)}
                    placeholder="https://demoqa.com/"
                    className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-md text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setNewSuiteModalOpen(false)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md cursor-pointer"
              >
                Create Suite
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
