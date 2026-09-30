"use client";

import { useEffect, useState, type FormEvent } from "react";

type Section = "overview" | "products" | "requests" | "team";
type RequestStatus = "Pending" | "Approved" | "Rejected";

type AccessRequest = {
  id: number;
  name: string;
  email: string;
  initials: string;
  role: "QA" | "Laboratory";
  product: string;
  requested: string;
  status: RequestStatus;
};

type Product = {
  id: number;
  name: string;
  code: string;
  category: string;
  updated: string;
  color: string;
};

type TeamMember = {
  id: number;
  name: string;
  email: string;
  initials: string;
  role: "Admin" | "QA" | "Laboratory";
  active: boolean;
};

const navigation: { id: Section; label: string; icon: string }[] = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "products", label: "Products", icon: "box" },
  { id: "requests", label: "Access requests", icon: "key" },
  { id: "team", label: "Team", icon: "users" },
];

const initialProducts: Product[] = [
  { id: 1, name: "Daily Mineral SPF 50", code: "OPC-1048", category: "Sun care", updated: "Today, 9:42 AM", color: "sage" },
  { id: 2, name: "Cloud Cream Cleanser", code: "OPC-1032", category: "Cleansers", updated: "Yesterday", color: "coral" },
  { id: 3, name: "Night Reset Serum", code: "OPC-1017", category: "Serums", updated: "Sep 26, 2026", color: "blue" },
  { id: 4, name: "Soft Focus Moisturizer", code: "OPC-1009", category: "Moisturizers", updated: "Sep 23, 2026", color: "yellow" },
];

const initialRequests: AccessRequest[] = [
  { id: 1, name: "Maya Chen", email: "maya.chen@opc.com", initials: "MC", role: "QA", product: "Daily Mineral SPF 50", requested: "12 min ago", status: "Pending" },
  { id: 2, name: "Jonah Patel", email: "jonah.patel@opc.com", initials: "JP", role: "Laboratory", product: "Night Reset Serum", requested: "38 min ago", status: "Pending" },
  { id: 3, name: "Elena Ruiz", email: "elena.ruiz@opc.com", initials: "ER", role: "QA", product: "Cloud Cream Cleanser", requested: "1 hr ago", status: "Pending" },
  { id: 4, name: "Theo Martin", email: "theo.martin@opc.com", initials: "TM", role: "Laboratory", product: "Soft Focus Moisturizer", requested: "Yesterday", status: "Approved" },
];

const initialTeam: TeamMember[] = [
  { id: 1, name: "Alex Morgan", email: "alex.morgan@opc.com", initials: "AM", role: "Admin", active: true },
  { id: 2, name: "Maya Chen", email: "maya.chen@opc.com", initials: "MC", role: "QA", active: true },
  { id: 3, name: "Jonah Patel", email: "jonah.patel@opc.com", initials: "JP", role: "Laboratory", active: true },
  { id: 4, name: "Elena Ruiz", email: "elena.ruiz@opc.com", initials: "ER", role: "QA", active: true },
  { id: 5, name: "Theo Martin", email: "theo.martin@opc.com", initials: "TM", role: "Laboratory", active: false },
];

const sectionTitles: Record<Section, { title: string; subtitle: string }> = {
  overview: { title: "Good morning, Alex", subtitle: "Your product workspace, at a glance." },
  products: { title: "Products", subtitle: "Manage product details, imagery, and formulas." },
  requests: { title: "Access requests", subtitle: "Review and decide who can access product information." },
  team: { title: "Team", subtitle: "Manage workspace members and their roles." },
};

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
    box: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 8 9 5 9-5M3 8v9l9 5 9-5V8M12 13v9" /></>,
    key: <><circle cx="8" cy="15" r="5" /><path d="m11.5 11.5 8-8L22 6l-2 2 2 2-3 3-2-2-4 4" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    arrow: <><path d="M5 12h14m-7-7 7 7-7 7" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    close: <><path d="m18 6-12 12M6 6l12 12" /></>,
    dots: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  };

  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {paths[name] ?? paths.grid}
    </svg>
  );
}

function Avatar({ initials, tone = "" }: { initials: string; tone?: string }) {
  return <span className={`avatar ${tone}`}>{initials}</span>;
}

function ProductArt({ product }: { product: Product }) {
  return (
    <div className={`product-art ${product.color}`} aria-hidden="true">
      <span className="product-art-cap" />
      <span className="product-art-bottle">
        <span className="product-art-label"><i>OPC</i><b>{product.name.split(" ").slice(0, 2).join(" ")}</b></span>
      </span>
    </div>
  );
}

