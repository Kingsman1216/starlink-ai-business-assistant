import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "./lib/supabase";

type Tenant = { id: string; name: string; slug: string; status: string; role: string };
type MeResponse = { ok: boolean; user?: { id: string; email: string; full_name: string }; tenants?: Tenant[]; error?: string };

const API_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [aiInput, setAiInput] = useState("");
  const [aiMessages, setAiMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiConversationId, setAiConversationId] = useState("");
  const [activeNav, setActiveNav] = useState("Overview");

  function navigateTo(item: string) {
    const targets: Record<string, string> = {
      "Overview": "workspace-overview",
      "AI receptionist": "ai-receptionist",
      "Customers & leads": "module-1",
      "Quotations": "module-2",
      "Knowledge base": "knowledge-base",
      "Insights": "module-3",
      "Settings": "workspace-settings",
    };
    setActiveNav(item);
    document.getElementById(targets[item] ?? "workspace-overview")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }


  async function loadWorkspace(activeSession: Session) {
    if (!API_URL) {
      setError("The application API URL has not been configured yet.");
      return;
    }
    const response = await fetch(API_URL + "/v1/me", {
      headers: { Authorization: "Bearer " + activeSession.access_token },
    });
    const data = await response.json() as MeResponse;
    if (!response.ok || !data.ok) throw new Error(data.error ?? "Unable to load your workspace.");
    setTenants(data.tenants ?? []);
  }

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session) {
        try { await loadWorkspace(data.session); }
        catch (err) { setError(err instanceof Error ? err.message : "Unable to load workspace."); }
      }
      if (alive) setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (!nextSession) setTenants([]);
      if (nextSession) {
        window.setTimeout(() => {
          loadWorkspace(nextSession).catch((err) => setError(err instanceof Error ? err.message : "Unable to load workspace."));
        }, 0);
      }
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true); setError(""); setMessage("");
    try {
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (authError) throw authError;
        if (!data.session) setMessage("Account created. Check your email to confirm your address, then sign in.");
        else setMessage("Account created successfully.");
      } else if (mode === "reset") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
        });
        if (authError) throw authError;
        setMessage("If an account exists for that email, a password reset link has been sent.");
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (authError) throw authError;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally { setBusy(false); }
  }

  async function signInWithGitHub() {
    if (!supabase) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "github",
        options: { redirectTo: window.location.origin },
      });
      if (authError) throw authError;
    } catch (err) {
      setError(err instanceof Error ? err.message : "GitHub sign-in failed.");
      setBusy(false);
    }
  }

  async function createBusiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !API_URL) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(API_URL + "/v1/tenants", {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ name: businessName.trim() }),
      });
      const data = await response.json() as { ok: boolean; tenant?: Tenant; error?: string };
      if (!response.ok || !data.ok) throw new Error(data.error ?? "Unable to create business.");
      setTenants((current) => [...current, data.tenant!]);
      setBusinessName("");
      setMessage("Your business workspace has been created.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create business.");
    } finally { setBusy(false); }
  }

  async function sendAiMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const messageText = aiInput.trim();
    const tenantId = tenants[0]?.id;
    if (!messageText || !tenantId || !API_URL || !session) return;
    setAiBusy(true); setError(""); setAiInput("");
    setAiMessages((items) => [...items, { role: "user", content: messageText }]);
    try {
      const response = await fetch(API_URL + "/v1/ai/chat", {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({ tenant_id: tenantId, message: messageText, ...(aiConversationId ? { conversation_id: aiConversationId } : {}) }),
      });
      const data = await response.json() as { ok: boolean; answer?: string; conversation_id?: string; error?: string; provider_status?: number; detail?: string };
      if (!response.ok || !data.ok || !data.answer) {
        const diagnostic = [data.error ?? "The AI assistant could not respond.", data.provider_status ? `Provider status: ${data.provider_status}.` : "", data.detail ?? ""].filter(Boolean).join(" ");
        throw new Error(diagnostic);
      }
      setAiConversationId(data.conversation_id ?? "");
      setAiMessages((items) => [...items, { role: "assistant", content: data.answer! }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI request failed.");
    } finally { setAiBusy(false); }
  }

  async function signOut() {
    if (!supabase) return;
    setBusy(true);
    const { error: authError } = await supabase.auth.signOut();
    setBusy(false);
    if (authError) setError(authError.message);
  }

  if (!supabaseConfigured) {
    return <main className="auth-page"><section className="auth-card"><Brand /><h1>Configuration required</h1><p>Add the Supabase project URL and publishable key to the web app environment before signing in.</p><p className="auth-help">Required: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY and VITE_API_BASE_URL.</p></section></main>;
  }

  if (loading) return <main className="auth-page"><section className="auth-card"><Brand /><p>Preparing your secure workspace…</p></section></main>;

  if (!session || !user) {
    return <main className="auth-page"><section className="auth-card">
      <Brand />
      <div className="eyebrow">KENYA-FIRST BUSINESS PLATFORM</div>
      <h1>{mode === "signup" ? "Create your account" : mode === "reset" ? "Reset your password" : "Welcome back"}</h1>
      <p className="auth-intro">Manage customer enquiries, business knowledge and quotations in one workspace.</p>
      <form className="auth-form" onSubmit={handleAuth}>
        <label>Email address<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@business.co.ke" /></label>
        {mode !== "reset" && <label>Password<input type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" /></label>}
        <button className="primary-button auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset link" : "Sign in"}</button>
      </form>
      <div className="auth-divider"><span>OR</span></div>
      <button type="button" className="github-button" onClick={signInWithGitHub} disabled={busy}>
        <span className="github-mark" aria-hidden="true">GH</span> Continue with GitHub
      </button>
      {message && <div className="auth-message">{message}</div>}
      {error && <div className="auth-error">{error}</div>}
      <div className="auth-links">
        {mode === "signin" && <><button onClick={() => { setMode("signup"); setError(""); setMessage(""); }}>Create an account</button><button onClick={() => { setMode("reset"); setError(""); setMessage(""); }}>Forgot password?</button></>}
        {mode !== "signin" && <button onClick={() => { setMode("signin"); setError(""); setMessage(""); }}>Back to sign in</button>}
      </div>
      <p className="auth-footnote">Secure sign-in powered by Supabase. Business records are stored separately in STARLINK MASTERS' Cloudflare platform.</p>
    </section></main>;
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#"><span className="brand-mark">S</span><span><strong>STARLINK</strong><small>AI BUSINESS ASSISTANT</small></span></a>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        {["Overview", "AI receptionist", "Customers & leads", "Quotations", "Knowledge base", "Insights", "Settings"].map((item) => <button type="button" className={activeNav === item ? "nav-item active" : "nav-item"} key={item} onClick={() => navigateTo(item)}><span className="nav-dot" />{item}</button>)}
      </nav>
      <div className="sidebar-bottom"><div className="help-card"><span className="help-icon">?</span><strong>Need a hand?</strong><p>Your business assistant workspace is being prepared.</p></div><div className="account-row"><div className="avatar">{(user.email ?? "U").slice(0, 1).toUpperCase()}</div><span><strong>{user.email}</strong><small>Signed in</small></span></div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="mobile-brand"><span className="brand-mark">S</span><strong>STARLINK AI</strong></div><div className="breadcrumb">Workspace <span>/</span> Overview</div><div className="top-actions"><span className="status-pill"><i /> Connected</span><button className="profile-button" onClick={signOut} disabled={busy} title="Sign out">↗</button></div></header>
      <section className="content" id="workspace-overview">
        <div className="welcome-row"><div><div className="eyebrow">YOUR BUSINESS, WORKING SMARTER</div><h1>Good business starts<br className="desktop-break" /> with a clear picture.</h1><p className="intro">One place to manage customer conversations, follow up leads and prepare quotations.</p></div><div className="welcome-art" aria-hidden="true"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-core">S<span>AI</span></div><div className="art-spark spark-one">✦</div><div className="art-spark spark-two">✧</div></div></div>
        {error && <div className="auth-error">{error}</div>}{message && <div className="auth-message">{message}</div>}
        <div className="notice"><span className="notice-icon">i</span><span><strong>Secure workspace</strong> — your identity is verified by Supabase and your business membership is checked by the Cloudflare API.</span></div>
        <div className="section-heading"><div><div className="eyebrow">YOUR WORKSPACE</div><h2>Business overview</h2></div><span className="muted-label">{tenants.length} business workspace{tenants.length === 1 ? "" : "s"}</span></div>
        {tenants.length === 0 ? <div className="setup-card setup-stack"><div className="setup-copy"><div className="setup-icon">✦</div><div><h3>Let's set up your business</h3><p>Create your first business workspace. You will become its owner.</p></div></div><form className="business-form" onSubmit={createBusiness}><label>Business or trading name<input required minLength={2} maxLength={100} value={businessName} onChange={(e) => setBusinessName(e.target.value)} placeholder="e.g. STARLINK MASTERS" /></label><button className="primary-button" disabled={busy || !API_URL}>{busy ? "Creating…" : "Create business workspace →"}</button></form></div> : <div className="tenant-list">{tenants.map((tenant) => <article className="tenant-card" key={tenant.id}><div className="setup-icon">S</div><div><h3>{tenant.name}</h3><p>{tenant.role} · {tenant.status}</p></div></article>)}</div>}
        {tenants.length > 0 && <section id="ai-receptionist" className="ai-chat-card">
          <div className="ai-chat-heading"><div><div className="eyebrow">YOUR AI BUSINESS ASSISTANT</div><h2>Ask your business assistant</h2><p>Get help using your business profile and approved knowledge.</p></div><span className="ai-live"><i /> AI workspace</span></div>
          <div className="ai-chat-messages" aria-live="polite">
            {aiMessages.length === 0 && <div className="ai-empty"><strong>Hello! I'm your STARLINK AI assistant.</strong><span>Ask me to help with customer enquiries, business information, or preparing a response. I'll be clear when I don't have enough information.</span></div>}
            {aiMessages.map((item, index) => <div className={item.role === "user" ? "ai-message user-message" : "ai-message assistant-message"} key={index}><small>{item.role === "user" ? "YOU" : "STARLINK AI"}</small><p>{item.content}</p></div>)}
            {aiBusy && <div className="ai-typing">Preparing your answer…</div>}
          </div>
          <form className="ai-chat-form" onSubmit={sendAiMessage}><input value={aiInput} onChange={(e) => setAiInput(e.target.value)} maxLength={4000} placeholder="Ask something about your business…" aria-label="Message your AI assistant" /><button className="primary-button" disabled={aiBusy || !aiInput.trim() || !API_URL}>{aiBusy ? "Thinking…" : "Send"}</button></form>
          <div className="ai-chat-footnote">AI-generated responses can be wrong. Verify important business decisions and customer commitments.</div>
        </section>}
        <div className="section-heading modules-heading"><div><div className="eyebrow">THE TOOLKIT</div><h2>Coming online</h2></div><span className="muted-label">MVP development</span></div>
        <div className="module-grid">{[{ title: "AI receptionist", detail: "Answer common customer questions using approved business information." }, { title: "Customer leads", detail: "Organise enquiries and follow-up activities." }, { title: "Quotations", detail: "Prepare clear estimates for customers." }, { title: "Business insights", detail: "Understand enquiry trends and everyday activity." }].map((item, index) => <article id={`module-${index}`} className="module-card" key={item.title}><div className="module-top"><span className="module-number">0{index + 1}</span><span className="module-tag core">Planned</span></div><h3>{item.title}</h3><p>{item.detail}</p></article>)}</div>
        <section id="knowledge-base" className="module-card secondary-module"><div className="module-top"><span className="module-number">05</span><span className="module-tag core">Coming soon</span></div><h3>Knowledge base</h3><p>Add approved business information, service details, pricing and frequently asked questions for the AI receptionist.</p></section>
        <section id="workspace-settings" className="module-card secondary-module"><div className="module-top"><span className="module-number">06</span><span className="module-tag core">Workspace</span></div><h3>Settings</h3><p>Signed in as {user.email}. Manage your session using the sign-out control in the top-right corner.</p><button type="button" className="primary-button" onClick={signOut} disabled={busy}>{busy ? "Signing out…" : "Sign out"}</button></section>
        <footer><span>© 2026 STARLINK MASTERS</span><span>Built for Kenyan businesses · KES · Africa/Nairobi</span></footer>
      </section>
    </main>
  </div>;
}

function Brand() {
  return <div className="auth-brand"><span className="brand-mark">S</span><span><strong>STARLINK MASTERS</strong><small>AI BUSINESS ASSISTANT</small></span></div>;
}
