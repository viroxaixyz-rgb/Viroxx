import { useState, useRef, useEffect, useCallback } from "react";
import {
  Loader2, Send, Bot, User, AlertCircle, Sparkles, Zap, Trash2, Clock,
  MessageSquare, PlusCircle, ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { apiUrl } from "@/lib/api";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  model?: string | null;
  createdAt?: string;
}

interface DayGroup { label: string; messages: Message[] }
interface HistorySession { dayLabel: string; preview: string; startIdx: number }

function formatDayLabel(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const msgDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (msgDay.getTime() === today.getTime()) return "Today";
  if (msgDay.getTime() === yesterday.getTime()) return "Yesterday";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: d.getFullYear() !== now.getFullYear() ? "numeric" : undefined });
}

function groupMessagesByDay(messages: Message[]): DayGroup[] {
  const groups: DayGroup[] = [];
  let currentLabel = "";
  for (const msg of messages) {
    const label = msg.createdAt ? formatDayLabel(msg.createdAt) : "Today";
    if (label !== currentLabel) { groups.push({ label, messages: [msg] }); currentLabel = label; }
    else groups[groups.length - 1].messages.push(msg);
  }
  return groups;
}

function getPreviewText(messages: Message[]): string {
  const firstUser = messages.find((m) => m.role === "user");
  return firstUser ? firstUser.content.slice(0, 52) + (firstUser.content.length > 52 ? "…" : "") : "Chat";
}

function buildSessions(messages: Message[]): HistorySession[] {
  const sessions: HistorySession[] = [];
  let currentDay = "";
  messages.forEach((msg, i) => {
    const label = msg.createdAt ? formatDayLabel(msg.createdAt) : "Today";
    if (label !== currentDay) { sessions.push({ dayLabel: label, preview: getPreviewText(messages.slice(i)), startIdx: i }); currentDay = label; }
  });
  return sessions.reverse();
}

