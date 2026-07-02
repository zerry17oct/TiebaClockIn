import { Button } from "antd";
import { navigate } from "../function/navigate";

export default function PageNavigate(props) {
  const { url, text } = props;
  return (
    <Button type="primary" size="large" onClick={() => navigate(url)}>
      {text}
    </Button>
  );
}
