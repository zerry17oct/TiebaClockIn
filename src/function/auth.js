async function checkTiebaAuth() {
  try {
    const res = await fetch(`/tieba-api/f/like/mylike?v=${Date.now()}`);
    if (!res.ok) return false;

    const html = await res.text();
    // mylike 登录态页面会出现 forum_table；未登录通常会跳转到 passport。
    if (html.includes("forum_table") || html.includes("ForumManager.undo_like")) {
      return true;
    }
    if (html.includes("passport.baidu.com")) {
      return false;
    }
    return false;
  } catch {
    return false;
  }
}

export { checkTiebaAuth };
