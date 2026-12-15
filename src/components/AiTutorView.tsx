import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { AiChatMessage, AiQuizQuestion, LearningMaterial } from '../types';

interface AiTutorViewProps {
  initialContextMaterial: LearningMaterial | null;
  onClearContextMaterial: () => void;
}

const STARTER_PROMPTS: Record<'Accounting' | 'Economics' | 'Business Studies' | 'General', string[]> = {
  Accounting: [
    'Show the NIE LKAS 01 Statement of Profit or Loss & Financial Position format (Rs. ’000)',
    'Explain Partnership Goodwill adjustment via Capital Accounts (Local A/L method)',
    'Prepare a LKAS 07 Cash Flow Statement (Indirect Method) in Rs. ’000',
    'Explain Stated Capital & Reserves under Companies Act No. 07 of 2007',
  ],
  Economics: [
    'Explain a unit tax vs subsidy on supply & demand (Local A/L Unit 2)',
    'How do CBSL instruments (OPR, SRR, OMO) control money supply M2b?',
    'Explain the Keynesian Multiplier & AD–AS equilibrium (Local A/L Unit 8)',
    'Summarize Sri Lanka Balance of Payments (Current vs Financial Account)',
  ],
  'Business Studies': [
    'Compare Partnership (1890 Ordinance) vs Limited Co. (Act No. 07 of 2007)',
    'Write NIE Paper II points on EPF, ETF, and HRM functions (Unit 12)',
    'Explain Credit Creation & CBSL role in Sri Lanka’s financial system (Unit 6)',
    'Explain Letter of Credit & Bill of Lading in International Trade (Unit 8)',
  ],
  General: [
    'Give me a Sri Lankan Local A/L (NIE) study plan for Paper I & II',
    'How to structure 3 hours for Local A/L Accounting Paper II (33 E II)?',
    'How to earn full marks in Economics Paper II (5 out of 8 questions)?',
    'Explain Marginal vs Absorption Costing in Local A/L Unit 15',
  ],
};

