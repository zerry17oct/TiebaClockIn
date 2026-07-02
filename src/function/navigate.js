// 前端路由跳转工具：修改地址栏并通知页面重新按当前路径渲染
function navigate(path) {
  // 更新浏览器地址，不刷新页面
  window.history.pushState({}, "", path);
  // 手动触发 popstate，让监听器感知到路径变化
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export { navigate };
