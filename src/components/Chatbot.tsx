"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import chatService from "../service/chatService";

const chatModeLabel =
  chatService.mode() === "mcp"
    ? "MCP proxy mode"
    : "AI & FAQ Assistant";

const FALLBACK_WELCOME: Message = {
  role: "bot",
  text: "Hello! 👋 How can I help you today?",
  isWelcome: true,
};

type ChatOption = {
  id: number;
  label: string;
  category: string;
};

type Message = {
  role: "user" | "bot";
  text: string;
  options?: ChatOption[];
  provider?: string;
  isWelcome?: boolean;
};

type FailedRequest = {
  request: () => Promise<any>;
};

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
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="break-all font-medium text-green-700 underline hover:text-green-900"
    >
      {children}
    </a>
  ),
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

  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastFailedRequest, setLastFailedRequest] = useState<FailedRequest | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);
  const welcomeMessageRef = useRef<Message>(FALLBACK_WELCOME);

  // Load the welcome message and options from your API.
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    async function loadWelcome() {
      try {
        const response = await chatService.suggestions();
        const data = response.data;
        const welcome: Message = {
          role: "bot",
          text: data.reply || FALLBACK_WELCOME.text,
          options: data.options ?? [],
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
  }, []);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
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

  // Called when the user types a question.
  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const question = input.trim();

    if (!question || loading) return;

    const history = messages
      .filter((m) => !m.isWelcome)
      .map((m) => ({
        role: m.role === "user" ? "user" : "assistant",
        content: m.text,
      }));

    setInput("");

    await sendQuestion(question, () =>
      chatService.sendMessage(question, { history }),
    );
  }

  // Called when the user clicks a suggested question.
  async function handleOptionClick(option: ChatOption) {
    if (loading) return;

    await sendQuestion(option.label, () =>
      chatService.faqIds(option.id),
    );
  }

  async function handleRetry() {
    if (loading || !lastFailedRequest) return;
    await executeRequest(lastFailedRequest.request);
  }

  function handleReset() {
    if (loading) return;
    setError("");
    setLastFailedRequest(null);
    setMessages([welcomeMessageRef.current]);
  }

  const hasConversation = messages.some((m) => !m.isWelcome);

  return (
    <>
      {/* Floating chat button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? "Close chat" : "Open chat"}
        aria-expanded={isOpen}
        className="fixed bottom-5 right-5 z-[1000] flex h-14 w-14 items-center justify-center rounded-full bg-[#014c24] text-white shadow-xl transition hover:scale-105 hover:bg-[#016630] focus:outline-none focus:ring-4 focus:ring-green-300"
      >
        {isOpen ? (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-6 w-6"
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
        ) : (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-7 w-7"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.8}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8 10h8M8 14h5m-7 6-3 1 1-4a8 8 0 1 1 3 3Z"
            />
          </svg>
        )}
      </button>

      {/* Chat popup */}
      {isOpen && (
        <section
          aria-label="Chat with us"
          aria-describedby="chat-description"
          className="fixed bottom-24 right-5 z-[999] flex h-[min(600px,calc(100dvh-8rem))] w-[400px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl"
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
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${message.role === "user"
                    ? "justify-end"
                    : "justify-start"
                  }`}
              >
                <div className="max-w-[90%]">
                  <div
                    className={`break-words rounded-2xl px-4 py-3 text-sm ${message.role === "user"
                        ? "whitespace-pre-wrap bg-[#014c24] text-white"
                        : "border border-gray-200 bg-white text-gray-800"
                      }`}
                  >
                    {message.role === "bot" ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={markdownComponents}
                      >
                        {message.text}
                      </ReactMarkdown>
                    ) : (
                      message.text
                    )}
                  </div>

                  {message.role === "bot" && message.provider && (
                    <p className="mt-1 px-1 text-[11px] text-gray-400">
                      via {message.provider}
                    </p>
                  )}

                  {/* Clickable suggested questions */}
                  {message.role === "bot" &&
                    message.options &&
                    message.options.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {message.options.map((option) => (
                          <button
                            key={option.id}
                            type="button"
                            disabled={loading}
                            onClick={() => handleOptionClick(option)}
                            className="block w-full rounded-xl border border-green-200 bg-white px-3 py-3 text-left text-sm text-gray-700 transition hover:border-green-600 hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-green-700">
                              {option.category}
                            </span>
                            <span>{option.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              </div>
            ))}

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

          {/* Typed question input */}
          <form
            onSubmit={handleSubmit}
            className="flex gap-2 border-t bg-white p-3"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your question..."
              maxLength={2000}
              disabled={loading}
              aria-label="Type your question"
              className="min-w-0 flex-1 rounded-xl border border-gray-300 px-3 py-3 text-sm outline-none transition focus:border-green-600 focus:ring-2 focus:ring-green-100"
            />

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
    </>
  );
}
