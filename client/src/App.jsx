import React, { useState, useRef } from "react";

export default function App() {
  const [messages, setMessages] = useState([
    { id: 1, role: "system", text: "Welcome to Chatoff — running LLaMA 3.2 3B locally" }
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const abortRef = useRef(null);

  const send = async () => {
    if (!input.trim()) return;
    const userMsg = { id: Date.now(), role: "user", text: input };
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setLoading(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("http://localhost:3001/api/chat-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: input, temperature: 0.7 }),
        signal: controller.signal
      });

      if (!res.ok || !res.body) {
        const txt = await res.text();
        throw new Error("Bad response: " + txt);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let assistantText = "";
      const assistantMsg = { id: Date.now() + 1, role: "assistant", text: "" };
      setMessages((m) => [...m, assistantMsg]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        assistantText += chunk;
        setMessages((prev) => {
          const copy = prev.slice(0, -1);
          copy.push({ ...assistantMsg, text: assistantText });
          return copy;
        });
      }
    } catch (err) {
      console.error(err);
      setMessages((m) => [
        ...m,
        { id: Date.now() + 2, role: "assistant", text: `Error: ${err.message}` }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const stop = () => {
    if (abortRef.current) abortRef.current.abort();
    setLoading(false);
  };

  return (
    <div className="h-screen w-full flex flex-col bg-gradient-to-b from-gray-900 via-gray-950 to-black text-gray-100">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-gray-800 bg-black/60 backdrop-blur-md px-6 py-4 flex justify-between items-center">
        <h1 className="text-lg font-semibold tracking-wide">💬 Chatoff</h1>
        <span className="text-xs text-gray-400">LLaMA 3.2 3B Local</span>
      </header>

      {/* Chat messages */}
      <main className="flex-1 overflow-y-auto px-6 py-4 space-y-4 flex flex-col">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`max-w-[80%] px-4 py-3 rounded-2xl shadow-md backdrop-blur-sm transition-all duration-300 ${
              m.role === "user"
                ? "ml-auto bg-indigo-600 text-white"
                : m.role === "assistant"
                ? "bg-gray-800 text-gray-100"
                : "mx-auto text-gray-400 text-sm italic text-center"
            }`}
          >
            <div className="whitespace-pre-wrap">{m.text}</div>
          </div>
        ))}
      </main>

      {/* Input */}
      <div className="sticky bottom-0 border-t border-gray-800 bg-black/60 backdrop-blur-md px-6 py-4">
        <div className="flex items-center gap-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Type your message..."
            className="flex-1 rounded-xl bg-gray-900 text-gray-100 p-3 resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm"
            rows={2}
          />
          <button
            onClick={send}
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 transition self-center"
          >
            Send
          </button>
          {loading && (
            <button
              onClick={stop}
              className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 transition self-center"
            >
              Stop
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
