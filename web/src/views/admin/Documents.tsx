import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Upload, BadgeCheck, XCircle, RotateCcw, Trash2, ExternalLink, AlertTriangle, Loader2 } from "lucide-react";
import {
  adminGetDocuments, adminReviewDocument, adminDeleteDocument, adminUploadDocument, adminGetUsers,
  documentObjectUrl, openDocumentFile, fileToBase64, UserDocument, DOCUMENT_TYPES,
} from "../../lib/api";
import {
  PageHeader, Button, StatusPill, Pill, Tabs, Spinner, EmptyState, Drawer, Modal, Field, inputClass,
  SearchInput, ErrorBanner, useAdminUi, errMsg, Card, fmtDate, fmtDay, timeAgo, Toggle,
} from "../../components/admin/ui";

type Filter = "pending" | "approved" | "rejected" | "expiring" | "all";
const SOON_MS = 30 * 864e5;

function expiryInfo(d: UserDocument): { label: string; tone: "red" | "amber" | null } {
  if (!d.expiryDate) return { label: "—", tone: null };
  const ms = new Date(d.expiryDate).getTime() - Date.now();
  if (ms < 0) return { label: `Expired ${fmtDay(d.expiryDate)}`, tone: "red" };
  if (ms < SOON_MS) return { label: `Expires ${fmtDay(d.expiryDate)}`, tone: "amber" };
  return { label: fmtDay(d.expiryDate), tone: null };
}

export default function AdminDocumentsPage() {
  const [filter, setFilter] = useState<Filter>("pending");
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data: docs = [], isLoading, error } = useQuery({ queryKey: ["admin-documents"], queryFn: () => adminGetDocuments() });

  const counts = useMemo(() => ({
    pending: docs.filter((d) => d.verificationStatus === "pending").length,
    approved: docs.filter((d) => d.verificationStatus === "approved").length,
    rejected: docs.filter((d) => d.verificationStatus === "rejected").length,
    expiring: docs.filter((d) => d.verificationStatus === "approved" && d.expiryDate && new Date(d.expiryDate).getTime() - Date.now() < SOON_MS).length,
    all: docs.length,
  }), [docs]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      if (filter === "expiring") {
        if (!(d.verificationStatus === "approved" && d.expiryDate && new Date(d.expiryDate).getTime() - Date.now() < SOON_MS)) return false;
      } else if (filter !== "all" && d.verificationStatus !== filter) return false;
      if (type && d.documentType !== type) return false;
      return !q || [d.userName, d.userEmail, d.fileName].some((f) => f?.toLowerCase().includes(q));
    });
  }, [docs, filter, type, search]);

  const open = docs.find((d) => d.id === openId) ?? null;

  return (
    <div>
      <PageHeader
        title="Documents"
        subtitle="Verify driver's licenses, insurance and vehicle paperwork."
        actions={<Button variant="primary" icon={Upload} onClick={() => setUploading(true)}>Upload for a user</Button>}
      />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Tabs<Filter> value={filter} onChange={setFilter} options={[
          { value: "pending", label: "Needs review", count: counts.pending },
          { value: "expiring", label: "Expiring / expired", count: counts.expiring },
          { value: "approved", label: "Approved", count: counts.approved },
          { value: "rejected", label: "Rejected", count: counts.rejected },
          { value: "all", label: "All", count: counts.all },
        ]} />
        <select value={type} onChange={(e) => setType(e.target.value)} className={`${inputClass} w-48`} aria-label="Filter by document type">
          <option value="">All document types</option>
          {Object.entries(DOCUMENT_TYPES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, email, file…" className="min-w-[220px] flex-1" />
      </div>

      <Card className="mt-4 overflow-hidden">
        {error ? <div className="p-4"><ErrorBanner error={error} /></div>
          : isLoading ? <Spinner />
          : shown.length === 0 ? (
            <EmptyState icon={FileText} title={filter === "pending" ? "No documents waiting for review" : "No documents match"}
              body={docs.length ? "Try another filter." : "Documents appear here when users upload them from their profile, or when you upload one for them."} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead>
                  <tr className="border-b border-white/10 bg-white/[0.03] text-left text-xs uppercase tracking-wide text-slate-400">
                    <th className="px-4 py-3 font-semibold">User</th>
                    <th className="px-4 py-3 font-semibold">Document</th>
                    <th className="px-4 py-3 font-semibold">Submitted</th>
                    <th className="px-4 py-3 font-semibold">Expiry</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold" />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((d) => {
                    const exp = expiryInfo(d);
                    return (
                      <tr key={d.id} onClick={() => setOpenId(d.id)} className="cursor-pointer border-b border-white/[0.05] last:border-0 hover:bg-white/[0.03]">
                        <td className="px-4 py-3"><div className="font-medium text-white">{d.userName}</div><div className="text-xs text-slate-500">{d.userEmail}</div></td>
                        <td className="px-4 py-3">
                          <div className="text-slate-200">{DOCUMENT_TYPES[d.documentType] ?? d.documentType.replace(/_/g, " ")}</div>
                          <div className="max-w-[200px] truncate text-xs text-slate-500">{d.hasFile ? d.fileName : "No file attached"}</div>
                        </td>
                        <td className="px-4 py-3 text-slate-400">{timeAgo(d.submittedAt ?? d.createdAt)}</td>
                        <td className={`px-4 py-3 ${exp.tone === "red" ? "text-red-300" : exp.tone === "amber" ? "text-amber-300" : "text-slate-400"}`}>{exp.label}</td>
                        <td className="px-4 py-3"><StatusPill status={d.verificationStatus} /></td>
                        <td className="px-4 py-3 text-right"><Button size="sm" variant={d.verificationStatus === "pending" ? "primary" : "secondary"}>{d.verificationStatus === "pending" ? "Review" : "Open"}</Button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
      </Card>

      {open && <DocumentDrawer doc={open} onClose={() => setOpenId(null)} />}
      {uploading && <UploadModal onClose={() => setUploading(false)} />}
    </div>
  );
}

function useRefreshDocs() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["admin-documents"] });
    qc.invalidateQueries({ queryKey: ["admin-overview"] });
    qc.invalidateQueries({ queryKey: ["admin-verifications"] });
  };
}

