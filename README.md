# Agentic AI Engineering

I built these five Node.js projects while following **Virtual Code’s Complete Agentic AI Course**. Each level runs independently. Together, they explore how AI applications answer questions, choose tools, pause for human approval, and retrieve evidence from documents.

**Start with [Level 5](./LEVEL5/) for a working MCP calculator demo** or explore [Level 4](./LEVEL4/) to see how a PDF becomes searchable with MongoDB Atlas.

## Project guide

| Level | Course topic | Implementation |
| --- | --- | --- |
| [01](./LEVEL1/) | AI & LLM Basics | Send a prompt through an Express API and return a model response. |
| [02](./LEVEL2/) | AI Agents | Give a LangChain agent access to web search through Tavily. |
| [03](./LEVEL3/) | Memory & Human-in-the-Loop | Pause a LangGraph workflow, persist state in MongoDB, and resume it with a thread ID. |
| [04](./LEVEL4/) | Retrieval-Augmented Generation (RAG) | Parse a PDF, embed text chunks, and retrieve relevant passages using Atlas Vector Search. |
| [05](./LEVEL5/) | Model Context Protocol (MCP) | Discover a calculator tool at runtime and let Gemini decide when to call it. |

## Quick start · MCP calculator

Use Node.js 22, npm, and a Google API key with access to the Gemini model configured in `client.js`. Run the following from the repository root.

```bash
cd LEVEL5
npm install
```

Create a local `LEVEL5/.env` file with these values.

```dotenv
PORT=8000
GOOGLE_API_KEY=replace_with_your_key
```

Start the client from inside `LEVEL5`.

```bash
node client.js
```

The client launches `server.js` as a child process, discovers its tools over standard input and output, and starts the Express API. Leave that terminal running.

### Try a tool call

In a second Git Bash terminal, send a request to the local API.

```bash
curl -X POST http://localhost:8000/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Add 100 and 200 using the addition tool"}'
```

When Gemini selects the addition tool, the API returns the calculator's message as a JSON string.

```json
"sum using this MCP tool 100 & 200 = 300"
```

### How a request moves through Level 5

```mermaid
sequenceDiagram
    participant U as Caller
    participant C as Express and MCP client
    participant S as MCP calculator
    participant G as Gemini
    C->>S: Connect and list tools
    S-->>C: Addition schema
    U->>C: POST /chat
    C->>G: Prompt and tool definitions
    alt Gemini requests addition
        G-->>C: Tool name and arguments
        C->>S: Call addition over stdio
        S-->>C: Sum as text
        C-->>U: Return tool output
    else Direct answer
        G-->>C: Response text
        C-->>U: Return model output
    end
```

The client handles the first tool call in each response. The calculator validates both arguments as numbers with Zod and performs the arithmetic in JavaScript.

## Exploring the other levels

Each level runs independently. Install dependencies inside the selected folder with `npm install`, configure its local `.env`, and start Levels 1–4 with `node index.js`. Run one level at a time if they share a port.

### Levels 1 and 2 · From prompts to tools

Start with a direct question in Level 1. In Level 2, try a question about a recent event and inspect whether the agent calls Tavily. The key change is that the model can select a tool and use its result before answering.

### Level 3 · Pause and resume

Send a request to `POST /chat`. If the workflow pauses for approval, copy the returned thread ID into a request to `POST /chat/resume`.

```json
{
  "threadId": "replace-with-the-returned-thread-id",
  "answer": "yes"
}
```

The approval example records the decision and returns a status message. It does not delete files.

### Level 4 · Document retrieval

Use a sample PDF you are comfortable sending to an embedding provider. The example reads `LEVEL4/RESUME.pdf` and uses the `agentic_ai.resume` collection.

| Setting | Value |
| --- | --- |
| Chunk size / overlap | 500 / 50 characters |
| Atlas Vector Search index | `vector_index` |
| Vector field | `embedding` |
| Dimensions | 3,072 |
| Similarity | Cosine |

1. Configure the MongoDB Atlas connection and Gemini credentials.
2. Enable `await upload()` for the initial import. Disable it after a successful upload to prevent duplicate inserts on restart.
3. Wait for the index to become queryable. Ask a question whose answer appears in the PDF, then check that the retrieved passages contain the answer.

The route retrieves up to 30 matches, removes identical text, and passes up to five unique chunks to Gemini. Deduplication happens during retrieval, so existing duplicate records remain in MongoDB.

## Local configuration

Use only the variables required by the selected level. Keep real credentials in local environment files and reference them through `process.env` in the source code.

| Variable | Purpose |
| --- | --- |
| `PORT` | Local Express port |
| `GOOGLE_API_KEY` | Gemini chat and embeddings |
| `TAVILY_API_KEY` | Web search in Level 2 |
| `MONGODB_URI` | Atlas connection for checkpoints and vector storage in Levels 3 and 4 |

Keep private PDFs, credentials, and logs containing retrieved text out of version control.

---

**[Vaibhav Gupta](https://github.com/Vaibhav374)** · Computer Science and Engineering, KIIT University
