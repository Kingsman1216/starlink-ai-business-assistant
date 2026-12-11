import { useState } from "react";

const modules = [
  { number: "01", title: "AI receptionist", detail: "Answer common customer questions using information your business approves.", tag: "Core MVP" },
  { number: "02", title: "Customer leads", detail: "Keep enquiries organised and make follow-up easier.", tag: "Core MVP" },
  { number: "03", title: "Quotations", detail: "Prepare clear, professional estimates for your customers.", tag: "Core MVP" },
  { number: "04", title: "Business insights", detail: "Understand enquiry trends and everyday activity.", tag: "Next" },
];

export default function App() {
  const [active, setActive] = useState("Overview");
  const [showDetails, setShowDetails] = useState(false);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="STARLINK AI home">
          <span className="brand-mark">S</span>
          <span><strong>STARLINK</strong><small>AI BUSINESS ASSISTANT</small></span>
        </a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          {["Overview", "AI receptionist", "Customers & leads", "Quotations", "Knowledge base", "Insights", "Settings"].map((item) => (
            <button className={active === item ? "nav-item active" : "nav-item"} key={item} onClick={() => setActive(item)}>
              <span className="nav-dot" />{item}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><span className="help-icon">?</span><strong>Need a hand?</strong><p>Your business assistant workspace is being prepared.</p></div>
          <div className="account-row"><div className="avatar">SM</div><span><strong>STARLINK MASTERS</strong><small>Workspace owner</small></span><span className="more">···</span></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="mobile-brand"><span className="brand-mark">S</span><strong>STARLINK AI</strong></div>
          <div className="breadcrumb">Workspace <span>/</span> {active}</div>
          <div className="top-actions"><span className="status-pill"><i /> Foundation preview</span><button className="profile-button">SM</button></div>
        </header>

        <section className="content">
          <div className="welcome-row">
            <div><div className="eyebrow">YOUR BUSINESS, WORKING SMARTER</div><h1>Good business starts<br className="desktop-break" /> with a clear picture.</h1><p className="intro">One place to manage customer conversations, follow up leads and prepare quotations.</p></div>
            <div className="welcome-art" aria-hidden="true"><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" /><div className="art-core">S<span>AI</span></div><div className="art-spark spark-one">✦</div><div className="art-spark spark-two">✧</div></div>
          </div>

          <div className="notice"><span className="notice-icon">i</span><span><strong>Foundation preview</strong> — this workspace is the starting interface. Customer data, sign-in and AI actions will be enabled in the next development stages.</span></div>

          <div className="section-heading"><div><div className="eyebrow">YOUR WORKSPACE</div><h2>Business overview</h2></div><span className="muted-label">Setup in progress</span></div>

          <div className="setup-card">
            <div className="setup-copy"><div className="setup-icon">✦</div><div><h3>Let's set up your business</h3><p>Add your business details and approved information so the assistant can represent your business accurately.</p><button className="primary-button" onClick={() => setShowDetails(!showDetails)}>{showDetails ? "Hide setup preview" : "Explore setup"} <span>→</span></button></div></div>
            <div className="setup-progress"><div className="progress-ring"><span>0<small>%</small></span></div><span>Profile setup<br /><strong>Not started</strong></span></div>
            {showDetails && <div className="setup-expanded"><strong>Planned setup steps</strong><ol><li>Business name and contact details</li><li>Products, services and operating hours</li><li>Approved FAQs, policies and pricing</li><li>Review and publish your AI receptionist</li></ol></div>}
          </div>

          <div className="section-heading modules-heading"><div><div className="eyebrow">THE TOOLKIT</div><h2>Everything in one place</h2></div><span className="muted-label">MVP roadmap</span></div>
          <div className="module-grid">{modules.map((module) => <article className="module-card" key={module.number}><div className="module-top"><span className="module-number">{module.number}</span><span className={module.tag === "Core MVP" ? "module-tag core" : "module-tag"}>{module.tag}</span></div><h3>{module.title}</h3><p>{module.detail}</p><span className="module-arrow">↗</span></article>)}</div>

          <footer><span>© 2026 STARLINK MASTERS</span><span>Built for Kenyan businesses <b>·</b> KES · Africa/Nairobi</span></footer>
        </section>
      </main>
    </div>
  );
}
