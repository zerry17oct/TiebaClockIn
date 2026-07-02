import { useMemo, useState } from "react";
import { Alert, Button, Card, Input, Space, Typography } from "antd";
import OpenAI from "openai";
import { navigate } from "../function/navigate";

// 百炼兼容 OpenAI 协议的网关地址
const BASE_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1";
// 当前使用的模型
const MODEL = "qwen3.5-flash-2026-02-23";
// 系统提示词
const SYSTEM_PROMPT = "You are a helpful assistant.";

export default function QwenAgent() {
  // 输入框中的当前问题
  const [question, setQuestion] = useState("");
  // 对话历史：每一项包含问题与对应回答
  const [chatHistory, setChatHistory] = useState([]);
  // 是否正在请求中（用于禁用输入和按钮 loading）
  const [loading, setLoading] = useState(false);
  // 页面级错误提示
  const [error, setError] = useState("");

  // 从 Vite 环境变量读取 API Key
  const apiKey = import.meta.env.VITE_DASHSCOPE_API_KEY || "";
  // 仅在 key 存在时创建客户端，避免每次渲染重复实例化
  const openaiClient = useMemo(() => {
    if (!apiKey) return null;
    return new OpenAI({
      apiKey,
      baseURL: BASE_URL,
      // 当前是浏览器端调用，需显式开启
      dangerouslyAllowBrowser: true,
    });
  }, [apiKey]);

  // 发送问题并以流式方式更新对应回答
  async function handleAsk() {
    // 请求进行中时禁止重复提交
    if (loading) return;

    // 去掉首尾空白，避免空问题请求
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion) {
      setError("请输入问题后再发送。");
      return;
    }

    // 未配置 key 时给出明确提示
    if (!openaiClient) {
      setError("缺少 VITE_DASHSCOPE_API_KEY，请先在 .env.local 中配置。");
      return;
    }

    // 进入请求态并清空上一次错误
    setLoading(true);
    setError("");
    // 提交后清空输入框，提升连续提问体验
    setQuestion("");
    // 为当前问答生成唯一 id，便于后续只更新这一条记录
    const messageId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    // 先把问题写入历史，回答先留空
    setChatHistory((prev) => [
      ...prev,
      { id: messageId, question: trimmedQuestion, answer: "" },
    ]);

    try {
      // 调用流式输出接口
      const stream = await openaiClient.chat.completions.create({
        model: MODEL,
        stream: true,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: trimmedQuestion },
        ],
      });
      // 累积本轮回答内容
      let streamedContent = "";

      // 按 chunk 逐步拼接回答，并实时写回对应记录
      for await (const chunk of stream) {
        const delta = chunk.choices?.[0]?.delta?.content;
        if (!delta) continue;
        streamedContent += delta;
        setChatHistory((prev) =>
          prev.map((item) =>
            item.id === messageId ? { ...item, answer: streamedContent } : item,
          ),
        );
      }

      // 兜底：接口成功但未返回内容
      if (!streamedContent) {
        setChatHistory((prev) =>
          prev.map((item) =>
            item.id === messageId
              ? { ...item, answer: "模型没有返回内容。" }
              : item,
          ),
        );
      }
    } catch (err) {
      // 请求异常：页面展示错误，同时写入该轮回答
      const errMessage = err?.message || "请求失败，请稍后重试。";
      setError(errMessage);
      setChatHistory((prev) =>
        prev.map((item) =>
          item.id === messageId
            ? { ...item, answer: `请求失败: ${errMessage}` }
            : item,
        ),
      );
    } finally {
      // 无论成功失败都退出请求态
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <Card>
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <Space
            align="center"
            style={{ width: "100%", justifyContent: "space-between" }}
          >
            <Typography.Title level={4} style={{ margin: 0 }}>
              千问智能体
            </Typography.Title>
            {/* 返回首页 */}
            <Button onClick={() => navigate("/")}>返回首页</Button>
          </Space>

          {/* 当前模型信息 */}
          <Typography.Text type="secondary">当前模型: {MODEL}</Typography.Text>

          <Typography.Text>你的问题</Typography.Text>
          {/* 单行输入框：回车直接发送 */}
          <Input
            value={question}
            disabled={loading}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="例如：帮我规划本周学习前端的安排"
            onPressEnter={handleAsk}
          />

          {/* 发送按钮 */}
          <Space>
            <Button type="primary" loading={loading} onClick={handleAsk}>
              {loading ? "思考中..." : "发送给千问"}
            </Button>
          </Space>

          {/* 错误提示 */}
          {error ? <Alert message={error} type="error" showIcon /> : null}

          {/* 对话历史区：按轮次展示问题与回答 */}
          <Card size="small" title="对话记录">
            <Space direction="vertical" size="middle" style={{ width: "100%" }}>
              {chatHistory.length === 0 ? (
                <Typography.Text type="secondary">
                  等待你的提问...
                </Typography.Text>
              ) : (
                chatHistory.map((item, index) => (
                  <Card
                    key={item.id}
                    type="inner"
                    size="small"
                    title={`第 ${index + 1} 轮`}
                  >
                    <Typography.Paragraph
                      style={{ marginBottom: 8, whiteSpace: "pre-wrap" }}
                    >
                      <Typography.Text strong>你：</Typography.Text>{" "}
                      {item.question}
                    </Typography.Paragraph>
                    <Typography.Paragraph
                      style={{ marginBottom: 0, whiteSpace: "pre-wrap" }}
                    >
                      <Typography.Text strong>千问：</Typography.Text>{" "}
                      {item.answer || "思考中..."}
                    </Typography.Paragraph>
                  </Card>
                ))
              )}
            </Space>
          </Card>
        </Space>
      </Card>
    </div>
  );
}
