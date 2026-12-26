import express from "express";
import dotenv from "dotenv";
dotenv.config();
import { GoogleGenAI } from "@google/genai";
import { ChatGoogle } from "@langchain/google";

const app = express();

const port = process.env.PORT || 5000;

app.use(express.json());

//BY DEFAULT
// const main=async ()=>{
//   const response=await ai.models.generateContent({
//     model:"gemini-3.5-flash-lite",
//      contents: "what is  js"
//   });
//       console.log(response.text);
// }
//main()

// STREAMING
// const main=async ()=>{
//   const responseStream=await ai.models.generateContentStream({
//     model:"gemini-3.5-flash-lite",
//      contents: "what is  js"
//   });

//    for await (const chunk of response) {
//       console.log(chunk.text);
//     }
// }
// main()

// const ai = new GoogleGenAI({
//   apiKey:process.env.GEMINI_API_KEY
// })

// PROJECT

// app.post("/chat", async (req, res) => {
//   const { prompt } = req.body;
//   const result = await ai.models.generateContent({
//     model: "gemini-3.5-flash-lite",
//     contents: prompt,
//   });
//   return res.json(result.text);
// });

//LANGCHAIN

app.post("/chat", async (req, res) => {
  const { prompt } = req.body;
  const model = new ChatGoogle({
    model: "gemini-3.5-flash",
    temperature: 0,
    maxOutputTokens: 1000,
  });

  const result = await model.invoke([
    {
      role: "system",
      content: "you are the jarvis and my assitans",
    },
    {
      role: "human",
      content: prompt,
    },
  ]);
  return res.json(result.content);
});

app.listen(port, () => {
  console.log("Server started at", port);
});
