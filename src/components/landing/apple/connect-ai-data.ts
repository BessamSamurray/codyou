import { ENDPOINTS } from "@/components/integrations/endpoints";

export const MCP_SERVER_URL = ENDPOINTS.mcp;

export interface ConnectAiApp {
  id: string;
  name: string;
  initials: string;
  logo: string | null;
  auth: string;
  desc: string;
  instruction: string;
  setupUrl: string;
}

/** The ten AI clients supported by the Connect COD YOU MCP onboarding modal. */
export const CONNECT_AI_APPS: ConnectAiApp[] = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    initials: "CG",
    logo: "/images/landing/ai/chatgpt.png",
    auth: "OAuth",
    desc: "Ask about orders, COD rates, and daily revenue.",
    instruction:
      "In ChatGPT, open Settings → Connectors → Create, then paste the COD YOU MCP URL below and sign in with OAuth.",
    setupUrl: "https://chatgpt.com/settings/connectors",
  },
  {
    id: "claude",
    name: "Claude",
    initials: "CL",
    logo: "/images/landing/ai/claude.png",
    auth: "OAuth",
    desc: "Analyze delivery performance and draft store ops.",
    instruction:
      "In Claude, open Settings → Integrations → Add Custom Connector, paste the COD YOU MCP URL, and approve OAuth access.",
    setupUrl: "https://claude.ai/settings/integrations",
  },
  {
    id: "gemini",
    name: "Gemini",
    initials: "GM",
    logo: "/images/landing/ai/gemini.png",
    auth: "OAuth / API Key",
    desc: "Summarize wilaya trends and carrier metrics.",
    instruction:
      "In Gemini Extensions or Workspace MCP settings, add a custom MCP server using the URL below and authorize your store.",
    setupUrl: "https://gemini.google.com",
  },
  {
    id: "grok",
    name: "Grok",
    initials: "GK",
    logo: "/images/landing/ai/grok.png",
    auth: "API Key",
    desc: "Query live order statuses and return alerts.",
    instruction:
      "Open Grok Tools → MCP Servers, register a new remote server with the URL below, and paste your COD YOU API key if prompted.",
    setupUrl: "https://grok.com",
  },
  {
    id: "perplexity",
    name: "Perplexity",
    initials: "PX",
    logo: "/images/landing/ai/perplexity.png",
    auth: "OAuth / API Key",
    desc: "Research COD benchmarks alongside store data.",
    instruction:
      "In Perplexity Settings → Connectors, add the COD YOU MCP endpoint and confirm tool permissions for read-only store insights.",
    setupUrl: "https://www.perplexity.ai",
  },
  {
    id: "vibe",
    name: "Vibe",
    initials: "VB",
    logo: null,
    auth: "OAuth",
    desc: "Automate order confirmations and team workflows.",
    instruction:
      "Open Vibe Workspace → Connected Apps → Custom MCP, paste the COD YOU MCP URL, and sign in to link your workspace.",
    setupUrl: "https://vibe.so",
  },
  {
    id: "cursor",
    name: "Cursor",
    initials: "CR",
    logo: "/images/landing/ai/cursor.png",
    auth: "API Key / OAuth",
    desc: "Build custom COD YOU integrations in your repo.",
    instruction:
      "In Cursor Settings → MCP → Add New Global MCP Server, add the COD YOU MCP URL and authenticate when prompted.",
    setupUrl: "https://cursor.com/settings/mcp",
  },
  {
    id: "vscode",
    name: "VS Code",
    initials: "VS",
    logo: "/images/landing/ai/vscode.png",
    auth: "API Key / OAuth",
    desc: "Inspect schemas and test MCP tools locally.",
    instruction:
      "Open VS Code Command Palette → MCP: Add Server, choose HTTP/SSE, paste the URL below, and approve tool access.",
    setupUrl: "https://code.visualstudio.com/docs/notes",
  },
  {
    id: "claude-code",
    name: "Claude Code",
    initials: "CC",
    logo: "/images/landing/ai/claude-code.png",
    auth: "OAuth",
    desc: "Run terminal workflows against your store API.",
    instruction: `Run \`claude mcp add cod-you ${MCP_SERVER_URL}\` in your terminal and complete the OAuth login.`,
    setupUrl: "https://www.anthropic.com/claude-code",
  },
  {
    id: "codex",
    name: "Codex",
    initials: "CX",
    logo: "/images/landing/ai/codex.png",
    auth: "API Key",
    desc: "Generate scripts and sync carrier webhooks.",
    instruction:
      "In Codex CLI or Settings → MCP Servers, add the COD YOU remote MCP URL and authorize with your store API key.",
    setupUrl: "https://developers.openai.com/codex",
  },
];
