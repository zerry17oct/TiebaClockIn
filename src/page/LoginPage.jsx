import { useState } from "react";
import { Alert, Button, Card, Space, Typography } from "antd";
import { navigate } from "../function/navigate";
import { checkTiebaAuth } from "../function/auth";

const TIEBA_OFFICIAL_LOGIN_URL =
  "https://wappass.baidu.com/passport/?login&tpl=tb&u=https%3A%2F%2Ftieba.baidu.com%2F";

export default function LoginPage() {
  const [checking, setChecking] = useState(false);
  const [hint, setHint] = useState("");

  async function handleCheckAndEnter() {
    if (checking) return;
    setChecking(true);
    setHint("");

    const authed = await checkTiebaAuth();
    if (authed) {
      navigate("/tieba");
      return;
    }

    setHint("还未检测到登录状态，请先在官方页面完成登录后再重试。");
    setChecking(false);
  }

  return (
    <div className="page">
      <Card>
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <Typography.Title level={4} style={{ marginTop: 0 }}>
            贴吧登录
          </Typography.Title>
          <Typography.Paragraph style={{ marginBottom: 0 }}>
          为保障账号安全，请在贴吧官方页面完成登录（含验证码）。
          本页面不采集你的账号密码。
          </Typography.Paragraph>

          <Space wrap>
            <Button
              type="primary"
              href={TIEBA_OFFICIAL_LOGIN_URL}
              target="_blank"
              rel="noreferrer"
            >
              前往贴吧官方登录
            </Button>
            <Button
              disabled={checking}
              onClick={handleCheckAndEnter}
            >
              {checking ? "校验中..." : "我已登录，进入签到"}
            </Button>
          </Space>

          {hint ? (
            <Alert message={hint} type="warning" showIcon />
          ) : null}
        </Space>
      </Card>
    </div>
  );
}
