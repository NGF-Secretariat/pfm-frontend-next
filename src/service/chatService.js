import httpService from "./httpService";

const chatBackendMode = (
  process.env.NEXT_PUBLIC_CHAT_BACKEND_MODE || "api"
)
  .trim()
  .toLowerCase();

const defaultChatProvider = (
  process.env.NEXT_PUBLIC_CHAT_PROVIDER || ""
)
  .trim()
  .toLowerCase();

const MAX_HISTORY_MESSAGES = 10;
const MAX_HISTORY_CHARS = 2000;

const chatEndpoints = {
  api: {
    send: "/chat",
    suggestions: "/chat/suggestions",
    faq: "/chat/faq",
  },
  mcp: {
    send: "/chat/mcp",
    suggestions: "/chat/mcp/suggestions",
    faq: "/chat/mcp/faq",
  },
};

const endpointConfig = chatEndpoints[chatBackendMode] || chatEndpoints.api;
const fallbackEndpoints = chatEndpoints.api;

function normalizeHistory(history = []) {
  if (!Array.isArray(history)) return [];

  return history
    .filter((item) => item && typeof (item.content ?? item.text) === "string")
    .map((item) => {
      const rawRole = String(item.role || "").toLowerCase();
      const role = rawRole === "user" ? "user" : "assistant";
      const content = String(item.content ?? item.text)
        .trim()
        .slice(0, MAX_HISTORY_CHARS);

      return { role, content };
    })
    .filter((item) => item.content.length > 0)
    .slice(-MAX_HISTORY_MESSAGES);
}

function getChatErrorMessage(error) {
  const status = error?.response?.status;
  const serverReply = error?.response?.data?.reply;
  const serverMessage = error?.response?.data?.message;

  if (typeof serverReply === "string" && serverReply.trim()) {
    return serverReply.trim();
  }

  if (typeof serverMessage === "string" && serverMessage.trim()) {
    return serverMessage.trim();
  }

  if (status === 429) {
    return "The assistant is receiving a lot of requests right now. Please wait a moment and try again, or choose one of the suggested topics.";
  }

  if (status === 502 || status === 503 || status === 504) {
    return "The AI assistant is temporarily busy. Please try again in a few seconds.";
  }

  if (!error?.response) {
    return "Unable to reach the chat service right now. Please check your connection and try again.";
  }

  return "Sorry, something went wrong. Please try again.";
}

async function requestWithFallback(primaryRequest, fallbackRequest) {
  try {
    return await primaryRequest();
  } catch (error) {
    if (chatBackendMode !== "mcp") {
      throw error;
    }

    const status = error?.response?.status;
    if (status !== 404 && status !== 405 && status !== 400) {
      throw error;
    }

    return await fallbackRequest();
  }
}

class ChatService {
  mode() {
    return chatBackendMode;
  }

  sendMessage(message, optionsOrHistory = {}) {
    const isArrayArg = Array.isArray(optionsOrHistory);
    const history = normalizeHistory(
      isArrayArg ? optionsOrHistory : optionsOrHistory?.history,
    );
    const provider = isArrayArg
      ? defaultChatProvider
      : String(optionsOrHistory?.provider || defaultChatProvider)
          .trim()
          .toLowerCase();

    const payload = { message };
    if (history.length > 0) {
      payload.history = history;
    }
    if (provider) {
      payload.provider = provider;
    }

    return requestWithFallback(
      () => httpService.post(endpointConfig.send, payload),
      () => httpService.post(fallbackEndpoints.send, payload),
    );
  }

  suggestions() {
    return requestWithFallback(
      () => httpService.get(endpointConfig.suggestions),
      () => httpService.get(fallbackEndpoints.suggestions),
    );
  }

  faqIds(id) {
    return requestWithFallback(
      () => httpService.get(`${endpointConfig.faq}/${id}`),
      () => httpService.get(`${fallbackEndpoints.faq}/${id}`),
    );
  }

  getErrorMessage(error) {
    return getChatErrorMessage(error);
  }
}

const chatService = new ChatService();
export default chatService;