function DocumentDrawer({ doc, onClose }: { doc: UserDocument; onClose: () => void }) {
  const refresh = useRefreshDocs();
  const { toast, confirm } = useAdminUi();
  const [preview, setPreview] = useState<string | null>(null);
  const [previewErr, setPreviewErr] = useState("");
  const [notes, setNotes] = useState(doc.reviewNotes ?? "");
  const [expiry, setExpiry] = useState(doc.expiryDate ? doc.expiryDate.slice(0, 10) : "");
  const [rejecting, setRejecting] = useState(false);

  useEffect(() => {
    if (!doc.hasFile) return;
    let url: string | null = null;
    documentObjectUrl(doc.id).then((u) => { url = u; setPreview(u); }).catch((e) => setPreviewErr(errMsg(e)));
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [doc.id, doc.hasFile]);

  const review = useMutation({
    mutationFn: (status?: "approved" | "rejected" | "pending") => adminReviewDocument(doc.id, {
      ...(status ? { verificationStatus: status } : {}), reviewNotes: notes, expiryDate: expiry || null,
    }),
    onSuccess: (_r, status) => {
      refresh();
      toast(status === "approved" ? "Document approved — user notified" : status === "rejected" ? "Document rejected — user notified" : status === "pending" ? "Moved back to review" : "Saved");
      if (status) onClose();
    },
    onError: (e) => toast(errMsg(e), "error"),
  });

  const del = useMutation({
    mutationFn: () => adminDeleteDocument(doc.id),
    onSuccess: () => { refresh(); toast("Document deleted"); onClose(); },
    onError: (e) => toast(errMsg(e), "error"),
  });

  const label = DOCUMENT_TYPES[doc.documentType] ?? doc.documentType;
  const isPdf = doc.mimeType === "application/pdf";
  const exp = expiryInfo(doc);

  return (
    <Drawer
      title={`${label} — ${doc.userName}`}
      subtitle={<span className="inline-flex items-center gap-2"><StatusPill status={doc.verificationStatus} /> {doc.userEmail}</span>}
      onClose={onClose}
      footer={rejecting ? (<>
        <Button onClick={() => setRejecting(false)}>Back</Button>
        <Button variant="danger" icon={XCircle} loading={review.isPending} disabled={!notes.trim()} onClick={() => review.mutate("rejected")}>Reject and notify user</Button>
      </>) : (<>
        <Button variant="ghost" icon={Trash2} className="mr-auto hover:text-red-300" onClick={async () => {
          if (await confirm({ title: "Delete this document?", body: "The file is removed permanently. The user will need to upload it again.", confirmLabel: "Delete", danger: true })) del.mutate();
        }}>Delete</Button>
        {doc.verificationStatus !== "pending" && <Button icon={RotateCcw} onClick={() => review.mutate("pending")} loading={review.isPending && review.variables === "pending"}>Reopen</Button>}
        {doc.verificationStatus !== "rejected" && <Button variant="danger" icon={XCircle} onClick={() => setRejecting(true)}>Reject</Button>}
        {doc.verificationStatus !== "approved" && <Button variant="success" icon={BadgeCheck} loading={review.isPending && review.variables === "approved"} onClick={() => review.mutate("approved")}>Approve</Button>}
      </>)}
    >
      <div className="space-y-5">
        <div className="overflow-hidden rounded-xl border border-white/10 bg-black/40">
          {!doc.hasFile ? (
            <div className="flex items-center gap-2 p-6 text-sm text-amber-200"><AlertTriangle className="h-4 w-4" />No file attached to this record.</div>
          ) : previewErr ? (
            <div className="p-6"><ErrorBanner error={previewErr} /></div>
          ) : !preview ? (
            <div className="flex h-64 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-slate-500" /></div>
          ) : isPdf ? (
            <iframe src={preview} title={label} className="h-[420px] w-full bg-white" />
          ) : (
            <img src={preview} alt={label} className="max-h-[420px] w-full object-contain" />
          )}
        </div>
        {doc.hasFile && (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="truncate">{doc.fileName}</span>
            <button onClick={() => openDocumentFile(doc.id).catch((e) => toast(errMsg(e), "error"))} className="inline-flex items-center gap-1 text-brand-cyan hover:underline">
              Open full size <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        )}

        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div><dt className="text-xs text-slate-500">Submitted</dt><dd className="text-slate-200">{fmtDate(doc.submittedAt ?? doc.createdAt, true)}</dd></div>
          <div><dt className="text-xs text-slate-500">Reviewed</dt><dd className="text-slate-200">{doc.reviewedAt ? `${fmtDate(doc.reviewedAt)}${doc.reviewerName ? ` by ${doc.reviewerName}` : ""}` : "—"}</dd></div>
          <div><dt className="text-xs text-slate-500">Expiry</dt><dd className={exp.tone === "red" ? "text-red-300" : exp.tone === "amber" ? "text-amber-300" : "text-slate-200"}>{exp.label}</dd></div>
        </dl>

        <Field label="Expiry date" hint="Approved documents are flagged 30 days before they expire.">
          <div className="flex gap-2">
            <input type="date" className={inputClass} value={expiry} onChange={(e) => setExpiry(e.target.value)} />
            <Button onClick={() => review.mutate(undefined)} loading={review.isPending && review.variables === undefined}>Save</Button>
          </div>
        </Field>

        <Field label={rejecting ? "Reason shown to the user *" : "Notes"} hint={rejecting ? "Be specific so they can fix it on the next upload." : "Shown to the user if you reject the document."}>
          <textarea rows={3} className={`${inputClass} resize-none`} value={notes} onChange={(e) => setNotes(e.target.value)}
            placeholder={rejecting ? "e.g. The photo is blurry — the license number isn't readable." : ""} />
        </Field>
        {rejecting && (
          <div className="flex flex-wrap gap-1.5">
            {["Image is blurry or cut off", "Document is expired", "Name doesn't match the account", "Wrong document type"].map((t) => (
              <button key={t} onClick={() => setNotes(t)} className="rounded-full bg-white/5 px-3 py-1 text-xs text-slate-300 hover:bg-white/10">{t}</button>
            ))}
          </div>
        )}
      </div>
    </Drawer>
  );
}

function UploadModal({ onClose }: { onClose: () => void }) {
  const refresh = useRefreshDocs();
  const { toast } = useAdminUi();
  const [userId, setUserId] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [documentType, setDocumentType] = useState("drivers_license");
  const [file, setFile] = useState<File | null>(null);
  const [expiryDate, setExpiryDate] = useState("");
  const [approve, setApprove] = useState(true);
  const [error, setError] = useState("");

  const { data: users = [] } = useQuery({ queryKey: ["admin-users"], queryFn: adminGetUsers });
  const matches = users.filter((u) => !userQuery || `${u.name} ${u.email}`.toLowerCase().includes(userQuery.toLowerCase())).slice(0, 50);

  const upload = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Choose a file");
      if (file.size > 10 * 1024 * 1024) throw new Error("Files must be under 10 MB");
      return adminUploadDocument({
        userId, documentType, documentData: await fileToBase64(file), fileName: file.name, mimeType: file.type,
        expiryDate: expiryDate || undefined, approve,
      });
    },
    onSuccess: () => { refresh(); toast("Document uploaded"); onClose(); },
    onError: (e) => setError(errMsg(e)),
  });

  return (
    <Modal title="Upload a document for a user" onClose={onClose} size="lg" footer={<>
      <Button onClick={onClose}>Cancel</Button>
      <Button variant="primary" icon={Upload} loading={upload.isPending} disabled={!userId || !file} onClick={() => { setError(""); upload.mutate(); }}>Upload</Button>
    </>}>
      <div className="space-y-4">
        {error && <ErrorBanner error={error} />}
        <Field label="User *">
          <input className={`${inputClass} mb-2`} placeholder="Filter by name or email…" value={userQuery} onChange={(e) => setUserQuery(e.target.value)} />
          <select className={inputClass} value={userId} onChange={(e) => setUserId(e.target.value)} size={Math.min(6, Math.max(2, matches.length))}>
            {matches.map((u) => <option key={u.id} value={u.id}>{u.name} — {u.email}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Document type *">
            <select className={inputClass} value={documentType} onChange={(e) => setDocumentType(e.target.value)}>
              {Object.entries(DOCUMENT_TYPES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </Field>
          <Field label="Expiry date"><input type="date" className={inputClass} value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} /></Field>
        </div>
        <Field label="File *" hint="PDF, JPG, PNG or WEBP — up to 10 MB">
          <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-white/15" />
        </Field>
        <div className="flex items-center justify-between rounded-xl border border-white/10 p-3">
          <div><div className="text-sm font-semibold">Mark as approved</div><div className="text-xs text-slate-500">Use when you've already checked the original.</div></div>
          <Toggle checked={approve} onChange={setApprove} label="Mark as approved" />
        </div>
        {approve && <Pill tone="green" icon={BadgeCheck}>Will be recorded as approved by you</Pill>}
      </div>
    </Modal>
  );
}
