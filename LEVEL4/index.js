import express from "express";
import dotenv from "dotenv";
import { ChatGoogle } from "@langchain/google";
import z from "zod";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { TaskType } from "@google/generative-ai";
import { MongoDBAtlasVectorSearch } from "@langchain/mongodb";
import { MongoClient } from "mongodb";
import { PDFParse } from "pdf-parse";
import fs from "fs";

import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

app.use(express.json());

const model = new ChatGoogle("gemini-3.5-flash-lite");

const embeddings = new GoogleGenerativeAIEmbeddings({
  model: "gemini-embedding-001", // 3072 dimensions by default
});

//MONGODB CONNECTION
const client = new MongoClient(
  "mongodb+srv://vaibhavmkiit_db_user:Vaibhav07@aiagents.ggmiou5.mongodb.net/",
);
await client.connect();
console.log("MongoDB Connected Successfully");

// DATABASE AND COLLECTION
const collection = client.db("agentic_ai").collection("resume");
console.log("Total documents:", await collection.countDocuments());

const indexes = await collection.listSearchIndexes().toArray();
if (!indexes.some((index) => index.name === "vector_index")) {
  await collection.createSearchIndex({
    name: "vector_index",
    type: "vectorSearch",
    definition: {
      fields: [
        {
          type: "vector",
          path: "embedding",
          numDimensions: 3072,
          similarity: "cosine",
        },
      ],
    },
  });

  console.log("Vector index creation started");
}

console.dir(indexes, { depth: null });
const sample = await collection.findOne();
console.log("Embedding dimensions:", sample?.embedding?.length);

const vectorStore = new MongoDBAtlasVectorSearch(embeddings, {
  collection: collection,
  indexName: "vector_index",
  textKey: "text",
  embeddingKey: "embedding",
});

//UPLOAD FUNCTION
const upload = async () => {
  const path = "./RESUME.pdf";
  const buffer = fs.readFileSync(path);
  const pdfResult = new PDFParse({ data: buffer });
  const result = await pdfResult.getText();
  const text = result.text;
  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 500,
    chunkOverlap: 50,
  });
  const docs = await textSplitter.createDocuments([text]);
  await vectorStore.addDocuments(docs);
  console.log(docs);
};

//await upload();

app.post("/chat", async (req, res) => {
  const { prompt } = req.body;
  const results = await vectorStore.similaritySearch(prompt, 30);
  const docs = [
    ...new Map(results.map((doc) => [doc.pageContent, doc])).values(),
  ].slice(0, 5);
  console.log("Documents found:", docs.length);
  const context = docs.map((doc) => doc.pageContent).join("\n\n");
  console.log("Retrieved context:", context);
  const result = await model.invoke([
    {
      role: "system",
      content: `You are a RAG assistant.
      Answer the user's question using only the provided context.
      If the answer is not available in the context,
      say "I don't know based on the provided documents."

      Context:
      ${context}`,
    },
    {
      role: "user",
      content: prompt,
    },
  ]);
  return res.json(result.content);
});

app.listen(port, () => {
  console.log("Server started at", port);
});
