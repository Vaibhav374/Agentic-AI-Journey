import express from "express";
import dotenv from "dotenv";
import { ChatGoogle } from "@langchain/google";
import { TavilySearch } from "@langchain/tavily";
import { createAgent, tool } from "langchain";
import z from "zod";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { randomUUID } from "node:crypto";
import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
import {
  StateGraph,
  MessagesAnnotation,
  MemorySaver,
  StateSchema,
  interrupt,
  Command,
} from "@langchain/langgraph";
import { MongoClient } from "mongodb";
dotenv.config();
const app = express();
const port = process.env.PORT || 5000;

app.use(express.json());

// SHORT TERM MEMORY WITH MONGODB

const client = new MongoClient(
  "mongodb+srv://vaibhavmkiit_db_user:BjhXCQHJInPNfmEW@aiagents.ggmiou5.mongodb.net/",
);

const checkpointer = new MongoDBSaver({
  client,
});

// //AI AGENTS ==(LLM + TOOLS)

// const tool1 = new TavilySearch({
//   maxResults: 5,
//   topic: "general",
// });

// const tool3 = tool(
//   ({ email, content }) => {
//     return email sent successfully to ${email} with content ${content};
//   },
//   {
//     name: "email_send_too",
//     description: "use this tool to send this",
//     schema: z.object({
//       email: z.string().describe("sender email"),
//       content: z.string().describe("mail content for sending"),
//     }),
//   },
// );

// CUSTOM TOOL

// const tool2 = tool(
//   ({ a, b }) => {
//     return adittion of ${a} & ${b} is ${a + b};
//   },
//   {
//     name: "addition_tool",
//     description: " use this tool fo addition for two nubers",
//     schema: z.object({
//       a: z.number(),
//       b: z.number(),
//     }),
//   },
// );

// const tools = [tool1, tool2, tool3];
// const model = new ChatGoogle("gemini-3.5-flash-lite").bindTools(tools);

// const toolNode = new ToolNode(tools);

// const agent = async (state) => {
//   const result = await model.invoke(state.messages);

//   return {
//     messages: [result],
//   };
// };

// const shouldContinue = async (state) => {
//   console.log(state);
//   if (state.messages[state.messages.length - 1].tool_calls?.length > 0) {
//     return "tool_node";
//   } else {
//     return "__end__";
//   }
// };

// const graph = new StateGraph(MessagesAnnotation)
//   .addNode("agent", agent)
//   .addNode("tool_node", toolNode)
//   .addEdge("__start__", "agent")
//   .addConditionalEdges("agent", shouldContinue)
//   .addEdge("tool_node", "agent")
//   .compile({ checkpointer });

// app.post("/chat", async (req, res) => {
//   const { prompt } = req.body;
//   const result = await graph.invoke(
//     {
//       messages: [
//         {
//           role: "user",
//           content: prompt,
//         },
//       ],
//     },
//     {
//       configurable: { thread_id: "user-12" },
//     },
//   );
//   console.log(result.messages);
//   return res.json(result.messages[result.messages.length - 1].content);
// });

// LANGGRAPH HUMAN AI IN THE LOOP
const model = new ChatGoogle("gemini-3.5-flash-lite");

//state
const customState = new StateSchema({
  prompt: z.string(),
  approvalRequires: z.boolean(),
  aiResponse: z.string(),
  approved: z.boolean(),
  result: z.string(),
});

// Agent node
const agent = async (state) => {
  const result = await model.invoke([
    {
      role: "system",
      content: `You are a helpful assistant.

      If the user is greeting or asking a normal question,
      respond normally and set approvalrequires to false.

      If the request requires a sensitive action, such as
      sending an email or deleting a file,
      set requiresApproval to true.

      Return JSON with:
      {
        "response": "your response",
        "requiresApproval": true or false
      }.`,
    },
    {
      role: "user",
      content: state.prompt,
    },
  ]);
  const content =
    typeof result.content === "string"
      ? result.content
      : result.content
          .filter((item) => item.type === "text")
          .map((item) => item.text)
          .join("");

  const parsed = JSON.parse(content.replace(/```json|```/g, "").trim());

  return {
    aiResponse: parsed.response,
    approvalRequires: parsed.requiresApproval,
  };
};

//approval node
const approvalNode = async (state) => {
  const answer = interrupt({
    message: "Do you approve this action?",
    prompt: state.prompt,
    airesponse: state.aiResponse,
  });
  return {
    approved: String(answer).trim().toLowerCase() === "yes",
  };
};

//action Node
const actionNode = async (state) => {
  if (state.approved) {
    return {
      result: `action approved `,
    };
  }
  return {
    result: "action reject by human",
  };
};

//conditional
const shouldContinue = async (state) => {
  if (state.approvalRequires) {
    return "approval";
  }
  return "__end__";
};

// graph
const graph = new StateGraph(customState)
  .addNode("agent", agent)
  .addNode("approval", approvalNode)
  .addNode("action", actionNode)
  .addEdge("__start__", "agent")
  .addConditionalEdges("agent", shouldContinue)
  .addEdge("approval", "action")
  .addEdge("action", "__end__")
  .compile({ checkpointer });

app.post("/chat", async (req, res) => {
  const { prompt } = req.body;
  const threadId = randomUUID();
  const result = await graph.invoke(
    {
      prompt,
    },
    {
      configurable: { thread_id: threadId },
    },
  );
  return res.json({
    threadId,
    aiResponse: result.aiResponse,
    result: result.result,
  });
});

app.post("/chat/resume", async (req, res) => {
  const { threadId, answer } = req.body;

  const result = await graph.invoke(
    new Command({
      resume: String(answer),
    }),
    {
      configurable: { thread_id: threadId },
    },
  );
  return res.json({
    threadId,
    result: result.result,
  });
});

app.listen(port, () => {
  console.log("Server started at", port);
});
