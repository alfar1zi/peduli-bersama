"use client";

import { useTranslations } from "next-intl";
import { signIn, signOut } from "next-auth/react";
import useSWR from "swr";
import { useMemo, useState } from "react";
import { FlowBack } from "@/components/flow-back";
import { fetcher } from "@/lib/client/fetcher";

interface ApplicationFile {
  id: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  checksum: string;
}
interface Application {
  id: string;
  fullName: string;
  position: string;
  communityName: string;
  status: "SUBMITTED" | "APPROVED" | "REJECTED";
  createdAt: string;
  files: ApplicationFile[];
}
type TabKey = "menunggu" | "disetujui" | "ditolak";

const POSITION_LABEL: Record<string, string> = {
  KETUA_RT: "Ketua RT", KETUA_RW: "Ketua RW", SATPAM: "Satpam / keamanan",
  PENGURUS: "Pengurus komunitas", LAINNYA: "Lainnya",
};
const TABS: { key: TabKey; status: Application["status"] }[] = [
  { key: "menunggu", status: "SUBMITTED" },
  { key: "disetujui", status: "APPROVED" },
  { key: "ditolak", status: "REJECTED" },
];

export default function AuthorityPage() {
  const t = useTranslations("pages.authority");
  const { data, error, isLoading, mutate } = useSWR<{ items: Application[] }>("/api/coordinator/applications", fetcher);
  const [tab, setTab] = useState<TabKey>("menunggu");
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [filterPosition, setFilterPosition] = useState("all");
  const [filterCommunity, setFilterCommunity] = useState("all");
  const [previewFile, setPreviewFile] = useState<{ url: string; mime: string; name: string } | null>(null);
  const [now] = useState(() => Date.now());

  const items = useMemo(() => data?.items ?? [], [data]);
  const counts = useMemo(() => ({
    menunggu: items.filter((a) => a.status === "SUBMITTED").length,
    disetujui: items.filter((a) => a.status === "APPROVED").length,
    ditolak: items.filter((a) => a.status === "REJECTED").length,
  }), [items]);
  const DAY = 86_400_000;
  const stale = items.filter((a) => a.status === "SUBMITTED" && now - new Date(a.createdAt).getTime() > 2 * DAY).length;
  const positions = useMemo(() => [...new Set(items.map((a) => a.position))].sort(), [items]);
  const communities = useMemo(() => [...new Set(items.map((a) => a.communityName))].sort(), [items]);
  const visible = items.filter((a) =>
    a.status === TABS.find((x) => x.key === tab)!.status &&
    (filterPosition === "all" || a.position === filterPosition) &&
    (filterCommunity === "all" || a.communityName === filterCommunity),
  );

  async function decide(id: string, decision: "APPROVE" | "REJECT") {
    if (busy) return;
    if (decision === "REJECT" && !window.confirm(t("confirmReject"))) return;
    setBusy(true); setActionError("");
    try {
      const res = await fetch(`/api/coordinator/applications/${id}/decision-session`, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) { setActionError(t("decisionFailed")); return; }
      await mutate();
    } catch { setActionError(t("decisionFailed")); }
    finally { setBusy(false); }
  }

  async function signInAuthority(event: React.FormEvent) {
    event.preventDefault();
    setLoginBusy(true); setLoginError("");
    const result = await signIn("authority", { email, password, redirect: false });
    setLoginBusy(false);
    if (result?.error) { setLoginError(t("loginFailed")); return; }
    await mutate();
  }

  if (isLoading && !data) {
    return <main className="authority-page"><p role="status" className="authority-empty">{t("loading")}</p></main>;
  }

  if (!data) {
    return (
      <main className="authority-page">
        <div className="authority-login">
          <FlowBack fallback="/" />
          <h1>{t("title")}</h1>
          <p>{t("loginHint")}</p>
          <form onSubmit={signInAuthority} className="auth-card">
            <label className="auth-label" htmlFor="authority-email">{t("email")}</label>
            <input id="authority-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <label className="auth-label" htmlFor="authority-password">{t("password")}</label>
            <input id="authority-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            {loginError ? <p role="alert" className="authority-error">{loginError}</p> : null}
            <button type="submit" className="auth-submit" disabled={loginBusy}>{loginBusy ? t("signingIn") : t("signIn")}</button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="authority-page">
      <header className="authority-header">
        <FlowBack fallback="/" />
        <div>
          <h1>{t("title")}</h1>
          <p>{t("subtitle")}</p>
        </div>
        <button type="button" className="authority-logout" onClick={() => void signOut({ callbackUrl: "/otoritas" })}>{t("signOut")}</button>
      </header>

      <div className="authority-tabs" role="tablist" aria-label={t("title")}>
        {TABS.map((x) => (
          <button key={x.key} type="button" role="tab" aria-selected={tab === x.key}
            className={`authority-tab${tab === x.key ? " active" : ""}`} onClick={() => { setTab(x.key); setOpenId(null); }}>
            {t(x.key)} ({counts[x.key]})
          </button>
        ))}
      </div>

      <div className="authority-summary" role="status">
        <span><strong>{counts.menunggu}</strong> {t("pendingShort")}</span>
        <span><strong>{counts.disetujui}</strong> {t("approvedShort")}</span>
        <span><strong>{counts.ditolak}</strong> {t("rejectedShort")}</span>
        {stale > 0 ? <span className="stale">{stale} {t("stale")}</span> : null}
      </div>

      <div className="authority-filters">
        <label>
          <span>{t("position")}</span>
          <select value={filterPosition} onChange={(e) => setFilterPosition(e.target.value)}>
            <option value="all">{t("all")}</option>
            {positions.map((p) => <option key={p} value={p}>{POSITION_LABEL[p] ?? p}</option>)}
          </select>
        </label>
        <label>
          <span>{t("community")}</span>
          <select value={filterCommunity} onChange={(e) => setFilterCommunity(e.target.value)}>
            <option value="all">{t("all")}</option>
            {communities.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
      </div>

      {actionError ? <p role="alert" className="authority-error">{actionError}</p> : null}
      {error ? <p role="alert" className="authority-error">{t("failed")}</p> : null}
      {isLoading ? <p role="status" className="authority-empty">{t("loading")}</p> : null}
      {!isLoading && visible.length === 0 ? <p className="authority-empty">{t("empty")}</p> : null}

      <ul className="authority-list">
        {visible.map((a) => (
          <li key={a.id} className="authority-card">
            <button type="button" className="authority-row" aria-expanded={openId === a.id}
              onClick={() => setOpenId(openId === a.id ? null : a.id)}>
              <span>
                <strong>{a.fullName}</strong>
                <span>{POSITION_LABEL[a.position] ?? a.position} · {a.communityName}</span>
              </span>
              <span className="authority-date">{new Date(a.createdAt).toLocaleDateString()}</span>
            </button>
            {openId === a.id ? (
              <div className="authority-detail">
                {a.files.length === 0 ? <p className="authority-empty">{t("noFiles")}</p> : (
                  <ul>{a.files.map((f) => {
                    const url = `/api/coordinator/applications/${a.id}/files/${f.id}`;
                    return (
                      <li key={f.id}>
                        <button type="button" className="authority-file" onClick={() => setPreviewFile({ url, mime: f.mimeType, name: f.fileName })}>
                          {f.mimeType === "application/pdf" ? "PDF" : "JPG"} · {f.fileName} · {Math.round(f.byteSize / 1024)} KB
                        </button>
                      </li>
                    );
                  })}</ul>
                )}
                {a.status === "SUBMITTED" ? (
                  <div className="authority-actions">
                    <button type="button" className="authority-action approve" disabled={busy} onClick={() => void decide(a.id, "APPROVE")}>{t("approve")}</button>
                    <button type="button" className="authority-action reject" disabled={busy} onClick={() => void decide(a.id, "REJECT")}>{t("reject")}</button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      {previewFile ? (
        <div className="authority-preview" role="dialog" aria-label={previewFile.name}>
          <div className="authority-preview-head">
            <strong>{previewFile.name}</strong>
            <div>
              <a href={previewFile.url} target="_blank" rel="noreferrer">{t("openFile")}</a>
              <button type="button" onClick={() => setPreviewFile(null)} aria-label={t("close")}>×</button>
            </div>
          </div>
          {previewFile.mime === "application/pdf" ? (
            <iframe src={previewFile.url} title={previewFile.name} />
          ) : (
            // Blob URL is local; a plain img is correct here.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewFile.url} alt={previewFile.name} />
          )}
        </div>
      ) : null}
    </main>
  );
}
