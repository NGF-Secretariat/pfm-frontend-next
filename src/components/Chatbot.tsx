"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowUpRight,
  Check,
  Copy,
  FileSpreadsheet,
  MessageCircle,
  Mic,
  Sparkles,
  Square,
  X,
} from "lucide-react";
import chatService from "../service/chatService";
import ChatMiniChart, { type ChatChartData } from "./ChatMiniChart";
import {
  copyTextToClipboard,
  exportTablesToExcel,
  extractMarkdownTables,
} from "../utils/chatHelpers";

const chatModeLabel =
  chatService.mode() === "mcp"
    ? "MCP proxy mode"
    : "AI & FAQ Assistant";

const QUICK_PROMPTS: Array<{ label: string; prompt: string }> = [
  { label: "Compare States", prompt: "Compare Lagos and Kano in 2023" },
  { label: "Top 5 Revenue", prompt: "Top 5 states by actual revenue in 2023" },
  { label: "National Summary", prompt: "National aggregate budget" },
  { label: "Health Spending", prompt: "Health and education spending" },
  { label: "South West Budget", prompt: "South West states budget" },
  { label: "Latest Articles", prompt: "Latest blog articles" },
];

type ChatOption = {
  id: number | string;
  label: string;
  category?: string | null;
};

type ChatDeepLink = {
  label: string;
  href: string;
};

type Message = {
  role: "user" | "bot";
  text: string;
  options?: ChatOption[];
  links?: ChatDeepLink[];
  chart?: ChatChartData;
  provider?: string;
  isWelcome?: boolean;
};

const FALLBACK_WELCOME: Message = {
  role: "bot",
  text: "Hello! 👋 How can I help you today?",
  isWelcome: true,
};

type FailedRequest = {
  request: () => Promise<any>;
};

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  0: { transcript: string };
};

type SpeechRecognitionEventLike = {
  results: ArrayLike<SpeechRecognitionResultLike>;
};

type SpeechRecognitionErrorEventLike = {
  error: string;
};

type SpeechRecognitionInstance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

const emptySubscribe = () => () => {};
const getVoiceSupportedClient = () => Boolean(getSpeechRecognitionCtor());
const getVoiceSupportedServer = () => false;

const markdownComponents: Components = {
  p: ({ children }) => <p className="mb-2 leading-relaxed last:mb-0">{children}</p>,
  ul: ({ children }) => (
    <ul className="mb-2 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-gray-900">{children}</strong>,
  h1: ({ children }) => (
    <h3 className="mb-1.5 mt-2 text-sm font-semibold text-gray-900 first:mt-0">{children}</h3>
  ),
  h2: ({ children }) => (
    <h4 className="mb-1.5 mt-2 text-sm font-semibold text-gray-900 first:mt-0">{children}</h4>
  ),
  h3: ({ children }) => (
    <h5 className="mb-1 mt-2 text-sm font-semibold text-gray-900 first:mt-0">{children}</h5>
  ),
  a: ({ href, children }) => {
    if (href && href.startsWith("/")) {
      return (
        <Link
          href={href}
          className="break-all font-medium text-green-700 underline hover:text-green-900"
        >
          {children}
        </Link>
      );
    }

    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all font-medium text-green-700 underline hover:text-green-900"
      >
        {children}
      </a>
    );
  },
  pre: ({ children }) => (
    <pre className="my-2 overflow-x-auto rounded-lg bg-gray-900 p-3 text-xs text-gray-100 [&_code]:bg-transparent [&_code]:p-0 [&_code]:text-inherit">
      {children}
    </pre>
  ),
  code: ({ children }) => (
    <code className="rounded bg-gray-100 px-1 py-0.5 font-mono text-xs text-gray-800">
      {children}
    </code>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-green-600 pl-3 text-gray-600">
      {children}
    </blockquote>
  ),
  table: ({ children }) => (
    <div className="my-2 overflow-x-auto">
      <table className="min-w-full border-collapse text-xs">{children}</table>
    </div>
  ),
  th: ({ children }) => (
    <th className="border border-gray-200 bg-gray-50 px-2 py-1 text-left font-semibold text-gray-700">
      {children}
    </th>
  ),
  td: ({ children }) => (
    <td className="border border-gray-200 px-2 py-1 text-gray-700">{children}</td>
  ),
};