function renderInlineFormatting(text: string): React.ReactNode {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-slate-200/70 px-1 py-0.5 font-mono text-xs dark:bg-slate-800"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isMarkdownTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  return /^\|?[\s:-]+(\|[\s:-]+)+\|?$/.test(trimmed);
}

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Fenced code block (T-accounts, LKAS statements, aligned Rs. columns)
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip closing ```
      blocks.push(
        <pre
          key={`code-${i}`}
          className="my-2 overflow-x-auto rounded-xl border border-slate-200 bg-white p-3 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Markdown table block
    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      isMarkdownTableSeparator(lines[i + 1])
    ) {
      const headers = parseTableRow(line);
      i += 2; // skip header & separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-2 overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
        >
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/80 dark:border-slate-800 dark:bg-slate-800/70">
                {headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-3 py-2 font-semibold text-slate-900 dark:text-white whitespace-nowrap"
                  >
                    {renderInlineFormatting(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="border-b border-slate-100 last:border-b-0 dark:border-slate-800/70"
                >
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3 py-2 align-top text-slate-700 dark:text-slate-200"
                    >
                      {renderInlineFormatting(row[cIdx] || '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (!trimmed) {
      blocks.push(<div key={`sp-${i}`} className="h-1" />);
      i += 1;
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <h4
          key={`hd-${i}`}
          className="pt-1 font-display text-sm font-semibold text-slate-900 dark:text-white"
        >
          {renderInlineFormatting(headingMatch[2])}
        </h4>
      );
      i += 1;
      continue;
    }

    // Bullet item
    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      blocks.push(
        <div key={`bl-${i}`} className="flex items-start gap-2 pl-1">
          <span
            aria-hidden="true"
            className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-60"
          />
          <div className="flex-1">{renderInlineFormatting(bulletMatch[1])}</div>
        </div>
      );
      i += 1;
      continue;
    }

    blocks.push(<p key={`p-${i}`}>{renderInlineFormatting(line)}</p>);
    i += 1;
  }

  return <div className="space-y-1.5 text-sm leading-relaxed">{blocks}</div>;
}

export const AiTutorView: React.FC<AiTutorViewProps> = ({
  initialContextMaterial,
  onClearContextMaterial,
}) => {
  const [mobilePanel, setMobilePanel] = useState<'chat' | 'quiz' | 'timer'>('chat');
  const [subject, setSubject] = useState<'Accounting' | 'Economics' | 'Business Studies' | 'General'>(
    initialContextMaterial?.subject || 'Accounting'
  );
  const [formatMode, setFormatMode] = useState<'standard' | 'marking_scheme' | 'accounting_statement'>('standard');
  const [question, setQuestion] = useState('');
  const [loadingAnswer, setLoadingAnswer] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [messages, setMessages] = useLocalStorage<AiChatMessage[]>(
    'primeed_ai_chat_history_v1',
    []
  );

  // Interactive Quiz State
  const [quizTopic, setQuizTopic] = useState(
    initialContextMaterial?.topic || initialContextMaterial?.title || ''
  );
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState('');
  const [quizQuestions, setQuizQuestions] = useState<AiQuizQuestion[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});

  // Study Focus Timer State
  const [timerPresetMinutes, setTimerPresetMinutes] = useState<25 | 45 | 5>(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [completedSessions, setCompletedSessions] = useLocalStorage<number>(
    'primeed_study_sessions_v1',
    0
  );

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialContextMaterial) {
      setSubject(initialContextMaterial.subject);
      setQuizTopic(initialContextMaterial.topic || initialContextMaterial.title);
      setMobilePanel('chat');
    }
  }, [initialContextMaterial]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loadingAnswer]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setCompletedSessions((c) => c + 1);
          return timerPresetMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerPresetMinutes, setCompletedSessions]);

  const selectTimerPreset = (minutes: 25 | 45 | 5) => {
    setTimerRunning(false);
    setTimerPresetMinutes(minutes);
    setSecondsLeft(minutes * 60);
  };

  const formattedTimer = `${String(Math.floor(secondsLeft / 60)).padStart(2, '0')}:${String(
    secondsLeft % 60
  ).padStart(2, '0')}`;

  const askAiTutor = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loadingAnswer) return;

    setErrorMsg('');
    const userMsg: AiChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      subject,
      contextTitle: initialContextMaterial?.title,
      createdAtMs: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setQuestion('');
    setLoadingAnswer(true);

    try {
      const response = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'tutor',
          formatMode,
          question: trimmed,
          subject,
          contextTitle: initialContextMaterial?.title || '',
          contextLecturer: initialContextMaterial?.lecturerName || '',
          contextTopic: initialContextMaterial?.topic || '',
          history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = (await response.json()) as { answer?: string; error?: string };
      if (!response.ok || !data.answer) {
        throw new Error(data.error || 'Unable to get an answer from the AI Tutor.');
      }

      const aiMsg: AiChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.answer,
        subject,
        createdAtMs: Date.now(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Something went wrong while asking Prime Ed AI.'
      );
    } finally {
      setLoadingAnswer(false);
    }
  };

  const handleGenerateQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    const topic = quizTopic.trim() || `${subject} fundamentals`;
    setQuizError('');
    setQuizLoading(true);
    setSelectedAnswers({});

    try {
      const response = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'quiz',
          question: topic,
          subject,
          contextTitle: initialContextMaterial?.title || '',
        }),
      });

      const data = (await response.json()) as {
        questions?: AiQuizQuestion[];
        error?: string;
      };
      if (!response.ok || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error(data.error || 'Unable to generate practice questions right now.');
      }
      setQuizQuestions(data.questions);
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : 'Could not generate quiz.');
    } finally {
      setQuizLoading(false);
    }
  };

  const quizAnsweredCount = Object.keys(selectedAnswers).length;
  const quizCorrectCount = quizQuestions.reduce(
    (sum, q, idx) => (selectedAnswers[idx] === q.correctIndex ? sum + 1 : sum),
    0
  );

  return (
    <div className="space-y-5">
      {/* Mobile Sub-switcher */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/75 p-1 lg:hidden dark:bg-slate-800/80">
        {(
          [
            { id: 'chat', label: 'Ask AI' },
            { id: 'quiz', label: 'Practice Quiz' },
            { id: 'timer', label: 'Study Timer' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobilePanel(tab.id)}
            className={`min-h-[40px] rounded-lg px-2 text-xs font-medium transition-colors whitespace-nowrap ${
              mobilePanel === tab.id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Main AI Chat & Quiz Workspace */}
        <div className="space-y-5 lg:col-span-8">
          {/* AI Tutor Chat Card */}
          <section
            className={`${
              mobilePanel === 'chat' ? 'flex' : 'hidden lg:flex'
            } flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden dark:border-slate-800 dark:bg-slate-900 dark:festive:border-emerald-900/50 dark:festive:bg-[#0D2118]`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Prime Ed AI Study Tutor
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Sri Lankan Local G.C.E. A/L Syllabus (NIE Grades 12 &amp; 13 · LKAS / SLFRS).
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={subject}
                  onChange={(e) =>
                    setSubject(
                      e.target.value as 'Accounting' | 'Economics' | 'Business Studies' | 'General'
                    )
                  }
                  aria-label="Select study subject"
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="Accounting">Accounting (Local A/L)</option>
                  <option value="Economics">Economics (Local A/L)</option>
                  <option value="Business Studies">Business Studies (Local A/L)</option>
                  <option value="General">General Local A/L</option>
                </select>

                <select
                  value={formatMode}
                  onChange={(e) =>
                    setFormatMode(
                      e.target.value as 'standard' | 'marking_scheme' | 'accounting_statement'
                    )
                  }
                  aria-label="Select Sri Lankan A/L answer format"
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="standard">Standard A/L Tutor</option>
                  <option value="marking_scheme">Paper II Marking Scheme</option>
                  <option value="accounting_statement">LKAS / Statement Format</option>
                </select>

                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    aria-label="Clear conversation"
                    title="Clear conversation"
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {initialContextMaterial && (
              <div className="flex items-center justify-between gap-2 border-b border-amber-200/70 bg-amber-50/70 px-4 py-2 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
                <span className="truncate">
                  Lesson context: <strong>{initialContextMaterial.title}</strong>
                </span>
                <button
                  type="button"
                  onClick={onClearContextMaterial}
                  className="shrink-0 font-medium underline hover:no-underline"
                >
                  Clear
                </button>
              </div>
            )}

            {/* Message Feed */}
            <div className="min-h-[300px] max-h-[52vh] overflow-y-auto p-4 sm:p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="space-y-4 py-2">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Try a quick {subject} question:
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {STARTER_PROMPTS[subject].map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => askAiTutor(prompt)}
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-emerald-700/40 hover:bg-white dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[90%] sm:max-w-[82%] rounded-2xl px-4 py-3 ${
                        msg.role === 'user'
                          ? 'bg-slate-900 text-white dark:bg-blue-600 festive:bg-[#14532D] dark:festive:bg-red-700'
                          : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                      }`}
                    >
                      {renderFormattedText(msg.text)}
                    </div>
                  </div>
                ))
              )}

              {loadingAnswer && (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
                    Preparing step-by-step explanation...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mx-4 mb-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {errorMsg}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                askAiTutor(question);
              }}
              className="flex items-end gap-2 border-t border-slate-100 p-3 sm:p-4 dark:border-slate-800"
            >
              <textarea
                rows={1}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    askAiTutor(question);
                  }
                }}
                placeholder={`Ask a ${subject} question or paste a problem...`}
                aria-label="Ask Prime Ed AI a question"
                className="min-h-[44px] max-h-32 flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <button
                type="submit"
                disabled={loadingAnswer || !question.trim()}
                aria-label="Send question"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 festive:bg-[#14532D] festive:hover:bg-[#166534] dark:festive:bg-red-700 dark:festive:hover:bg-red-600 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Ask</span>
              </button>
            </form>
          </section>

          {/* Interactive Practice Quiz Generator */}
          <section
            className={`${
              mobilePanel === 'quiz' ? 'block' : 'hidden lg:block'
            } rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-900 dark:festive:border-emerald-900/50 dark:festive:bg-[#0D2118]`}
          >
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Sri Lankan A/L Paper I Practice Quiz
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Generates 3 official 5-option (1–5) Paper I MCQs with Sri Lankan syllabus marking explanations.
            </p>

            <form onSubmit={handleGenerateQuiz} className="mt-3.5 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={quizTopic}
                onChange={(e) => setQuizTopic(e.target.value)}
                placeholder="e.g., Incomplete Records, Elasticity of Demand, Cash Flow..."
                aria-label="Quiz topic"
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <button
                type="submit"
                disabled={quizLoading}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-xs sm:text-sm font-medium text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700 festive:bg-[#14532D] festive:hover:bg-[#166534] disabled:opacity-50 whitespace-nowrap"
              >
                <Sparkles className="h-4 w-4" />
                <span>{quizLoading ? 'Generating...' : 'Generate 3 MCQs'}</span>
              </button>
            </form>

            {quizError && (
              <p role="alert" className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
                {quizError}
              </p>
            )}

            {quizQuestions.length > 0 && (
              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    Answered <strong className="font-mono tabular-nums">{quizAnsweredCount}</strong> /{' '}
                    <span className="font-mono tabular-nums">{quizQuestions.length}</span>
                  </span>
                  <span className="font-medium text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                    Score: {quizCorrectCount} / {quizQuestions.length}
                  </span>
                </div>

                {quizQuestions.map((q, qIdx) => {
                  const chosen = selectedAnswers[qIdx];
                  const isAnswered = chosen !== undefined;
                  return (
                    <div
                      key={qIdx}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
                    >
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {qIdx + 1}. {q.question}
                      </p>
                      <div className="mt-3 grid grid-cols-1 gap-2">
                        {q.options.map((opt, optIdx) => {
                          const isSelected = chosen === optIdx;
                          const isCorrectOption = optIdx === q.correctIndex;
                          let style =
                            'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300';

                          if (isAnswered) {
                            if (isCorrectOption) {
                              style =
                                'border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-200';
                            } else if (isSelected) {
                              style =
                                'border-rose-500 bg-rose-50 text-rose-900 dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-200';
                            }
                          }

                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={isAnswered}
                              onClick={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                              }
                              className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs sm:text-sm transition-colors ${style}`}
                            >
                              <span>
                                <strong className="mr-2 font-mono">
                                  ({optIdx + 1})
                                </strong>
                                {opt}
                              </span>
                              {isAnswered && isCorrectOption && (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                              )}
                              {isAnswered && isSelected && !isCorrectOption && (
                                <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {isAnswered && (
                        <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          <strong>Explanation:</strong> {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Side Tools: Focus Timer & Exam Prep Tips */}
        <aside
          className={`${
            mobilePanel === 'timer' ? 'block' : 'hidden lg:block'
          } space-y-5 lg:col-span-4`}
        >
          <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 dark:festive:border-emerald-900/50 dark:festive:bg-[#0D2118]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Study Focus Timer
                </h3>
              </div>
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {completedSessions} sessions
              </span>
            </div>

            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Time your past paper drills or reading blocks.
            </p>

            <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              {([25, 45, 5] as const).map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => selectTimerPreset(mins)}
                  className={`min-h-[36px] rounded-lg text-xs font-medium transition-colors ${
                    timerPresetMinutes === mins
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {mins === 5 ? '5m Break' : `${mins}m Focus`}
                </button>
              ))}
            </div>

            <div className="my-5 text-center font-mono text-4xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-white">
              {formattedTimer}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800 dark:bg-blue-600 festive:bg-[#14532D] festive:hover:bg-[#166534]"
              >
                {timerRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{timerRunning ? 'Pause' : 'Start'}</span>
              </button>
              <button
                type="button"
                onClick={() => selectTimerPreset(timerPresetMinutes)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reset</span>
              </button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
};
