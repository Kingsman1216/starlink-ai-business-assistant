import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "./lib/supabase";

type Tenant = { id: string; name: string; slug: string; status: string; role: string };
type MeResponse = { ok: boolean; user?: { id: string; email: string; full_name: string }; tenants?: Tenant[]; error?: string };

const API_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";


function renderInlineMarkdown(value: string) {
  const pattern = /(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|\x60[^\x60]+\x60|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  return value.split(pattern).filter(Boolean).map((part, index) => {
    if ((part.startsWith("**") && part.endsWith("**")) || (part.startsWith("__") && part.endsWith("__"))) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if ((part.startsWith("*") && part.endsWith("*")) || (part.startsWith("_") && part.endsWith("_"))) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.charCodeAt(0) === 96 && part.charCodeAt(part.length - 1) === 96) return <code key={index}>{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (link) return <a key={index} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a>;
    return part;
  });
}

function MarkdownContent({ content }: { content: string }) {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];
  let ordered = false;
  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push(<p key={blocks.length}>{renderInlineMarkdown(paragraph.join(" "))}</p>);
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list.length) {
      const items = list.map((item, i) => <li key={i}>{renderInlineMarkdown(item)}</li>);
      blocks.push(ordered ? <ol key={blocks.length}>{items}</ol> : <ul key={blocks.length}>{items}</ul>);
      list = [];
    }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushParagraph(); flushList(); continue; }
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    const bullet = line.match(/^[-*+]\s+(.+)$/);
    const number = line.match(/^\d+[.)]\s+(.+)$/);
    if (heading) {
      flushParagraph(); flushList();
      const text = renderInlineMarkdown(heading[2]);
      blocks.push(heading[1].length === 1 ? <h3 key={blocks.length}>{text}</h3> : heading[1].length === 2 ? <h4 key={blocks.length}>{text}</h4> : <h5 key={blocks.length}>{text}</h5>);
    } else if (bullet || number) {
      flushParagraph();
      const nextOrdered = Boolean(number);
      if (list.length && ordered !== nextOrdered) flushList();
      ordered = nextOrdered;
      list.push((bullet ?? number)![1]);
    } else {
      flushList();
      paragraph.push(line);
    }
  }
  flushParagraph(); flushList();
  return <div className="markdown-content">{blocks}</div>;
}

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
  const [aiMessages, setAiMessages] = useState<{ role: "user" | "assistant"; content: string; image?: string }[]>([]);
  const [aiImageData, setAiImageData] = useState("");
  const [aiImageName, setAiImageName] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiConversationId, setAiConversationId] = useState("");
  const [conversationList, setConversationList] = useState<{id:string;customer_name:string|null;customer_phone:string|null;channel:string;status:string;updated_at:string;last_message:string|null}[]>([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [activeNav, setActiveNav] = useState("Overview");

  function navigateTo(item: string) {
    const targets: Record<string, string> = {
      "Overview": "workspace-overview",
      "AI receptionist": "ai-receptionist",
      "Customers & leads": "module-1",
      "Follow-ups": "module-4",
      "Quotations": "module-2",
      "Knowledge base": "knowledge-base",
      "Insights": "module-3",
      "Settings": "workspace-settings",
    };
    setActiveNav(item);
    if (["Customers & leads", "Follow-ups", "Quotations", "Knowledge base"].includes(item)) {
      window.dispatchEvent(new CustomEvent("starlink-tools-tab", { detail: item === "Customers & leads" ? "leads" : item === "Follow-ups" ? "followups" : item === "Quotations" ? "quotes" : "knowledge" }));
      document.getElementById("business-tools")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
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

  async function loadConversationList() {
    if (!session || !API_URL || !tenants[0]?.id) return;
    setHistoryBusy(true);
    try {
      const response = await fetch(API_URL + "/v1/tenants/" + encodeURIComponent(tenants[0].id) + "/conversations", {headers:{Authorization:"Bearer "+session.access_token}});
      const data = await response.json() as {ok:boolean;conversations?:typeof conversationList;error?:string};
      if (!response.ok || !data.ok) throw new Error(data.error ?? "Unable to load conversation history.");
      setConversationList(data.conversations ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load conversation history.");
    } finally { setHistoryBusy(false); }
  }

  async function openConversation(id:string) {
    if (!session || !API_URL || !tenants[0]?.id) return;
    setHistoryBusy(true); setError("");
    try {
      const response = await fetch(API_URL + "/v1/tenants/" + encodeURIComponent(tenants[0].id) + "/conversations/" + encodeURIComponent(id) + "/messages", {headers:{Authorization:"Bearer "+session.access_token}});
      const data = await response.json() as {ok:boolean;messages?:{sender_type:string;body:string}[];error?:string};
      if (!response.ok || !data.ok) throw new Error(data.error ?? "Unable to open this conversation.");
      setAiConversationId(id);
      setAiMessages((data.messages ?? []).map(item=>({role:item.sender_type==="customer"?"user" as const:"assistant" as const,content:item.body})));
      document.getElementById("ai-receptionist")?.scrollIntoView({behavior:"smooth",block:"start"});
    } catch(err) { setError(err instanceof Error?err.message:"Unable to open conversation."); }
    finally { setHistoryBusy(false); }
  }

  async function startNewConversation() {
    setAiConversationId("");
    setAiMessages([]);
    setAiInput("");
    setAiImageData("");
    setAiImageName("");
  }

  useEffect(() => {
    if (session && tenants[0]?.id) loadConversationList();
  }, [session, tenants]);

  async function sendAiMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const imageData = aiImageData;
    const imageName = aiImageName;
    const messageText = aiInput.trim() || (imageData ? "Please analyse the attached image." : "");
    const tenantId = tenants[0]?.id;
    if ((!messageText && !imageData) || !tenantId || !API_URL || !session) return;
    setAiBusy(true); setError(""); setAiInput("");
    setAiMessages((items) => [...items, { role: "user", content: messageText, ...(imageData ? { image: imageData } : {}) }]);
    try {
      const response = await fetch(API_URL + "/v1/ai/chat", {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({
          tenant_id: tenantId,
          message: messageText,
          ...(aiConversationId ? { conversation_id: aiConversationId } : {}),
          ...(imageData ? { image: imageData, image_name: imageName } : {}),
        }),
      });
      const data = await response.json() as { ok: boolean; answer?: string; conversation_id?: string; lead_captured?: boolean; error?: string; provider_status?: number; detail?: string };
      if (!response.ok || !data.ok || !data.answer) {
        const diagnostic = [data.error ?? "The AI assistant could not respond.", data.provider_status ? `Provider status: ${data.provider_status}.` : "", data.detail ?? ""].filter(Boolean).join(" ");
        throw new Error(diagnostic);
      }
      setAiConversationId(data.conversation_id ?? "");
      setAiMessages((items) => [...items, { role: "assistant", content: data.answer! }]);
      setAiImageData("");
      setAiImageName("");
      loadConversationList().catch(()=>{});
      if (data.lead_captured) window.dispatchEvent(new Event("starlink-refresh-leads"));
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
        {["Overview", "AI receptionist", "Customers & leads", "Follow-ups", "Quotations", "Knowledge base", "Insights", "Settings"].map((item) => <button type="button" className={activeNav === item ? "nav-item active" : "nav-item"} key={item} onClick={() => navigateTo(item)}><span className="nav-dot" />{item}</button>)}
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
          <div className="conversation-history">
            <div className="records-heading"><h3>Recent conversations</h3><button type="button" className="tool-tab" onClick={startNewConversation}>New conversation</button></div>
            <button type="button" className="tool-tab" onClick={loadConversationList} disabled={historyBusy}>{historyBusy?"Loading…":"Refresh history"}</button>
            {conversationList.length===0?<p className="empty-records">Your saved conversations will appear here.</p>:<div className="records-list">{conversationList.map(item=><button type="button" key={item.id} className={aiConversationId===item.id?"record-row selected-conversation":"record-row"} onClick={()=>openConversation(item.id)} disabled={historyBusy}><span className="record-main"><strong>{item.customer_name||"Business assistant conversation"}</strong><small>{item.last_message||"No messages"} · {new Date(item.updated_at).toLocaleString()}</small></span><span className="record-status">{item.status}</span></button>)}</div>}
          </div>
          <div className="ai-chat-messages" aria-live="polite">
            {aiMessages.length === 0 && <div className="ai-empty"><strong>Hello! I'm your STARLINK AI assistant.</strong><span>Ask me to help with customer enquiries, business information, or preparing a response. I'll be clear when I don't have enough information.</span></div>}
            {aiMessages.map((item, index) => <div className={item.role === "user" ? "ai-message user-message" : "ai-message assistant-message"} key={index}><small>{item.role === "user" ? "YOU" : "STARLINK AI"}</small>{item.image && <img className="ai-message-image" src={item.image} alt="Image attached to this message" />}{item.role === "assistant" ? <MarkdownContent content={item.content} /> : <p>{item.content}</p>}</div>)}
            {aiBusy && <div className="ai-typing">Preparing your answer…</div>}
          </div>
          {aiImageData && <div className="ai-image-preview"><img src={aiImageData} alt="Selected image preview" /><span>{aiImageName}</span><button type="button" onClick={() => { setAiImageData(""); setAiImageName(""); }}>Remove image</button></div>}
          <form className="ai-chat-form" onSubmit={sendAiMessage}>
            <label className="ai-attach-button" title="Attach a JPEG, PNG or WebP image">＋ Image<input className="ai-file-input" type="file" accept="image/jpeg,image/png,image/webp" disabled={aiBusy} onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              if (!["image/jpeg","image/png","image/webp"].includes(file.type)) { setError("Choose a JPEG, PNG or WebP image."); e.target.value = ""; return; }
              if (file.size > 4 * 1024 * 1024) { setError("Images must be 4 MB or smaller."); e.target.value = ""; return; }
              const reader = new FileReader();
              reader.onload = () => { if (typeof reader.result === "string") { setAiImageData(reader.result); setAiImageName(file.name); setError(""); } };
              reader.onerror = () => setError("Unable to read the selected image.");
              reader.readAsDataURL(file);
            }} /></label>
            <input value={aiInput} onChange={(e) => setAiInput(e.target.value)} maxLength={4000} placeholder="Ask something or attach an image…" aria-label="Message your AI assistant" />
            <button className="primary-button" disabled={aiBusy || (!aiInput.trim() && !aiImageData) || !API_URL}>{aiBusy ? "Thinking…" : "Send"}</button>
          </form>
          <div className="ai-chat-footnote">AI-generated responses can be wrong. Verify important business decisions and customer commitments.</div>
        </section>}
        <WorkspaceTools apiUrl={API_URL} token={session.access_token} tenantId={tenants[0].id} />
        <section id="workspace-settings" className="module-card secondary-module"><div className="module-top"><span className="module-number">06</span><span className="module-tag core">Workspace</span></div><h3>Settings</h3><p>Signed in as {user.email}. Manage your session using the sign-out control in the top-right corner.</p><button type="button" className="primary-button" onClick={signOut} disabled={busy}>{busy ? "Signing out…" : "Sign out"}</button></section>
        <footer><span>© 2026 STARLINK MASTERS</span><span>Built for Kenyan businesses · KES · Africa/Nairobi</span></footer>
      </section>
    </main>
  </div>;
}

function Brand() {
  return <div className="auth-brand"><span className="brand-mark">S</span><span><strong>STARLINK MASTERS</strong><small>AI BUSINESS ASSISTANT</small></span></div>;
}


type Lead = {id:string;customer_name:string;phone:string|null;email:string|null;status:string;notes:string|null;whatsapp_consent_status?:string;whatsapp_consent_at?:string|null;whatsapp_consent_source?:string|null;created_at:string};
type FollowUp = {id:string;lead_id:string|null;title:string;notes:string|null;due_at:string;status:string;customer_name?:string|null};
type WorkspaceNotification = {id:string;notification_type:string;title:string;body:string;resource_type:string|null;resource_id:string|null;read_at:string|null;created_at:string};
type KnowledgeDoc = {id:string;title:string;content:string;status:string;updated_at:string};
type Quote = {id:string;quote_number:string;customer_name:string;customer_phone:string|null;total_minor:number;status:string;created_at:string};
type WhatsAppDraft = {id:string;lead_id:string;customer_name:string;recipient_phone:string;template_name:string;language_code:string;body_preview:string;status:string;approved_at:string|null;created_at:string};
function WorkspaceTools({apiUrl,token,tenantId}:{apiUrl:string;token:string;tenantId:string}) {
  const [leads,setLeads]=useState<Lead[]>([]),[docs,setDocs]=useState<KnowledgeDoc[]>([]),[quotes,setQuotes]=useState<Quote[]>([]),[followUps,setFollowUps]=useState<FollowUp[]>([]),[notifications,setNotifications]=useState<WorkspaceNotification[]>([]),[whatsappMessages,setWhatsappMessages]=useState<WhatsAppDraft[]>([]);
  const [tab,setTab]=useState<"leads"|"quotes"|"knowledge"|"followups"|"whatsapp">("leads");
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[problem,setProblem]=useState("");
  const [customer,setCustomer]=useState(""),[phone,setPhone]=useState(""),[email,setEmail]=useState(""),[notes,setNotes]=useState(""),[whatsappConsent,setWhatsappConsent]=useState(false);
  const [quoteCustomer,setQuoteCustomer]=useState(""),[quotePhone,setQuotePhone]=useState(""),[description,setDescription]=useState(""),[amount,setAmount]=useState("");
  const [title,setTitle]=useState(""),[content,setContent]=useState("");
  const [followTitle,setFollowTitle]=useState(""),[followDue,setFollowDue]=useState(""),[followNotes,setFollowNotes]=useState(""),[followLead,setFollowLead]=useState("");
  const [followFilter,setFollowFilter]=useState<"all"|"open"|"overdue"|"completed">("all");
  const [waLead,setWaLead]=useState(""),[waTemplate,setWaTemplate]=useState(""),[waLanguage,setWaLanguage]=useState("en"),[waPreview,setWaPreview]=useState("");
  const base=apiUrl+"/v1/tenants/"+encodeURIComponent(tenantId);
  async function request(path:string,method="GET",body?:unknown) {
    const res=await fetch(base+"/"+path,{method,headers:{"content-type":"application/json",Authorization:"Bearer "+token},...(body?{body:JSON.stringify(body)}:{})});
    const data=await res.json() as {ok:boolean;error?:string;leads?:Lead[];knowledge?:KnowledgeDoc[];quotations?:Quote[];follow_ups?:FollowUp[];notifications?:WorkspaceNotification[];messages?:WhatsAppDraft[]};
    if(!res.ok||!data.ok) throw new Error(data.error??"The request could not be completed.");
    return data;
  }
  async function refresh() {
    const [l,k,q,f,n,w]=await Promise.all([request("leads"),request("knowledge"),request("quotations"),request("follow-ups"),request("notifications"),request("whatsapp-messages")]);
    setLeads(l.leads??[]);setDocs(k.knowledge??[]);setQuotes(q.quotations??[]);setFollowUps(f.follow_ups??[]);setNotifications(n.notifications??[]);setWhatsappMessages(w.messages??[]);
  }
  useEffect(()=>{refresh().catch(e=>setProblem(e instanceof Error?e.message:"Unable to load records."));},[tenantId,token]);
  useEffect(()=>{const handler=(event:Event)=>{const next=(event as CustomEvent<"leads"|"quotes"|"knowledge"|"followups">).detail;if(next)setTab(next);};window.addEventListener("starlink-tools-tab",handler);return()=>window.removeEventListener("starlink-tools-tab",handler);},[]);
  useEffect(()=>{const handler=()=>{refresh().catch(e=>setProblem(e instanceof Error?e.message:"Unable to refresh leads."));};window.addEventListener("starlink-refresh-leads",handler);return()=>window.removeEventListener("starlink-refresh-leads",handler);},[tenantId,token]);
  async function markNotificationRead(id:string) {
    try { await request("notifications/"+encodeURIComponent(id),"PATCH",{read:true}); setNotifications(items=>items.map(item=>item.id===id?{...item,read_at:new Date().toISOString()}:item)); }
    catch(e) { setProblem(e instanceof Error?e.message:"Unable to mark notification as read."); }
  }
  async function submit(event:FormEvent<HTMLFormElement>,kind:"leads"|"knowledge"|"quotations"|"follow-ups",body:unknown) {
    event.preventDefault();setBusy(true);setProblem("");setNotice("");
    try { await request(kind,"POST",body); await refresh();setNotice(kind==="leads"?"Customer lead saved.":kind==="knowledge"?"Knowledge document saved.":kind==="follow-ups"?"Follow-up reminder created.":"Quotation created."); 
      if(kind==="leads"){setCustomer("");setPhone("");setEmail("");setNotes("");setWhatsappConsent(false);}
      if(kind==="follow-ups"){setFollowTitle("");setFollowDue("");setFollowNotes("");setFollowLead("");}
      if(kind==="knowledge"){setTitle("");setContent("");}
      if(kind==="quotations"){setQuoteCustomer("");setQuotePhone("");setDescription("");setAmount("");}
    } catch(e){setProblem(e instanceof Error?e.message:"Unable to save.");} finally{setBusy(false);}
  }
  async function saveWhatsAppDraft(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setProblem("");setNotice("");
    try { await request("whatsapp-messages","POST",{lead_id:waLead,template_name:waTemplate,language_code:waLanguage,body_preview:waPreview,idempotency_key:crypto.randomUUID()});await refresh();setWaLead("");setWaTemplate("");setWaPreview("");setNotice("WhatsApp message saved as a draft. It has not been sent."); }
    catch(e){setProblem(e instanceof Error?e.message:"Unable to save WhatsApp draft.");} finally{setBusy(false);}
  }
  async function updateWhatsAppMessage(id:string,status:"approved"|"cancelled") {
    setBusy(true);setProblem("");try{await request("whatsapp-messages/"+encodeURIComponent(id),"PATCH",{status});await refresh();setNotice(status==="approved"?"Draft approved for a future send. No message was sent.":"WhatsApp draft cancelled.");}catch(e){setProblem(e instanceof Error?e.message:"Unable to update WhatsApp draft.");}finally{setBusy(false);}
  }
  async function updateWhatsAppConsent(id:string,status:string) {
    setBusy(true);setProblem("");
    try { await request("leads/"+encodeURIComponent(id),"PATCH",{whatsapp_consent_status:status}); await refresh(); setNotice("WhatsApp consent updated."); }
    catch(e) { setProblem(e instanceof Error?e.message:"Unable to update consent."); }
    finally { setBusy(false); }
  }
  async function updateStatus(kind:"leads"|"knowledge"|"follow-ups",id:string,status:string) {
    setBusy(true);setProblem("");try{await request(kind+"/"+encodeURIComponent(id),"PATCH",{status});await refresh();setNotice("Status updated.");}catch(e){setProblem(e instanceof Error?e.message:"Unable to update.");}finally{setBusy(false);}
  }
  return <><section className="tools-section" id="business-tools">
    <div className="section-heading modules-heading"><div><div className="eyebrow">BUSINESS OPERATIONS</div><h2>Manage your business</h2></div><span className="muted-label">Live workspace records</span></div>
    <div className="tools-tabs">{([["leads","Customers & leads"],["followups","Follow-ups"],["whatsapp","WhatsApp queue"],["quotes","Quotations"],["knowledge","Knowledge base"]] as const).map(([key,label])=><button key={key} className={tab===key?"tool-tab selected":"tool-tab"} onClick={()=>setTab(key)}>{label}</button>)}</div>
    {notice&&<div className="tool-notice">{notice}</div>}{problem&&<div className="auth-error">{problem}</div>}
    {tab==="leads"&&<div className="tool-panel" id="module-1"><div><h3>Capture a customer enquiry</h3><p className="tool-subtitle">Record new prospects and track follow-up status.</p></div>
      <form className="tool-form" onSubmit={e=>submit(e,"leads",{customer_name:customer,phone,email,notes,whatsapp_consent:whatsappConsent})}>
        <label>Customer name<input required minLength={2} value={customer} onChange={e=>setCustomer(e.target.value)} placeholder="Customer or contact name"/></label>
        <label>Phone number<input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="07xx xxx xxx"/></label>
        <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="Optional email"/></label>
        <label className="wide-field">Enquiry / notes<textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder="What does the customer need?"/></label>\n        <label className="wide-field consent-field"><input type="checkbox" checked={whatsappConsent} onChange={e=>setWhatsappConsent(e.target.checked)}/> Customer has explicitly agreed to receive WhatsApp follow-up messages. Leave unchecked if permission has not been given.</label>
        <button className="primary-button" disabled={busy}>Save customer lead</button>
      </form>
      <div className="records-heading"><h3>Recent leads</h3><span>{leads.length} records</span></div>
      {leads.length===0?<p className="empty-records">No customer leads yet. Add your first enquiry above.</p>:<div className="records-list">{leads.map(x=><article className="record-row" key={x.id}><div className="record-main"><strong>{x.customer_name}</strong><small>{[x.phone,x.email].filter(Boolean).join(" · ")||"No contact details"}{x.notes?" — "+x.notes:""} · WhatsApp: {x.whatsapp_consent_status==="granted"?"Opted in":"No consent recorded"}</small></div><select aria-label={"Status for "+x.customer_name} value={x.status} disabled={busy} onChange={e=>updateStatus("leads",x.id,e.target.value)}>{["new","contacted","qualified","converted","lost"].map(v=><option key={v}>{v}</option>)}</select><select aria-label={"WhatsApp consent for "+x.customer_name} value={x.whatsapp_consent_status??"unknown"} disabled={busy} onChange={e=>updateWhatsAppConsent(x.id,e.target.value)}><option value="unknown">WhatsApp: Unknown</option><option value="granted">WhatsApp: Opted in</option><option value="revoked">WhatsApp: Revoked</option></select></article>)}</div>}
    </div>}

    {tab==="whatsapp"&&<div className="tool-panel" id="whatsapp-queue"><div><h3>WhatsApp message queue</h3><p className="tool-subtitle">Prepare approved-template messages for customers who have explicitly opted in. Draft approval does not send a message.</p></div>
      <form className="tool-form" onSubmit={saveWhatsAppDraft}>
        <label>Opted-in customer<select required value={waLead} onChange={e=>setWaLead(e.target.value)}><option value="">Select customer</option>{leads.filter(x=>x.whatsapp_consent_status==="granted"&&x.phone).map(x=><option key={x.id} value={x.id}>{x.customer_name} · {x.phone}</option>)}</select></label>
        <label>Meta template name<input required pattern="[A-Za-z0-9_]{2,128}" value={waTemplate} onChange={e=>setWaTemplate(e.target.value)} placeholder="e.g. appointment_reminder"/></label>
        <label>Template language<input required value={waLanguage} onChange={e=>setWaLanguage(e.target.value)} placeholder="en"/></label>
        <label className="wide-field">Message preview<textarea required minLength={2} maxLength={1000} value={waPreview} onChange={e=>setWaPreview(e.target.value)} placeholder="Internal preview of the approved template and its intended content."/></label>
        <button className="primary-button" disabled={busy||!leads.some(x=>x.whatsapp_consent_status==="granted"&&x.phone)}>Save WhatsApp draft</button>
      </form>
      <div className="records-heading"><h3>Queued messages</h3><span>{whatsappMessages.length} records <button type="button" className="tool-tab" disabled={busy} onClick={()=>refresh().catch(e=>setProblem(e instanceof Error?e.message:"Unable to refresh queue."))}>Refresh</button></span></div>
      {whatsappMessages.length===0?<p className="empty-records">No WhatsApp drafts yet. Only leads marked as opted in can be added.</p>:<div className="records-list">{whatsappMessages.map(x=><article className="record-row" key={x.id}><div className="record-main"><strong>{x.customer_name} · {x.template_name}</strong><small>{x.recipient_phone} · {x.language_code} · {x.body_preview}</small></div><span className="record-status">{x.status}</span>{x.status==="draft"&&<><button type="button" className="tool-tab" disabled={busy} onClick={()=>updateWhatsAppMessage(x.id,"approved")}>Approve</button><button type="button" className="tool-tab" disabled={busy} onClick={()=>updateWhatsAppMessage(x.id,"cancelled")}>Cancel</button></>}</article>)}</div>}
      <p className="tool-subtitle">Sending is deliberately disabled until the Meta WhatsApp Business connection, approved templates and delivery webhooks are configured.</p>
    </div>}
    {tab==="followups"&&<div className="tool-panel" id="module-4"><div><h3>Plan customer follow-ups</h3><p className="tool-subtitle">Create reminders for calls, quotations and customer check-ins. These are workspace tasks; no message is sent automatically.</p></div>
      <form className="tool-form" onSubmit={e=>submit(e,"follow-ups",{title:followTitle,due_at:followDue,notes:followNotes,lead_id:followLead||null})}>
        <label className="wide-field">Follow-up task<input required minLength={2} maxLength={160} value={followTitle} onChange={e=>setFollowTitle(e.target.value)} placeholder="e.g. Call customer about laptop repair"/></label>
        <label>Due date and time<input type="datetime-local" required value={followDue} onChange={e=>setFollowDue(e.target.value)}/></label>
        <label>Related lead<select value={followLead} onChange={e=>setFollowLead(e.target.value)}><option value="">No linked lead</option>{leads.map(x=><option key={x.id} value={x.id}>{x.customer_name}</option>)}</select></label>
        <label className="wide-field">Notes<textarea value={followNotes} onChange={e=>setFollowNotes(e.target.value)} placeholder="What needs to be discussed or checked?"/></label>
        <button className="primary-button" disabled={busy}>Create follow-up reminder</button>
      </form>
      <div className="records-heading"><h3>Workspace notifications</h3><span>{notifications.filter(x=>!x.read_at).length} unread <button type="button" className="tool-tab" disabled={busy} onClick={()=>refresh().catch(e=>setProblem(e instanceof Error?e.message:"Unable to refresh notifications."))}>Refresh</button></span></div>
      {notifications.length===0?<p className="empty-records">No notifications yet. Reminders for open follow-up tasks due within 24 hours will appear here.</p>:<div className="records-list">{notifications.map(item=><article className="record-row" key={item.id}><div className="record-main"><strong>{item.title}</strong><small>{item.body} · {new Date(item.created_at).toLocaleString()}</small></div><span className="record-status">{item.read_at?"Read":"Unread"}</span>{item.resource_type==="follow_up"&&item.resource_id&&<button type="button" className="tool-tab" onClick={()=>{setFollowFilter("all");window.setTimeout(()=>document.getElementById("follow-up-"+item.resource_id)?.scrollIntoView({behavior:"smooth",block:"center"}),0);}}>View task</button>}{!item.read_at&&<button type="button" className="tool-tab" onClick={()=>markNotificationRead(item.id)}>Mark read</button>}</article>)}</div>}
      <div className="records-heading"><h3>Follow-up schedule</h3><span>{followUps.filter(x=>x.status==="open").length} open · {followUps.filter(x=>x.status==="open"&&new Date(x.due_at).getTime()<Date.now()).length} overdue · {followUps.length} total</span></div>
      <div className="tools-tabs" role="group" aria-label="Filter follow-up reminders">{([["all","All"],["open","Open"],["overdue","Overdue"],["completed","Completed"]] as const).map(([value,label])=><button type="button" key={value} className={followFilter===value?"tool-tab selected":"tool-tab"} onClick={()=>setFollowFilter(value)}>{label}</button>)}</div>
      {followUps.length===0?<p className="empty-records">No follow-up reminders yet. Create one above.</p>:(()=>{const visible=followUps.filter(x=>followFilter==="all"?true:followFilter==="open"?x.status==="open":followFilter==="completed"?x.status==="completed":x.status==="open"&&new Date(x.due_at).getTime()<Date.now());return visible.length===0?<p className="empty-records">No reminders match this filter.</p>:<div className="records-list">{visible.map(x=>{const overdue=x.status==="open"&&new Date(x.due_at).getTime()<Date.now();return <article className="record-row" id={"follow-up-"+x.id} key={x.id}><div className="record-main"><strong>{x.title}</strong><small>{x.customer_name?x.customer_name+" · ":""}{new Date(x.due_at).toLocaleString()} {x.notes?" · "+x.notes:""}</small></div><span className="record-status">{overdue?"Overdue":x.status}</span><select aria-label={"Status for "+x.title} value={x.status} disabled={busy} onChange={e=>updateStatus("follow-ups",x.id,e.target.value)}>{["open","completed","cancelled"].map(v=><option key={v}>{v}</option>)}</select></article>})}</div>})()}
    </div>}
    {tab==="quotes"&&<div className="tool-panel" id="module-2"><div><h3>Create a quotation</h3><p className="tool-subtitle">Prepare a simple estimate in Kenyan shillings.</p></div>
      <form className="tool-form" onSubmit={e=>submit(e,"quotations",{customer_name:quoteCustomer,phone:quotePhone,description,amount_kes:Number(amount)})}>
        <label>Customer name<input required minLength={2} value={quoteCustomer} onChange={e=>setQuoteCustomer(e.target.value)}/></label>
        <label>Phone number<input value={quotePhone} onChange={e=>setQuotePhone(e.target.value)} placeholder="Optional"/></label>
        <label className="wide-field">Description of work / item<input required minLength={2} value={description} onChange={e=>setDescription(e.target.value)} placeholder="e.g. CCTV installation"/></label>
        <label>Amount (KES)<input type="number" required min="0" step="1" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0"/></label>
        <button className="primary-button" disabled={busy}>Create quotation</button>
      </form>
      <div className="records-heading"><h3>Recent quotations</h3><span>{quotes.length} records</span></div>
      {quotes.length===0?<p className="empty-records">No quotations yet. Create your first estimate above.</p>:<div className="records-list">{quotes.map(x=><article className="record-row" key={x.id}><div className="record-main"><strong>{x.quote_number} · {x.customer_name}</strong><small>{new Intl.NumberFormat("en-KE",{style:"currency",currency:"KES",maximumFractionDigits:0}).format(x.total_minor/100)} · {new Date(x.created_at).toLocaleDateString()}</small></div><span className="record-status">{x.status}</span></article>)}</div>}
    </div>}
    {tab==="knowledge"&&<div className="tool-panel" id="knowledge-base"><div><h3>Business knowledge</h3><p className="tool-subtitle">Only publish information that the AI receptionist is allowed to use.</p></div>
      <form className="tool-form" onSubmit={e=>submit(e,"knowledge",{title,content})}>
        <label className="wide-field">Document title<input required minLength={2} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Services and opening hours"/></label>
        <label className="wide-field">Approved information<textarea required minLength={5} value={content} onChange={e=>setContent(e.target.value)} rows={5} placeholder="Write accurate service details, policies or frequently asked questions."/></label>
        <button className="primary-button" disabled={busy}>Save as draft</button>
      </form>
      <div className="records-heading"><h3>Knowledge documents</h3><span>{docs.length} records</span></div>
      {docs.length===0?<p className="empty-records">No documents yet.</p>:<div className="records-list">{docs.map(x=><article className="record-row" key={x.id}><div className="record-main"><strong>{x.title}</strong><small>{x.content.slice(0,170)}{x.content.length>170?"…":""}</small></div><select aria-label={"Publication status for "+x.title} value={x.status} disabled={busy} onChange={e=>updateStatus("knowledge",x.id,e.target.value)}>{["draft","published","archived"].map(v=><option key={v}>{v}</option>)}</select></article>)}</div>}
    </div>}
  </section><section className="tools-section" id="module-3"><div className="section-heading"><div><div className="eyebrow">WORKSPACE PERFORMANCE</div><h2>Insights</h2></div><span className="muted-label">Live record totals</span></div><div className="module-grid"><article className="module-card"><div className="module-top"><span className="module-number">01</span><span className="module-tag core">Customers</span></div><h3>{leads.length}</h3><p>Customer leads captured in this workspace.</p></article><article className="module-card"><div className="module-top"><span className="module-number">02</span><span className="module-tag core">Quotations</span></div><h3>{quotes.length}</h3><p>Quotations created for customers.</p></article><article className="module-card"><div className="module-top"><span className="module-number">03</span><span className="module-tag core">Knowledge</span></div><h3>{docs.filter(x=>x.status==="published").length}</h3><p>Published documents available to the AI receptionist.</p></article></div></section></>;
}
