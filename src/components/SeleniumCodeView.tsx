import { useMemo, useState } from 'react';
import { Check, Copy, Download, Terminal } from 'lucide-react';
import { generateSeleniumScript } from '../lib/seleniumGenerator.ts';
import type { SeleniumLanguage, TestSuite } from '../types/qa.ts';

interface SeleniumCodeViewProps {
  suite: TestSuite;
  headless: boolean;
}

const LANGUAGES: Array<{ id: SeleniumLanguage; label: string; framework: string }> = [
  { id: 'nodejs', label: 'Node.js', framework: 'Mocha' },
  { id: 'python', label: 'Python', framework: 'Pytest' },
  { id: 'java', label: 'Java', framework: 'JUnit 5' },
];

export function SeleniumCodeView({ suite, headless }: SeleniumCodeViewProps) {
  const [language, setLanguage] = useState<SeleniumLanguage>('nodejs');
  const [baseOrigin, setBaseOrigin] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'
  );
  const [copied, setCopied] = useState(false);

  const generated = useMemo(
    () => generateSeleniumScript(suite, language, baseOrigin, { headless }),
    [suite, language, baseOrigin, headless]
  );

  const lines = useMemo(() => generated.code.split('\n'), [generated.code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generated.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownload = () => {
    const blob = new Blob([generated.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = generated.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg flex flex-col min-h-[620px] h-[calc(100vh-230px)] overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Live Selenium Script
          </h3>
          <p className="text-[11px] text-slate-500 tabular-nums">
            Auto-synced · {suite.steps.filter((s) => s.enabled).length} steps ·{' '}
            {headless ? 'Headless Chrome' : 'Standard Chrome'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-200/70 rounded-md">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => setLanguage(lang.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  language === lang.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </button>
        </div>
      </div>

      <div className="px-4 py-2 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 text-slate-600 min-w-0">
          <Terminal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="font-medium text-slate-800 shrink-0">
            {LANGUAGES.find((l) => l.id === language)?.framework}
          </span>
          <span aria-hidden="true">·</span>
          <code className="px-1.5 py-0.5 bg-slate-100 rounded text-slate-800 font-mono truncate">
            {generated.runCommand}
          </code>
        </div>

        {!suite.targetUrl.startsWith('http') && (
          <input
            type="text"
            value={baseOrigin}
            onChange={(e) => setBaseOrigin(e.target.value)}
            aria-label="Base Origin"
            className="w-44 px-2 py-0.5 text-[11px] font-mono bg-slate-50 border border-slate-200 rounded text-slate-800"
          />
        )}
      </div>

      <div className="flex-1 bg-slate-950 overflow-auto py-3">
        <table className="w-full border-collapse font-mono text-xs leading-relaxed">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx} className="hover:bg-slate-900/70">
                <td className="select-none px-3 py-0.5 text-right text-slate-600 tabular-nums w-10 align-top">
                  {idx + 1}
                </td>
                <td className="pr-4 py-0.5 text-slate-100 whitespace-pre">
                  {line || ' '}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
