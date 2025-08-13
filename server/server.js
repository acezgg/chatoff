import express from "express";
import fetch from "node-fetch";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

// STREAMING ENDPOINT
app.post("/api/chat-stream", async (req, res) => {
  try {
    const { prompt, max_tokens = 512, temperature = 0.7 } = req.body || {};

    const response = await fetch("http://localhost:11434/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "llama3.2:3b",
        prompt,
        max_tokens,
        temperature,
        stream: true
      })
    });

    if (!response.ok || !response.body) {
      const text = await response.text();
      res.status(502).json({ error: "Bad response from Ollama", details: text });
      return;
    }

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    // Read and forward Ollama's streaming chunks
    for await (const chunk of response.body) {
      try {
        const lines = chunk.toString().split("\n").filter(Boolean);
        for (const line of lines) {
          const json = JSON.parse(line);
          if (json.response) {
            res.write(json.response);
          }
        }
      } catch {
        res.write(chunk.toString());
      }
    }

    res.end();
  } catch (err) {
    console.error("Stream error:", err);
    if (!res.headersSent) res.status(500).json({ error: String(err) });
    else res.end();
  }
});

// NON-STREAM ENDPOINT
app.post("/api/chat", async (req, res) => {
  try {
    const { prompt, max_tokens = 512, temperature = 0.7 } = req.body || {};
    const r = await fetch("http://localhost:11434/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "llama3.2:3b",
        prompt,
        max_tokens,
        temperature,
        stream: false
      })
    });
    const data = await r.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.listen(3001, () => console.log("✅ Server listening on http://localhost:3001"));
