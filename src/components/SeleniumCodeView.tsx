import { useMemo, useState } from 'react';
import { Check, Copy, Download, Terminal } from 'lucide-react';
import { generateSeleniumScript } from '../lib/seleniumGenerator.ts';
import type { SeleniumLanguage, TestSuite } from '../types/qa.ts';

interface SeleniumCodeViewProps {
  suite: TestSuite;
}

const LANGUAGES: Array<{ id: SeleniumLanguage; label: string; framework: string }> = [
  { id: 'nodejs', label: 'Node.js', framework: 'Mocha + selenium-webdriver' },
  { id: 'python', label: 'Python', framework: 'Pytest + selenium' },
  { id: 'java', label: 'Java', framework: 'JUnit 5 + Selenium' },
];

export function SeleniumCodeView({ suite }: SeleniumCodeViewProps) {
  const [language, setLanguage] = useState<SeleniumLanguage>('nodejs');
  const [baseOrigin, setBaseOrigin] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000'
  );
  const [copied, setCopied] = useState(false);

  const generated = useMemo(
    () => generateSeleniumScript(suite, language, baseOrigin),
    [suite, language, baseOrigin]
  );

  const lines = useMemo(() => generated.code.split('\n'), [generated.code]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generated.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard fallback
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
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Selenium Script Translator — {suite.name}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Translates all {suite.steps.filter((s) => s.enabled).length} enabled steps into runnable Selenium WebDriver test code.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {LANGUAGES.map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => setLanguage(lang.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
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
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Code</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download {generated.filename}</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Terminal className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="font-medium text-slate-800">
            {LANGUAGES.find((l) => l.id === language)?.framework}
          </span>
          <span aria-hidden="true">·</span>
          <code className="px-2 py-0.5 bg-slate-100 rounded text-slate-800 font-mono text-[11px]">
            {generated.runCommand}
          </code>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="selenium-base-url" className="text-xs text-slate-500 whitespace-nowrap">
            Base Origin
          </label>
          <input
            id="selenium-base-url"
            type="text"
            value={baseOrigin}
            onChange={(e) => setBaseOrigin(e.target.value)}
            className="w-64 px-2.5 py-1 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-900"
          />
        </div>
      </div>

      <div className="bg-slate-950 border border-slate-800 rounded-lg overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs text-slate-300">
          <span className="font-mono">{generated.filename}</span>
          <span className="font-mono tabular-nums text-slate-400">{lines.length} lines</span>
        </div>
        <div className="overflow-x-auto max-h-[540px] py-3">
          <table className="w-full border-collapse font-mono text-xs leading-relaxed">
            <tbody>
              {lines.map((line, idx) => (
                <tr key={idx} className="hover:bg-slate-900/70">
                  <td className="select-none px-4 py-0.5 text-right text-slate-600 tabular-nums w-12 align-top">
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
    </div>
  );
}
