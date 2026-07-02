import OpenAI from "openai";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const nodeProcess =
  typeof globalThis !== "undefined" ? globalThis.process : undefined;

if (nodeProcess?.versions?.node) {
  const currentFilePath = fileURLToPath(import.meta.url);
  const currentDir = path.dirname(currentFilePath);
  const projectRoot = path.resolve(currentDir, "../..");
  const safeLoadEnvFile = (filePath) => {
    if (fs.existsSync(filePath)) {
      nodeProcess.loadEnvFile(filePath);
    }
  };

  // Load local env files for direct Node execution, e.g. `node LangChain.js`
  safeLoadEnvFile(path.join(projectRoot, ".env.local"));
  safeLoadEnvFile(path.join(projectRoot, ".env"));
}

const apiKey =
  (typeof import.meta !== "undefined" &&
    import.meta.env &&
    import.meta.env.VITE_DASHSCOPE_API_KEY) ||
  (nodeProcess?.env &&
    (nodeProcess.env.DASHSCOPE_API_KEY ||
      nodeProcess.env.VITE_DASHSCOPE_API_KEY));

if (!apiKey) {
  throw new Error(
    "Missing API key: set VITE_DASHSCOPE_API_KEY (Vite/browser) or DASHSCOPE_API_KEY (Node).",
  );
}

const openai = new OpenAI({
  apiKey,
  baseURL: "https://dashscope.aliyuncs.com/compatible-mode/v1",
});

async function main() {
  const completion = await openai.chat.completions.create({
    model: "qwen-plus", //此处以qwen-plus为例，可按需更换模型名称。模型列表：https://help.aliyun.com/zh/model-studio/getting-started/models
    messages: [
      { role: "system", content: "You are a helpful assistant." },
      { role: "user", content: "你是谁？" },
    ],
  });
  console.log(completion.choices[0].message.content);
}

main();