function StatusPill({ status }: { status: RequestStatus }) {
  return <span className={`status-pill ${status.toLowerCase()}`}><i />{status}</span>;
}

function RequestTable({
  requests,
  onDecide,
  compact = false,
}: {
  requests: AccessRequest[];
  onDecide: (id: number, status: RequestStatus) => void;
  compact?: boolean;
}) {
  const visibleRequests = compact ? requests.filter((request) => request.status === "Pending").slice(0, 3) : requests;

  return (
    <div className="table-scroll">
      <table className="data-table request-table">
        <thead>
          <tr><th>Requester</th><th>Product</th><th>Role</th><th>Requested</th><th>Status</th><th aria-label="Actions" /></tr>
        </thead>
        <tbody>
          {visibleRequests.map((request) => (
            <tr key={request.id}>
              <td><div className="person-cell"><Avatar initials={request.initials} /><span><b>{request.name}</b><small>{request.email}</small></span></div></td>
              <td className="product-name-cell">{request.product}</td>
              <td><span className={`role-label ${request.role.toLowerCase()}`}>{request.role}</span></td>
              <td className="muted-cell">{request.requested}</td>
              <td><StatusPill status={request.status} /></td>
              <td className="action-cell">
                {request.status === "Pending" ? (
                  <div className="decision-actions">
                    <button className="icon-button approve-button" type="button" aria-label={`Approve ${request.name}'s request`} title="Approve request" onClick={() => onDecide(request.id, "Approved")}><Icon name="check" size={16} /></button>
                    <button className="icon-button reject-button" type="button" aria-label={`Reject ${request.name}'s request`} title="Reject request" onClick={() => onDecide(request.id, "Rejected")}><Icon name="close" size={16} /></button>
                  </div>
                ) : <span className="decision-complete">Decided</span>}
              </td>
            </tr>
          ))}
          {visibleRequests.length === 0 && <tr><td className="empty-state" colSpan={6}>No requests to review. You’re all caught up.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

export default function Home() {
  const [activeSection, setActiveSection] = useState<Section>("overview");
  const [requests, setRequests] = useState(initialRequests);
  const [products, setProducts] = useState(initialProducts);
  const [team, setTeam] = useState(initialTeam);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<"product" | "member" | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 3200);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const pendingCount = requests.filter((request) => request.status === "Pending").length;
  const activeCount = team.filter((member) => member.active).length;
  const pageTitle = sectionTitles[activeSection];
  const filteredProducts = products.filter((product) => `${product.name} ${product.code} ${product.category}`.toLowerCase().includes(search.toLowerCase()));
  const filteredRequests = requests.filter((request) => `${request.name} ${request.email} ${request.product} ${request.role}`.toLowerCase().includes(search.toLowerCase()));
  const filteredTeam = team.filter((member) => `${member.name} ${member.email} ${member.role}`.toLowerCase().includes(search.toLowerCase()));

  function decideRequest(id: number, status: RequestStatus) {
    const request = requests.find((item) => item.id === id);
    setRequests((current) => current.map((item) => item.id === id ? { ...item, status } : item));
    if (request) setNotice(`${request.name}’s request ${status.toLowerCase()}.`);
  }

  function createProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const category = String(formData.get("category") ?? "").trim();
    if (!name || !category) return;
    const id = Date.now();
    setProducts((current) => [{ id, name, code: `OPC-${String(1000 + current.length + 1)}`, category, updated: "Just now", color: "sage" }, ...current]);
    setModal(null);
    setNotice(`${name} added to products.`);
    setSearch("");
  }

  function inviteMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const role = String(formData.get("role") ?? "QA") as TeamMember["role"];
    if (!name || !email) return;
    const initials = name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
    setTeam((current) => [...current, { id: Date.now(), name, email, initials, role, active: true }]);
    setModal(null);
    setNotice(`${name} added to the team.`);
    setSearch("");
  }

  function renderProducts(compact = false) {
    const visibleProducts = compact ? filteredProducts.slice(0, 4) : filteredProducts;
    return (
      <div className={compact ? "product-list compact-products" : "product-list"}>
        {visibleProducts.map((product) => (
          <article className="product-row" key={product.id}>
            <ProductArt product={product} />
            <div className="product-row-info"><b>{product.name}</b><span>{product.code} <i>·</i> {product.category}</span></div>
            <span className="product-updated">{product.updated}</span>
            <button className="icon-button more-button" type="button" aria-label={`More actions for ${product.name}`} title="More actions"><Icon name="dots" /></button>
          </article>
        ))}
        {visibleProducts.length === 0 && <p className="empty-state product-empty">No products match your search.</p>}
      </div>
    );
  }

  function renderTeam() {
    return (
      <div className="table-scroll">
        <table className="data-table team-table">
          <thead><tr><th>Member</th><th>Role</th><th>Account</th><th aria-label="Actions" /></tr></thead>
          <tbody>
            {filteredTeam.map((member) => (
              <tr key={member.id}>
                <td><div className="person-cell"><Avatar initials={member.initials} /><span><b>{member.name}</b><small>{member.email}</small></span></div></td>
                <td><span className={`role-label ${member.role.toLowerCase()}`}>{member.role}</span></td>
                <td><span className={`member-status ${member.active ? "is-active" : "is-inactive"}`}><i />{member.active ? "Active" : "Deactivated"}</span></td>
                <td className="member-action"><button className="text-button" type="button" onClick={() => { setTeam((current) => current.map((item) => item.id === member.id ? { ...item, active: !item.active } : item)); setNotice(`${member.name}’s account ${member.active ? "deactivated" : "activated"}.`); }}>{member.active ? "Deactivate" : "Reactivate"}</button></td>
              </tr>
            ))}
            {filteredTeam.length === 0 && <tr><td className="empty-state" colSpan={4}>No team members match your search.</td></tr>}
          </tbody>
        </table>
      </div>
    );
  }

  const primaryAction = activeSection === "products" ? { label: "Add product", modal: "product" as const } : activeSection === "team" ? { label: "Add member", modal: "member" as const } : null;

  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <button className="brand" type="button" onClick={() => setActiveSection("overview")} aria-label="Product Bible home">
          <span className="brand-mark"><span /><span /><span /><span /></span>
          <span className="brand-copy"><b>product bible</b><small>OPC WORKSPACE</small></span>
        </button>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="main-navigation" aria-label="Main navigation">
          {navigation.map((item) => (
            <button className={`nav-item ${activeSection === item.id ? "active" : ""}`} key={item.id} type="button" onClick={() => { setActiveSection(item.id); setSearch(""); }}>
              <Icon name={item.icon} size={18} /><span>{item.label}</span>{item.id === "requests" && pendingCount > 0 && <i className="nav-count">{pendingCount}</i>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="secure-note"><span className="secure-icon"><Icon name="key" size={16} /></span><div><b>Controlled access</b><small>Product data stays protected.</small></div></div>
          <button className="profile-button" type="button" onClick={() => setActiveSection("team")}>
            <Avatar initials="AM" tone="profile-avatar" /><span><b>Alex Morgan</b><small>Administrator</small></span><Icon name="dots" size={17} />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><i>/</i><b>{navigation.find((item) => item.id === activeSection)?.label}</b></div>
          <div className="topbar-tools">
            <label className="search-box"><Icon name="search" size={17} /><input aria-label="Search this view" placeholder="Search anything..." value={search} onChange={(event) => setSearch(event.target.value)} /><kbd>⌘ K</kbd></label>
            <button className="icon-button notification-button" type="button" aria-label="Notifications" title="Notifications"><Icon name="bell" size={19} /><i /></button>
            <Avatar initials="AM" tone="top-avatar" />
          </div>
        </header>

        <div className="page-content">
          <section className="page-heading">
            <div><p className="eyebrow">ADMINISTRATION <span>·</span> OPC WORKSPACE</p><h1>{pageTitle.title}</h1><p className="page-subtitle">{pageTitle.subtitle}</p></div>
            {primaryAction && <button className="primary-button" type="button" onClick={() => setModal(primaryAction.modal)}><Icon name="plus" size={17} />{primaryAction.label}</button>}
          </section>

          {activeSection === "overview" && <>
            <section className="metrics-row" aria-label="Workspace summary">
              <article className="metric"><span className="metric-label">Total products</span><div><b>{String(products.length + 20).padStart(2, "0")}</b><span className="metric-context">in catalog</span></div><span className="metric-icon green-icon"><Icon name="box" size={19} /></span></article>
              <article className="metric"><span className="metric-label">Pending requests</span><div><b>{String(pendingCount).padStart(2, "0")}</b><span className="metric-context">need review</span></div><span className="metric-icon orange-icon"><Icon name="key" size={19} /></span></article>
              <article className="metric"><span className="metric-label">Active members</span><div><b>{String(activeCount + 13).padStart(2, "0")}</b><span className="metric-context">across 3 roles</span></div><span className="metric-icon blue-icon"><Icon name="users" size={19} /></span></article>
              <article className="metric"><span className="metric-label">Live access grants</span><div><b>02</b><span className="metric-context">expire automatically</span></div><span className="metric-icon violet-icon"><Icon name="key" size={19} /></span></article>
            </section>

            <section className="content-panel request-panel">
              <div className="panel-heading"><div><div className="panel-title-line"><h2>Requests to review</h2>{pendingCount > 0 && <span className="pending-tag">{pendingCount} pending</span>}</div><p>Access requests from QA and Laboratory</p></div><button className="link-button" type="button" onClick={() => setActiveSection("requests")}>View all <Icon name="arrow" size={15} /></button></div>
              <RequestTable requests={requests} onDecide={decideRequest} compact />
            </section>

            <section className="content-panel catalog-panel">
              <div className="panel-heading"><div><h2>Recently updated</h2><p>The latest changes to your product catalog</p></div><button className="link-button" type="button" onClick={() => setActiveSection("products")}>All products <Icon name="arrow" size={15} /></button></div>
              {renderProducts(true)}
            </section>
          </>}

          {activeSection === "products" && <section className="content-panel full-panel">
            <div className="panel-heading"><div><div className="panel-title-line"><h2>Product catalog</h2><span className="subtle-count">{products.length + 20} products</span></div><p>Product records and supporting information</p></div><span className="list-filter"><Icon name="search" size={15} />{search ? "Filtered results" : "All categories"}</span></div>
            {renderProducts()}
          </section>}

          {activeSection === "requests" && <section className="content-panel full-panel">
            <div className="panel-heading"><div><div className="panel-title-line"><h2>Request queue</h2><span className="pending-tag">{pendingCount} pending</span></div><p>Approve or reject access before an OTP is issued.</p></div><span className="list-filter">All requests <span className="filter-chevron">⌄</span></span></div>
            <RequestTable requests={filteredRequests} onDecide={decideRequest} />
          </section>}

          {activeSection === "team" && <section className="content-panel full-panel">
            <div className="panel-heading"><div><div className="panel-title-line"><h2>Workspace members</h2><span className="subtle-count">{activeCount + 13} members</span></div><p>Assign roles and manage account access.</p></div><span className="list-filter">All roles <span className="filter-chevron">⌄</span></span></div>
            {renderTeam()}
          </section>}

          <footer className="page-footer"><span><i className="footer-dot" /> Preview only · changes reset on refresh</span><span>Product Bible <i>·</i> Admin workspace</span></footer>
        </div>
      </main>

      {notice && <div className="toast" role="status"><span className="toast-check"><Icon name="check" size={15} /></span>{notice}<button type="button" aria-label="Dismiss message" onClick={() => setNotice("")}><Icon name="close" size={15} /></button></div>}

      {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
        <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
          <div className="dialog-heading"><div><span className="dialog-icon"><Icon name={modal === "product" ? "box" : "users"} size={19} /></span><div><h2 id="dialog-title">{modal === "product" ? "Add a product" : "Add a team member"}</h2><p>{modal === "product" ? "Start a new product record in your catalog." : "Add someone to the Product Bible workspace."}</p></div></div><button className="icon-button" type="button" aria-label="Close dialog" onClick={() => setModal(null)}><Icon name="close" /></button></div>
          <form onSubmit={modal === "product" ? createProduct : inviteMember}>
            {modal === "product" ? <><label className="form-field">Product name<input name="name" autoFocus required placeholder="e.g. Daily Mineral SPF 50" /></label><label className="form-field">Category<input name="category" required placeholder="e.g. Sun care" /></label></> : <><label className="form-field">Full name<input name="name" autoFocus required placeholder="e.g. Jordan Lee" /></label><label className="form-field">Work email<input name="email" type="email" required placeholder="name@company.com" /></label><label className="form-field">Role<select name="role" defaultValue="QA"><option value="QA">QA</option><option value="Laboratory">Laboratory</option><option value="Admin">Admin</option></select></label></>}
            <div className="dialog-actions"><button className="secondary-button" type="button" onClick={() => setModal(null)}>Cancel</button><button className="primary-button" type="submit"><Icon name="plus" size={16} />{modal === "product" ? "Create product" : "Add member"}</button></div>
          </form>
        </section>
      </div>}
    </div>
  );
}