export default function Chatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [showTeaser, setShowTeaser] = useState(true);

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastFailedRequest, setLastFailedRequest] = useState<FailedRequest | null>(null);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [isListening, setIsListening] = useState(false);
  const voiceSupported = useSyncExternalStore(
    emptySubscribe,
    getVoiceSupportedClient,
    getVoiceSupportedServer,
  );

  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);
  const welcomeMessageRef = useRef<Message>(FALLBACK_WELCOME);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const baseTranscriptRef = useRef("");
  const latestTranscriptRef = useRef("");
  const restartTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore cleanup errors
      }
      recognitionRef.current = null;
    };
  }, []);

  // Lazy-load the welcome message and options only when the user opens the chat
  // so initial page loads stay fast for visitors and search crawlers.
  useEffect(() => {
    if (!isOpen || initialized.current) return;
    initialized.current = true;

    async function loadWelcome() {
      try {
        const response = await chatService.suggestions();
        const data = response.data;
        const welcome: Message = {
          role: "bot",
          text: data.reply || FALLBACK_WELCOME.text,
          options: data.options ?? [],
          links: data.links ?? [],
          isWelcome: true,
        };

        welcomeMessageRef.current = welcome;
        setMessages([welcome]);
      } catch {
        welcomeMessageRef.current = FALLBACK_WELCOME;
        setMessages([FALLBACK_WELCOME]);
      }
    }

    loadWelcome();
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    } else if (shouldKeepListeningRef.current || recognitionRef.current) {
      shouldKeepListeningRef.current = false;
      if (restartTimerRef.current !== null) {
        window.clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop errors
      }
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [messages, loading, isOpen]);

  async function executeRequest(request: () => Promise<any>) {
    setError("");
    setLastFailedRequest(null);
    setLoading(true);

    try {
      const response = await request();
      const data = response.data;

      setMessages((prev) => [
        ...prev,
        {
          role: "bot",
          text: data?.reply ?? "I couldn't find an answer to that question.",
          options: data?.options ?? [],
          links: Array.isArray(data?.links) ? data.links : [],
          chart: data?.chart && Array.isArray(data.chart.items) ? data.chart : undefined,
          provider: typeof data?.provider === "string" ? data.provider : undefined,
        },
      ]);
    } catch (err) {
      setError(chatService.getErrorMessage(err));
      setLastFailedRequest({ request });
    } finally {
      setLoading(false);
    }
  }

  // Shared function for sending a question to the relevant endpoint.
  async function sendQuestion(
    question: string,
    request: () => Promise<any>,
  ) {
    if (loading) return;

    setMessages((prev) => [
      ...prev,
      { role: "user", text: question },
    ]);

    await executeRequest(request);
  }

  async function submitPrompt(promptText: string) {
    const question = promptText.trim();
    if (!question || loading) return;

    const history = messages
      .filter((m) => !m.isWelcome)
      .map((m) => ({
        role: m.role === "user" ? "user" : "assistant",
        content: m.text,
      }));

    await sendQuestion(question, () =>
      chatService.sendMessage(question, { history }),
    );
  }

  function stopVoiceInput() {
    shouldKeepListeningRef.current = false;
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    recognitionRef.current = null;
    setIsListening(false);
    inputRef.current?.focus();
  }

  function startRecognitionSession(
    SpeechRecognitionCtor: SpeechRecognitionConstructor,
  ) {
    const recognition = new SpeechRecognitionCtor();
    recognition.lang = "en-NG";
    recognition.interimResults = true;
    recognition.continuous = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = (event) => {
      let sessionText = "";
      for (let i = 0; i < event.results.length; i++) {
        sessionText += event.results[i][0]?.transcript || "";
      }
      const combined = [baseTranscriptRef.current, sessionText.trim()]
        .filter(Boolean)
        .join(" ")
        .slice(0, 2000);
      latestTranscriptRef.current = combined;
      setInput(combined);
    };

    recognition.onerror = (event) => {
      if (event.error === "aborted") return;

      // Ignore transient silence errors while the user hasn't pressed Stop
      if (event.error === "no-speech" && shouldKeepListeningRef.current) {
        return;
      }

      shouldKeepListeningRef.current = false;
      setIsListening(false);

      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setError(
          "Microphone permission was denied. Allow mic access in your browser settings to use voice input.",
        );
      } else if (event.error === "audio-capture") {
        setError("No microphone was found. Check your audio input device and try again.");
      } else if (event.error === "network") {
        setError("Voice recognition couldn't connect right now. Please type your question.");
      } else {
        setError("Could not capture voice input. Please try again.");
      }
    };

    recognition.onend = () => {
      recognitionRef.current = null;

      // Keep recording seamlessly across browser silence timeouts until user presses Stop
      if (shouldKeepListeningRef.current) {
        baseTranscriptRef.current = latestTranscriptRef.current.trim();
        restartTimerRef.current = window.setTimeout(() => {
          restartTimerRef.current = null;
          if (!shouldKeepListeningRef.current) return;
          const Ctor = getSpeechRecognitionCtor();
          if (Ctor) {
            startRecognitionSession(Ctor);
          } else {
            shouldKeepListeningRef.current = false;
            setIsListening(false);
          }
        }, 120);
        return;
      }

      setIsListening(false);
      inputRef.current?.focus();
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
    } catch {
      shouldKeepListeningRef.current = false;
      setIsListening(false);
      recognitionRef.current = null;
      setError("Could not start microphone. Please try again.");
    }
  }

  function handleToggleVoice() {
    if (loading) return;

    if (isListening || shouldKeepListeningRef.current) {
      stopVoiceInput();
      return;
    }

    const SpeechRecognitionCtor = getSpeechRecognitionCtor();
    if (!SpeechRecognitionCtor) {
      setError("Voice input is not supported in this browser.");
      return;
    }

    setError("");
    const current = input.trim();
    baseTranscriptRef.current = current;
    latestTranscriptRef.current = current;
    shouldKeepListeningRef.current = true;

    startRecognitionSession(SpeechRecognitionCtor);
  }

  // Called when the user types a question.
  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (isListening) {
      stopVoiceInput();
    }

    const question = input.trim();
    if (!question || loading) return;

    setInput("");
    await submitPrompt(question);
  }

  // Called when the user clicks a suggested question.
  async function handleOptionClick(option: ChatOption) {
    if (loading) return;

    await sendQuestion(option.label, () =>
      chatService.faqIds(option.id),
    );
  }

  async function handleCopyMessage(text: string, index: number) {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedIndex(index);
      window.setTimeout(() => {
        setCopiedIndex((prev) => (prev === index ? null : prev));
      }, 2000);
    }
  }

  async function handleRetry() {
    if (loading || !lastFailedRequest) return;
    await executeRequest(lastFailedRequest.request);
  }

  function handleReset() {
    if (loading) return;
    setError("");
    setLastFailedRequest(null);
    setCopiedIndex(null);
    setMessages([welcomeMessageRef.current]);
  }

  const hasConversation = messages.some((m) => !m.isWelcome);

  return (
    <aside aria-label="PFM Support Assistant" data-nosnippet="">
      {/* Floating launcher & greeting teaser */}
      <div className="fixed bottom-5 right-5 z-[1000] flex flex-col items-end gap-2.5">
        {!isOpen && showTeaser && (
          <div className="group relative flex items-center gap-2.5 rounded-2xl border border-green-900/10 bg-white/95 py-2.5 pl-3.5 pr-8 text-left shadow-xl shadow-black/10 backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-green-600/40">
            <button
              type="button"
              onClick={() => {
                setIsOpen(true);
                setShowTeaser(false);
              }}
              className="flex items-center gap-2.5 text-left focus:outline-none"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-50 text-[#014c24] ring-1 ring-green-200">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="leading-tight">
                <span className="block text-xs font-semibold text-gray-900">
                  Hello! 👋 Need support?
                </span>
                <span className="block text-[11px] text-gray-500">
                  Click here to chat &amp; explore PFM data
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowTeaser(false)}
              aria-label="Dismiss chat greeting"
              className="absolute right-2 top-2 rounded-full p-1 text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>

            {/* Little speech bubble tail */}
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 right-6 h-3 w-3 rotate-45 border-b border-r border-green-900/10 bg-white"
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setIsOpen((prev) => !prev);
            setShowTeaser(false);
          }}
          aria-label={isOpen ? "Close chat" : "Open support chat"}
          aria-expanded={isOpen}
          className={`group relative flex items-center justify-center bg-gradient-to-r from-[#014c24] via-[#026430] to-[#0a7c40] text-white shadow-xl shadow-green-950/25 ring-1 ring-white/15 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-green-950/35 focus:outline-none focus:ring-4 focus:ring-green-300 ${
            isOpen
              ? "h-14 w-14 rounded-full"
              : "h-14 w-14 rounded-full sm:w-auto sm:gap-3 sm:pl-3.5 sm:pr-5"
          }`}
        >
          {isOpen ? (
            <X className="h-6 w-6 transition-transform duration-200 group-hover:rotate-90" />
          ) : (
            <>
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 backdrop-blur-sm">
                <MessageCircle className="h-5 w-5" />
                <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#014c24]" />
                </span>
              </span>

              <span className="hidden text-left leading-tight sm:block">
                <span className="block text-sm font-semibold tracking-tight">
                  Chat with Support
                </span>
                <span className="block text-[11px] text-green-100/90">
                  Ask about states &amp; budgets
                </span>
              </span>
            </>
          )}
        </button>
      </div>

      {/* Chat popup */}
      {isOpen && (
        <section
          aria-label="Chat with us"
          aria-describedby="chat-description"
          className="fixed bottom-24 right-5 z-[999] flex h-[min(640px,calc(100dvh-7.5rem))] w-[420px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-[#014c24] p-4 text-white">
            <div>
              <h2 className="text-lg font-semibold">Chat with us</h2>
              <p
                id="chat-description"
                className="text-sm text-green-100"
              >
                {chatModeLabel}
              </p>
            </div>

            <div className="flex items-center gap-1">
              {hasConversation && (
                <button
                  type="button"
                  onClick={handleReset}
                  disabled={loading}
                  aria-label="Clear chat history"
                  title="Clear chat"
                  className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-green-100 transition hover:bg-green-700 hover:text-white disabled:opacity-50"
                >
                  Clear
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close chat window"
                className="rounded-full p-2 transition hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-white"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18 18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            className="flex-1 space-y-4 overflow-y-auto bg-gray-50 p-4"
            aria-live="polite"
            aria-busy={loading}
          >
            {messages.map((message, index) => {
              const hasExportableTable =
                message.role === "bot" &&
                extractMarkdownTables(message.text).length > 0;

              return (
                <div
                  key={index}
                  className={`flex ${message.role === "user"
                      ? "justify-end"
                      : "justify-start"
                    }`}
                >
                  <div className="max-w-[92%]">
                    <div
                      className={`break-words rounded-2xl px-4 py-3 text-sm ${message.role === "user"
                          ? "whitespace-pre-wrap bg-[#014c24] text-white"
                          : "border border-gray-200 bg-white text-gray-800"
                        }`}
                    >
                      {message.role === "bot" ? (
                        <>
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={markdownComponents}
                          >
                            {message.text}
                          </ReactMarkdown>

                          {/* Inline mini bar chart for comparisons, rankings, and multi-year trends */}
                          {message.chart && (
                            <ChatMiniChart chart={message.chart} />
                          )}
                        </>
                      ) : (
                        message.text
                      )}
                    </div>

                    {/* Bot utility bar: Copy answer, Download Excel, and optional provider tag */}
                    {message.role === "bot" && !message.isWelcome && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 px-1">
                        <button
                          type="button"
                          onClick={() => handleCopyMessage(message.text, index)}
                          aria-label="Copy answer"
                          className="inline-flex items-center gap-1 rounded-md border border-gray-200 bg-white px-2 py-1 text-[11px] font-medium text-gray-600 transition hover:border-green-600 hover:text-green-700"
                        >
                          {copiedIndex === index ? (
                            <>
                              <Check className="h-3 w-3 text-green-700" />
                              <span className="text-green-700">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>

                        {hasExportableTable && (
                          <button
                            type="button"
                            onClick={() => exportTablesToExcel(message.text)}
                            aria-label="Download table as Excel"
                            className="inline-flex items-center gap-1 rounded-md border border-green-200 bg-green-50 px-2 py-1 text-[11px] font-medium text-green-800 transition hover:border-green-600 hover:bg-green-100"
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5" />
                            <span>Download Excel</span>
                          </button>
                        )}

                        {message.provider && (
                          <span className="text-[11px] text-gray-400">
                            via {message.provider}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Deep-link navigation buttons to portal pages */}
                    {message.role === "bot" &&
                      message.links &&
                      message.links.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {message.links.map((link, linkIdx) => (
                            <Link
                              key={`${link.href}-${linkIdx}`}
                              href={link.href}
                              className="inline-flex items-center gap-1 rounded-lg border border-green-700/30 bg-white px-2.5 py-1.5 text-xs font-medium text-[#014c24] transition hover:border-[#014c24] hover:bg-green-50"
                            >
                              <span>{link.label}</span>
                              <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                            </Link>
                          ))}
                        </div>
                      )}

                    {/* Clickable suggested questions */}
                    {message.role === "bot" &&
                      message.options &&
                      message.options.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {message.options.map((option) => (
                            <button
                              key={String(option.id)}
                              type="button"
                              disabled={loading}
                              onClick={() => handleOptionClick(option)}
                              className="block w-full rounded-xl border border-green-200 bg-white px-3 py-3 text-left text-sm text-gray-700 transition hover:border-green-600 hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {option.category && (
                                <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-green-700">
                                  {option.category}
                                </span>
                              )}
                              <span>{option.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                </div>
              );
            })}

            {loading && (
              <p className="text-sm text-gray-500">
                Assistant is typing...
              </p>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
              >
                <p>{error}</p>
                <div className="mt-2 flex gap-3 text-xs font-medium">
                  {lastFailedRequest && (
                    <button
                      type="button"
                      onClick={handleRetry}
                      disabled={loading}
                      className="text-green-700 underline hover:text-green-900 disabled:opacity-50"
                    >
                      Retry
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setLastFailedRequest(null);
                    }}
                    className="underline hover:text-red-900"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick-prompt starter chips */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-gray-100 bg-gray-50/70 px-3 py-2">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                disabled={loading}
                onClick={() => submitPrompt(chip.prompt)}
                className="shrink-0 rounded-full border border-green-200 bg-white px-3 py-1 text-xs font-medium text-[#014c24] transition hover:border-[#014c24] hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Live listening indicator */}
          {isListening && (
            <div className="flex items-center justify-between border-t border-red-100 bg-red-50 px-3 py-1.5 text-xs text-red-700">
              <span className="inline-flex items-center gap-2 font-medium">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" />
                Listening... speak your question, then press Send
              </span>
              <button
                type="button"
                onClick={stopVoiceInput}
                className="font-semibold underline hover:text-red-900"
              >
                Stop
              </button>
            </div>
          )}

          {/* Typed question input + voice mic */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t bg-white p-3"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isListening ? "Listening..." : "Type or speak your question..."
              }
              maxLength={2000}
              disabled={loading}
              aria-label="Type your question"
              className="min-w-0 flex-1 rounded-xl border border-gray-300 px-3 py-3 text-sm outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
            />

            {voiceSupported && (
              <button
                type="button"
                onClick={handleToggleVoice}
                disabled={loading}
                aria-label={isListening ? "Stop voice input" : "Start voice input"}
                aria-pressed={isListening}
                title={isListening ? "Stop listening" : "Speak your question"}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition focus:outline-none focus:ring-2 focus:ring-green-200 disabled:cursor-not-allowed disabled:opacity-50 ${
                  isListening
                    ? "animate-pulse border-red-600 bg-red-600 text-white hover:bg-red-700"
                    : "border-gray-300 bg-white text-gray-700 hover:border-green-600 hover:bg-green-50 hover:text-[#014c24]"
                }`}
              >
                {isListening ? (
                  <Square className="h-4 w-4 fill-current" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>
            )}

            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="rounded-xl bg-green-700 px-4 py-3 text-sm font-medium text-white transition hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "..." : "Send"}
            </button>
          </form>
        </section>
      )}
    </aside>
  );
}