export default function Chat() {
  const [allHistory, setAllHistory] = useState<Message[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [clearing, setClearing] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, []);

  useEffect(() => { scrollToBottom(); }, [messages, isLoading, scrollToBottom]);
  useEffect(() => { loadHistory(); }, []);

  async function loadHistory() {
    setHistoryLoading(true);
    try {
      const res = await fetch(apiUrl("/api/chat/history"), { credentials: "include" });
      if (!res.ok) return;
      const data = await res.json() as { messages: Message[] };
      setAllHistory(data.messages); setMessages(data.messages);
    } catch { } finally { setHistoryLoading(false); }
  }

  async function handleClearHistory() {
    if (!confirm("Clear all chat history? This cannot be undone.")) return;
    setClearing(true);
    try {
      await fetch(apiUrl("/api/chat/history"), { method: "DELETE", credentials: "include" });
      setAllHistory([]); setMessages([]); setShowHistory(false);
    } catch { } finally { setClearing(false); }
  }

  function handleNewChat() {
    setMessages([]); setError(null); setShowHistory(false);
    setTimeout(() => textareaRef.current?.focus(), 50);
  }

  function handleLoadSession(startIdx: number) {
    setMessages(allHistory.slice(startIdx)); setShowHistory(false);
    setTimeout(scrollToBottom, 100);
  }

  const sendMessage = async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    const userMsg: Message = { id: Date.now().toString(), role: "user", content: trimmed, createdAt: new Date().toISOString() };
    setMessages((prev) => [...prev, userMsg]); setInput(""); setError(null); setIsLoading(true);
    try {
      const history = [...messages, userMsg].map((m) => ({ role: m.role, content: m.content }));
      const res = await fetch(apiUrl("/api/chat"), { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history }) });
      if (!res.ok) { const d = await res.json() as { error?: string }; throw new Error(d.error || "Request failed"); }
      const d = await res.json() as { message: string; model?: string };
      const assistantMsg: Message = { id: (Date.now() + 1).toString(), role: "assistant", content: d.message, model: d.model, createdAt: new Date().toISOString() };
      setMessages((prev) => [...prev, assistantMsg]);
      setAllHistory((prev) => [...prev, userMsg, assistantMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setMessages((prev) => prev.slice(0, -1));
    } finally { setIsLoading(false); textareaRef.current?.focus(); }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const dayGroups = groupMessagesByDay(messages);
  const sessions = buildSessions(allHistory);

  return (
    <div
      className="flex h-[calc(100vh-64px)] overflow-hidden"
      style={{ background: "linear-gradient(160deg, #06060f 0%, #080810 50%, #060609 100%)" }}
    >
      {/* History Sidebar */}
      <AnimatePresence>
        {showHistory && (
          <motion.aside
            initial={{ width: 0, opacity: 0 }} animate={{ width: 264, opacity: 1 }} exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="shrink-0 flex flex-col overflow-hidden"
            style={{ borderRight: "1px solid rgba(255,255,255,0.06)", background: "#050508" }}
          >
            <div className="px-4 py-4 flex items-center justify-between shrink-0" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
              <div className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-white/30" />
                <span className="text-xs font-bold text-white/50">Chat History</span>
              </div>
              <button onClick={handleClearHistory} disabled={clearing || allHistory.length === 0}
                className="p-1.5 rounded-lg transition-colors hover:bg-white/5 text-white/20 hover:text-red-400 disabled:opacity-20">
                {clearing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-2">
              {historyLoading ? (
                <div className="flex items-center justify-center py-10"><Loader2 className="w-4 h-4 animate-spin text-white/20" /></div>
              ) : sessions.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <MessageSquare className="w-6 h-6 text-white/10 mx-auto mb-2" />
                  <p className="text-xs text-white/20">No conversations yet</p>
                </div>
              ) : (
                <div className="space-y-0.5 px-2">
                  {sessions.map((session, i) => (
                    <button key={i} onClick={() => handleLoadSession(session.startIdx)}
                      className="w-full text-left px-3 py-2.5 rounded-xl transition-colors hover:bg-white/5">
                      <p className="text-[10px] text-white/25 mb-0.5 font-bold uppercase tracking-widest">{session.dayLabel}</p>
                      <p className="text-xs text-white/35 hover:text-white/55 transition-colors truncate">{session.preview}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Chat */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <div className="flex items-center justify-between px-6 py-3 shrink-0" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <button onClick={() => setShowHistory((v) => !v)}
            className={cn("flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors",
              showHistory ? "bg-white/8 text-white/70" : "text-white/30 hover:text-white/60 hover:bg-white/5")}>
            <Clock className="w-3.5 h-3.5" /> History
            {allHistory.length > 0 && (
              <span className="ml-0.5 text-[10px] px-1.5 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.35)" }}>
                {allHistory.length}
              </span>
            )}
          </button>
          <div className="flex items-center gap-2">
            {messages.length > 0 && <span className="text-[10px] text-white/20">{messages.length} message{messages.length !== 1 ? "s" : ""}</span>}
            <button onClick={handleNewChat}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-white/30 hover:text-white/60 hover:bg-white/5 transition-colors">
              <PlusCircle className="w-3.5 h-3.5" /> New Chat
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {historyLoading ? (
            <div className="flex items-center justify-center h-full gap-2 text-white/30">
              <Loader2 className="w-4 h-4 animate-spin" /><span className="text-sm">Loading history…</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-5" style={{ background: "rgba(251,191,36,0.1)", border: "1px solid rgba(251,191,36,0.2)" }}>
                <Sparkles className="w-6 h-6 text-amber-400" />
              </div>
              <h2 className="text-lg font-black text-white mb-2">Rari</h2>
              <p className="text-sm text-white/30 max-w-xs mb-4 leading-relaxed">
                Your AI studio assistant. Ask anything about video production, scriptwriting, storytelling, or creative direction.
              </p>
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full mb-6" style={{ background: "rgba(16,185,129,0.1)", border: "1px solid rgba(52,211,153,0.25)" }}>
                <Zap className="w-3 h-3 text-emerald-400" />
                <span className="text-xs text-emerald-400 font-semibold">Free — no credits needed</span>
              </div>
              {allHistory.length > 0 && (
                <button onClick={() => setShowHistory(true)}
                  className="flex items-center gap-1.5 text-xs text-white/25 hover:text-white/50 transition-colors px-3 py-2 rounded-xl"
                  style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
                  <Clock className="w-3.5 h-3.5" /> View {allHistory.length} past message{allHistory.length !== 1 ? "s" : ""}
                  <ChevronRight className="w-3 h-3" />
                </button>
              )}
            </div>
          ) : (
            <div className="max-w-2xl mx-auto space-y-6">
              {dayGroups.map((group, gi) => (
                <div key={gi}>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
                    <span className="text-[10px] text-white/20 font-bold uppercase tracking-widest shrink-0">{group.label}</span>
                    <div className="flex-1 h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
                  </div>
                  <div className="space-y-5">
                    <AnimatePresence initial={false}>
                      {group.messages.map((msg) => (
                        <motion.div key={msg.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                          className={cn("flex gap-3", msg.role === "user" ? "flex-row-reverse" : "flex-row")}>
                          <div className={cn("w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5",)}
                            style={{ border: `1px solid ${msg.role === "user" ? "rgba(251,191,36,0.3)" : "rgba(255,255,255,0.08)"}`, background: msg.role === "user" ? "rgba(251,191,36,0.12)" : "rgba(255,255,255,0.04)" }}>
                            {msg.role === "user" ? <User className="w-3.5 h-3.5 text-amber-400" /> : <Bot className="w-3.5 h-3.5 text-white/30" />}
                          </div>
                          <div className="max-w-lg">
                            {msg.role === "assistant" && <p className="text-[10px] text-amber-400/50 mb-1 ml-1 font-semibold">Rari</p>}
                            <div className={cn("px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap")}
                              style={{
                                background: msg.role === "user" ? "rgba(251,191,36,0.12)" : "rgba(255,255,255,0.04)",
                                border: `1px solid ${msg.role === "user" ? "rgba(251,191,36,0.2)" : "rgba(255,255,255,0.07)"}`,
                                color: msg.role === "user" ? "#fef3c7" : "rgba(255,255,255,0.75)",
                                borderRadius: msg.role === "user" ? "1rem 1rem 0.25rem 1rem" : "1rem 1rem 1rem 0.25rem",
                              }}>
                              {msg.content}
                            </div>
                            {msg.createdAt && (
                              <p className={cn("text-[10px] text-white/15 mt-1", msg.role === "user" ? "text-right mr-1" : "ml-1")}>
                                {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                              </p>
                            )}
                          </div>
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              ))}

              {isLoading && (
                <div className="flex gap-3">
                  <div className="w-7 h-7 rounded-full flex items-center justify-center shrink-0" style={{ border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.04)" }}>
                    <Bot className="w-3.5 h-3.5 text-white/30" />
                  </div>
                  <div className="px-4 py-3 rounded-2xl rounded-tl-sm" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
                    <div className="flex gap-1 items-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400/50 animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400/50 animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400/50 animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-3 p-4 rounded-2xl" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(248,113,113,0.25)" }}>
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-red-300">{error}</p>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Input area */}
        <div className="px-6 py-4 shrink-0" style={{ borderTop: "1px solid rgba(255,255,255,0.06)" }}>
          <div className="max-w-2xl mx-auto">
            <div className="flex gap-3 items-end">
              <div
                className="flex-1 relative rounded-2xl transition-all duration-300 focus-within:shadow-[0_0_0_2px_rgba(251,191,36,0.25)]"
                style={{ border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.03)" }}
              >
                <textarea
                  ref={textareaRef}
                  placeholder="Ask anything… (Enter to send, Shift+Enter for new line)"
                  className="w-full bg-transparent text-sm text-white placeholder:text-white/15 px-4 py-3.5 resize-none outline-none rounded-2xl leading-relaxed max-h-48"
                  style={{ minHeight: 52 }}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={isLoading}
                  rows={1}
                />
              </div>
              <button
                onClick={sendMessage}
                disabled={!input.trim() || isLoading}
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 transition-all duration-200 disabled:opacity-30 text-white"
                style={{ background: "linear-gradient(135deg, #f59e0b, #d97706)", boxShadow: input.trim() && !isLoading ? "0 0 24px -4px rgba(245,158,11,0.5)" : "none" }}
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </div>
            <div className="flex items-center justify-between mt-2">
              <p className="text-[10px] text-white/15">Rari · Powered by Gemini · Remembers your conversation history</p>
              <div className="flex items-center gap-1">
                <Zap className="w-2.5 h-2.5 text-emerald-400" />
                <span className="text-[10px] text-emerald-400 font-semibold">Free</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
