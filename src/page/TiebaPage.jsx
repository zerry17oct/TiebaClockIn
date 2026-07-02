import { useEffect, useMemo, useState } from "react";
import { useRequest } from "ahooks";
import {
  Alert,
  Button,
  Card,
  Modal,
  Progress,
  Space,
  Spin,
  Table,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import { navigate } from "../function/navigate";

// 我的关注贴吧列表接口
const LIKE_LIST_API = "/tieba-api/f/like/mylike";
// 单个贴吧签到接口
const SIGN_API = "/tieba-api/sign/add";
// 最多抓取的关注页数，避免异常情况下无限请求
const MAX_LIKE_PAGE = 50;
// POST 表单请求头
const FORM_HEADERS = {
  "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
};

// 贴吧返回内容可能是 GBK，这里按响应头解码，失败再回退 UTF-8。
function decodeHtml(bytes, contentType) {
  const charsetFromHeader = contentType
    ?.match(/charset=([^;]+)/i)?.[1]
    ?.trim()
    ?.toLowerCase();

  const encoding = charsetFromHeader || "gbk";

  try {
    return new TextDecoder(encoding).decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

// 统一清洗文本：去空白并压缩连续空格。
function cleanText(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}

// 将百分号编码文本按指定编码（GBK）还原成人类可读字符串。
function decodePercentEncoded(value, encoding) {
  const bytes = [];
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (
      char === "%" &&
      i + 2 < value.length &&
      /[0-9a-fA-F]{2}/.test(value.slice(i + 1, i + 3))
    ) {
      bytes.push(Number.parseInt(value.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(char.charCodeAt(0));
    }
  }

  try {
    return new TextDecoder(encoding).decode(new Uint8Array(bytes));
  } catch {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
}

// 从贴吧链接中提取 kw 参数（贴吧标识）。
function getForumKwFromHref(href) {
  if (!href) return "";
  const match = href.match(/[?&]kw=([^&]+)/);
  if (!match) return "";
  return decodePercentEncoded(match[1].replace(/\+/g, " "), "gbk");
}

// 解析关注页 HTML，提取表格数据和 tbs（签到必需参数）。
function parseLikedForums(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const rowNodes = [...doc.querySelectorAll(".forum_table table tr")];
  const tbs = html.match(/var\s+Tbs\s*=\s*"([^"]+)"/)?.[1] || "";

  const rows = rowNodes
    .slice(1)
    .map((row) => {
      const cols = row.querySelectorAll("td");
      if (cols.length < 3) return null;

      const forumLink = cols[0].querySelector("a");
      const expLink = cols[1].querySelector("a");
      const levelTitleNode = cols[2].querySelector(".like_badge_title");
      const levelNumNode = cols[2].querySelector(".like_badge_lv");
      return {
        forumName: cleanText(forumLink?.textContent),
        forumHref: forumLink?.getAttribute("href") || "",
        kw: getForumKwFromHref(forumLink?.getAttribute("href") || ""),
        exp: cleanText(expLink?.textContent || cols[1].textContent),
        levelTitle: cleanText(
          levelTitleNode?.textContent || cols[2].textContent,
        ),
        levelNum: cleanText(levelNumNode?.textContent),
      };
    })
    .filter(Boolean);

  return { rows, tbs };
}

// 把对象转为 x-www-form-urlencoded 请求体。
function toFormBody(params) {
  return new URLSearchParams(params).toString();
}

// 拉取“我的关注”单页数据，含登录态校验。
async function fetchLikedPage(pageNo = 1) {
  const pageParam = pageNo > 1 ? `&pn=${pageNo}` : "";
  const res = await fetch(`${LIKE_LIST_API}?v=${Date.now()}${pageParam}`);
  const bytes = await res.arrayBuffer();

  if (!res.ok) {
    throw new Error(`请求失败: ${res.status}`);
  }

  const html = decodeHtml(bytes, res.headers.get("content-type"));
  const needLogin =
    html.includes("passport.baidu.com") && !html.includes("forum_table");

  if (needLogin) {
    throw new Error("LOGIN_REQUIRED");
  }

  return html;
}

// 通用 POST JSON 请求封装：负责解析和错误统一处理。
async function postJson(url, params, parseErrorMessage) {
  const res = await fetch(url, {
    method: "POST",
    headers: FORM_HEADERS,
    body: toFormBody(params),
  });

  const text = await res.text();
  let payload = null;

  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error(`${parseErrorMessage}: ${text.slice(0, 120)}`);
  }

  if (!res.ok) {
    throw new Error(payload?.error || payload?.errmsg || `HTTP ${res.status}`);
  }

  return payload;
}

// 汇总批量签到结果，计算成功/已签到/失败数量。
function reduceSignStats(results) {
  return results.reduce(
    (acc, item) => {
      if (item.status !== "fulfilled") {
        acc.failed += 1;
        return acc;
      }

      const result = item.value;
      if (result?.no === 0) {
        acc.success += 1;
      } else if (result?.no === 1101 || /已签到/.test(result?.error || "")) {
        acc.already += 1;
      } else {
        acc.failed += 1;
      }
      return acc;
    },
    { success: 0, already: 0, failed: 0 },
  );
}

// 按等级返回 Tag 配色。
function getLevelTone(levelNum) {
  const level = Number.parseInt(levelNum, 10);
  if (Number.isNaN(level)) return "default";
  if (level >= 10) return "gold";
  if (level >= 4) return "blue";
  return "green";
}

// 简单延时工具：用于请求间隔，降低风控概率。
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function TiebaPage() {
  // 批量签到进行中标记
  const [signing, setSigning] = useState(false);
  // 签到进度（已完成/总数）
  const [signProgress, setSignProgress] = useState({ done: 0, total: 0 });
  // antd Modal 实例和挂载点
  const [modal, contextHolder] = Modal.useModal();

  // 首次加载与手动 refresh 的数据请求
  const { data, error, loading, refresh } = useRequest(fetchLikedPage);
  // 缓存解析结果，避免每次渲染都重复解析 HTML
  const parsed = useMemo(
    () => (data ? parseLikedForums(data) : { rows: [], tbs: "" }),
    [data],
  );

  // 若接口返回需要登录，则跳转登录页。
  useEffect(() => {
    if (error?.message === "LOGIN_REQUIRED") {
      navigate("/login");
    }
  }, [error]);

  // 翻页抓取全部关注贴吧，并按 kw 去重。
  async function getAllFollowedForums() {
    const map = new Map();
    let latestTbs = parsed.tbs || "";

    for (let pageNo = 1; pageNo <= MAX_LIKE_PAGE; pageNo += 1) {
      const pageData = parseLikedForums(await fetchLikedPage(pageNo));
      latestTbs = pageData.tbs || latestTbs;

      if (!pageData.rows.length) break;

      pageData.rows.forEach((row) => {
        const key = row.kw || row.forumName;
        if (key && !map.has(key)) map.set(key, row);
      });
    }

    return { rows: [...map.values()], tbs: latestTbs };
  }

  // 对单个贴吧执行签到请求。
  async function signOneForum({ kw, tbs }) {
    return postJson(SIGN_API, { ie: "utf-8", kw, tbs }, "签到返回格式异常");
  }

  // 单贴吧签到重试：网络抖动或临时失败时进行退避重试。
  async function signOneWithRetry({ kw, tbs, retries = 2 }) {
    let lastError = null;

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        return await signOneForum({ kw, tbs });
      } catch (err) {
        lastError = err;
        await sleep(200 + attempt * 300 + Math.floor(Math.random() * 120));
      }
    }

    throw lastError;
  }

  // 一键签到主流程：拉全量贴吧 -> 逐个签到 -> 弹窗展示统计。
  async function handleBatchSign() {
    // 防止重复触发
    if (signing || loading) return;

    setSigning(true);
    setSignProgress({ done: 0, total: 0 });

    try {
      const all = await getAllFollowedForums();
      const tbs = all.tbs || "";

      if (!all.rows.length || !tbs) {
        throw new Error("未获取到完整贴吧列表或 tbs，无法执行一键签到。");
      }

      setSignProgress({ done: 0, total: all.rows.length });
      const settled = [];

      // 顺序签到，避免并发触发风控
      for (const row of all.rows) {
        try {
          const result = await signOneWithRetry({
            kw: row.kw || row.forumName,
            tbs,
            retries: 2,
          });
          settled.push({ status: "fulfilled", value: result });
        } catch (err) {
          settled.push({ status: "rejected", reason: err });
        } finally {
          // 每完成一个就更新进度
          setSignProgress((prev) => ({ ...prev, done: prev.done + 1 }));
          await sleep(220 + Math.floor(Math.random() * 120));
        }
      }

      const { success, already, failed } = reduceSignStats(settled);

      modal.success({
        title: "一键签到完成",
        centered: true,
        okText: "知道了",
        content: `总数 ${all.rows.length}，成功 ${success}，已签到 ${already}，失败 ${failed}`,
      });
      await refresh();
    } catch (e) {
      modal.error({
        title: "一键签到失败",
        centered: true,
        okText: "知道了",
        content: e instanceof Error ? e.message : "一键签到失败",
      });
    } finally {
      setSigning(false);
      setSignProgress({ done: 0, total: 0 });
    }
  }

  // antd Table 列定义
  const columns = useMemo(
    () => [
      {
        title: "贴吧",
        dataIndex: "forumName",
        key: "forumName",
        render: (_, item) => (
          <Typography.Link
            href={`https://tieba.baidu.com${item.forumHref}`}
            target="_blank"
          >
            {item.forumName}
          </Typography.Link>
        ),
      },
      {
        title: "经验值",
        dataIndex: "exp",
        key: "exp",
      },
      {
        title: "等级",
        dataIndex: "levelNum",
        key: "levelNum",
        render: (levelNum, item) => (
          <Tooltip
            title={item.levelTitle || `等级 Lv.${levelNum || "--"}`}
            trigger={["hover", "click"]}
          >
            <Tag color={getLevelTone(levelNum)}>Lv.{levelNum || "--"}</Tag>
          </Tooltip>
        ),
      },
    ],
    [],
  );

  const progressPercent =
    signProgress.total > 0
      ? Math.floor((signProgress.done / signProgress.total) * 100)
      : 0;

  return (
    <div className="page">
      {/* Modal 上下文挂载点 */}
      {contextHolder}
      <Card>
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <Space
            align="center"
            wrap
            style={{ width: "100%", justifyContent: "space-between" }}
          >
            <Typography.Title level={4} style={{ margin: 0 }}>
              我的关注贴吧预览
            </Typography.Title>
            <Space wrap>
              <Button
                type="primary"
                onClick={handleBatchSign}
                loading={signing}
                disabled={loading}
              >
                {signing
                  ? `一键签到中 ${signProgress.done}/${signProgress.total}`
                  : "一键签到"}
              </Button>
              <Button onClick={() => navigate("/")}>返回主页</Button>
            </Space>
          </Space>

          {/* 批量签到时显示总进度 */}
          {signing && signProgress.total > 0 ? (
            <Progress
              percent={progressPercent}
              status="active"
              format={() => `${signProgress.done}/${signProgress.total}`}
            />
          ) : null}

          {/* 页面状态：加载 / 错误 / 空数据 / 正常数据 */}
          {loading ? <Spin tip="正在拉取贴吧数据..." /> : null}
          {error ? (
            <Alert
              type="error"
              showIcon
              message={`请求失败: ${error.message}`}
            />
          ) : null}

          {!loading && !error && parsed.rows.length === 0 ? (
            <Alert
              type="warning"
              showIcon
              message="未解析到贴吧列表，请检查 Cookie 是否有效。"
            />
          ) : null}

          {!loading && !error && parsed.rows.length > 0 ? (
            <Table
              rowKey={(item) =>
                `${item.forumName}-${item.exp}-${item.levelNum}`
              }
              dataSource={parsed.rows}
              columns={columns}
              // 数据不多时先关闭分页；需要可随时恢复
              // pagination={{ pageSize: 15, showSizeChanger: false }}
            />
          ) : null}
        </Space>
      </Card>
    </div>
  );
}
