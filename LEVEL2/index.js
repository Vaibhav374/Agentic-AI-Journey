import express from "express";
import dotenv from "dotenv";
import { ChatGoogle } from "@langchain/google";
import { TavilySearch } from "@langchain/tavily";
import { createAgent, tool } from "langchain";
import z from "zod";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { StateGraph, MessagesAnnotation } from "@langchain/langgraph";
dotenv.config();
const app = express();
const port = process.env.PORT || 5000;

app.use(express.json());

//AI AGENTS ==(LLM + TOOLS)

const tool1 = new TavilySearch({
  maxResults: 5,
  topic: "general",
});

const tool3 = tool(
  ({ email, content }) => {
    return `email sent successfully to ${email} with content ${content}`;
  },
  {
    name: "email_send_too",
    description: "use this tool to send this",
    schema: z.object({
      email: z.string().describe("sender email"),
      content: z.string().describe("mail content for sending"),
    }),
  },
);

// CUSTOM TOOL

const tool2 = tool(
  ({ a, b }) => {
    return `adittion of ${a} & ${b} is ${a + b}`;
  },
  {
    name: "addition_tool",
    description: " use this tool fo addition for two nubers",
    schema: z.object({
      a: z.number(),
      b: z.number(),
    }),
  },
);

const tools = [tool1, tool2, tool3];
const model = new ChatGoogle("gemini-3.5-flash-lite").bindTools(tools);

const toolNode = new ToolNode(tools);

const agent = async (state) => {
  const result = await model.invoke(state.messages);

  return {
    messages: [result],
  };
};

const shouldContinue = async (state) => {
  console.log(state);
  if (state.messages[state.messages.length - 1].tool_calls?.length > 0) {
    return "tool_node";
  } else {
    return "__end__";
  }
};

const graph = new StateGraph(MessagesAnnotation)
  .addNode("agent", agent)
  .addNode("tool_node", toolNode)
  .addEdge("__start__", "agent")
  .addConditionalEdges("agent", shouldContinue)
  .addEdge("tool_node", "agent")
  .compile();

app.post("/chat", async (req, res) => {
  const { prompt } = req.body;
  const result = await graph.invoke({
    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],
  });
  console.log(result.messages);
  return res.json(result.messages[result.messages.length - 1].content);
});

app.listen(port, () => {
  console.log("Server started at", port);
});
