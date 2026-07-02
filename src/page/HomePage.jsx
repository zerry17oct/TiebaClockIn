import { Card, Space, Typography } from "antd";
import PageNavigate from "../components/PageNavigate";

export default function HomePage() {
  return (
    <div className="page">
      <Card>
        <Space size="middle" wrap>
          <PageNavigate text="贴吧一键签到" url="/tieba" />
          {/* <PageNavigate text="千问智能体" url="/qwen_agent" /> */}
        </Space>
      </Card>

      <Card style={{ marginTop: 16 }} id="contact">
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          联系我
        </Typography.Title>
        <Typography.Paragraph style={{ marginBottom: 0 }}>
          邮箱: zerry17oct@gmail.com
        </Typography.Paragraph>
      </Card>
    </div>
  );
}
