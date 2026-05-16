"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  authenticateLocal,
  continueLocalLogin,
  getLocalAuth,
} from "@/lib/auth-storage";

const demoCredentials = {
  email: "demo@englishdaily.com",
  password: "demo1234",
};

export default function LoginPageShell() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [formFeedback, setFormFeedback] = useState("");

  useEffect(() => {
    const remembered = getLocalAuth();
    if (!remembered?.email) {
      return;
    }

    setEmail(remembered.email);
    setRemember(true);
  }, []);

  function handleSubmit(event) {
    event.preventDefault();
    const result = authenticateLocal(email.trim(), password);

    if (!result.ok) {
      setFormFeedback(result.message);
      return;
    }

    setFormFeedback("");
    continueLocalLogin(result.user, password, remember);
    router.push("/practice");
  }

  function handleDemoLogin(event) {
    event.preventDefault();
    const result = authenticateLocal(
      demoCredentials.email,
      demoCredentials.password
    );

    setEmail(demoCredentials.email);
    setPassword(demoCredentials.password);
    setRemember(true);

    if (!result.ok) {
      setFormFeedback(result.message);
      return;
    }

    setFormFeedback("");
    continueLocalLogin(result.user, demoCredentials.password, true);
    router.push("/practice");
  }

  return (
    <div className="login-page">
      <nav className="login-nav" aria-label="顶部导航">
        <div className="login-brand">English Daily</div>
        <div className="login-nav-links">
          <a href="#">课程安排</a>
          <a href="#">单词练习</a>
          <a href="#">听说训练</a>
          <a href="#">学习路径</a>
        </div>
        <a className="login-nav-cta" href="#">
          查看演示
        </a>
      </nav>

      <main>
        <section className="login-hero">
          <div className="login-hero-copy">
            <div className="login-eyebrow">为每天稳定练习而设计</div>
            <h1 className="login-title">
              每天练一点，
              <br />
              英语开口会轻松很多。
            </h1>
            <p className="login-copy">
              这是一个更安静、更聚焦的英语练习空间。单词、听力、复习和短练习被整理进同一条清晰节奏里，
              让坚持学习这件事变得更轻一点。
            </p>

            <div className="login-hero-stats" aria-label="产品亮点">
              <div className="login-stat">
                <strong>15 min</strong>
                <span>每天一轮轻量练习</span>
              </div>
              <div className="login-stat">
                <strong>CET 4-6</strong>
                <span>覆盖核心词汇与考试语境</span>
              </div>
              <div className="login-stat">
                <strong>3 steps</strong>
                <span>输入、跟读、回忆一体化</span>
              </div>
            </div>
          </div>

          <aside className="login-signin-panel" aria-label="登录面板">
            <div className="login-signin-card">
              <div className="login-card-top">
                <div className="login-badge">
                  <span className="login-badge-dot" />
                  继续今天的练习
                </div>
                <h2>登录你的学习空间</h2>
                <p>回到同一个地方继续单词复习、听说训练和错题回顾。</p>
              </div>

              <form className="login-form" onSubmit={handleSubmit}>
                <div className="login-field">
                  <label htmlFor="email">邮箱</label>
                  <input
                    className="login-input"
                    id="email"
                    name="email"
                    placeholder="name@example.com"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </div>

                <div className="login-field">
                  <label htmlFor="password">密码</label>
                  <input
                    className="login-input"
                    id="password"
                    name="password"
                    placeholder="请输入密码"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </div>

                <div className="login-form-row">
                  <label className="login-checkbox" htmlFor="remember">
                    <input
                      checked={remember}
                      id="remember"
                      type="checkbox"
                      onChange={(event) => setRemember(event.target.checked)}
                    />
                    <span>保持登录</span>
                  </label>
                  <a className="login-link" href="#">
                    忘记密码？
                  </a>
                </div>

                <button className="login-primary-btn" type="submit">
                  登录
                </button>

                <p className="login-form-feedback">{formFeedback}</p>

                <div className="login-divider">或</div>

                <a
                  className="login-secondary-btn"
                  href="#"
                  aria-label="使用演示账号"
                  onClick={handleDemoLogin}
                >
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M16.75 12.33c.02 2.48 2.17 3.31 2.19 3.32-.02.06-.34 1.15-1.11 2.28-.67.97-1.38 1.94-2.48 1.96-1.08.02-1.43-.64-2.67-.64-1.24 0-1.63.62-2.64.66-1.07.04-1.88-1.07-2.56-2.03-1.39-2.01-2.46-5.67-1.03-8.14.71-1.23 1.98-2.01 3.36-2.03 1.05-.02 2.05.71 2.67.71.62 0 1.8-.88 3.02-.75.51.02 1.95.21 2.87 1.56-.07.04-1.71 1-1.69 2.96Zm-2-6.64c.56-.68.93-1.62.83-2.56-.8.03-1.76.54-2.34 1.21-.52.6-.98 1.55-.86 2.46.89.07 1.81-.45 2.37-1.11Z" />
                  </svg>
                  使用演示账号进入
                </a>
              </form>

              <div className="login-panel-footer">
                第一次来？<a className="login-link" href="#">创建本地账号</a>。登录即表示你同意相关使用条款与隐私说明。
              </div>
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}
