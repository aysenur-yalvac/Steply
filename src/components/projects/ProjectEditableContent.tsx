"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Pencil,
  Check,
  X,
  Calendar,
  UserPlus,
  Search,
  Loader2,
  Users,
  Github,
  CheckCircle,
  Clock,
  Save,
  Lock,
  Globe,
  Link as LinkIcon, Key, Copy, Check as CheckIcon } from "lucide-react";
import { LogOut, AlertTriangle } from "lucide-react";
import { updateProjectDetails, searchProfilesAction, toggleProjectPrivacyAction, addProjectMemberAction, removeProjectMemberAction , generateProjectInviteAction } from "@/app/dashboard/actions";
import toast from "react-hot-toast";
import { Avatar } from "@/components/ui/avatar";

// ── Types ─────────────────────────────────────────────────────────────────────
type Member = { id: string; full_name: string; avatar_url?: string | null; role?: string | null; status?: string | null };

interface Props {
  project: {
    id: string;
    title: string;
    cleanedDescription: string;
    start_date?: string | null;
    end_date?: string | null;
    student_id?: string;
    github_link?: string | null;
    created_at?: string | null;
    profiles?: { full_name: string; avatar_url?: string | null } | null;
    is_private?: boolean;
    invite_code?: string;
    invite_token?: string;
  };
  initialTeamMembers: Member[];
  currentUserId: string;
  isCompleted: boolean;
  isCollaborator?: boolean;
}

// ── MemberRow ─────────────────────────────────────────────────────────────────
function MemberRow({
  member,
  roleLabel,
  roleColor,
  isPending = false,
  onRemove,
  onLeave,
}: {
  member: { id: string; full_name: string; avatar_url?: string | null; status?: string | null } | Member;
  roleLabel: string;
  roleColor?: string;
  isPending?: boolean;
  onRemove?: () => void;
  onLeave?: () => void;
}) {
  return (
    <div className="flex items-center gap-3 px-2 py-2 hover:bg-slate-50/50 dark:hover:bg-zinc-800/50 rounded-xl transition-colors group flex-wrap sm:flex-nowrap">
      <Avatar src={member.avatar_url} name={member.full_name} size="sm" />
      <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{member.full_name}</p>
          {isPending && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60 shrink-0">
              <Clock className="w-2.5 h-2.5" /> Bekleniyor...
            </span>
          )}
        </div>
        {!isPending && (
          <p className={`text-xs font-medium shrink-0 ${roleColor ?? "text-slate-400 dark:text-zinc-500"}`}>{roleLabel}</p>
        )}
      </div>
      {onLeave && (
        <button
          onClick={onLeave}
          title="Projeden Ayrıl"
          className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 px-3 py-1.5 rounded-lg text-xs font-medium border border-rose-200/60 dark:border-rose-900/50 transition-colors flex items-center gap-1.5 ml-2 shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" /> Ayrıl
        </button>
      )}
      {onRemove && (
        isPending ? (
          <button
            type="button"
            onClick={onRemove}
            title="Daveti İptal Et"
            className="text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 px-2.5 py-1 rounded-lg border border-rose-200/70 dark:border-rose-900/50 transition-colors shrink-0"
          >
            Daveti İptal Et
          </button>
        ) : (
          <button
            type="button"
            onClick={onRemove}
            title="Kaldır"
            className="p-1 text-slate-300 hover:text-red-400 transition-colors rounded-lg ml-2 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )
      )}
    </div>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function ProjectEditableContent({
  project,
  initialTeamMembers,
  currentUserId,
  isCompleted,
  isCollaborator = false,
}: Props) {
  const isOwner = currentUserId === project.student_id;
  // Collaborators can edit project details (title, description, dates) but not
  // privacy settings or team membership — those remain owner-only.
  const canEdit = isOwner || isCollaborator;
  const router = useRouter();

  // Privacy state
  const [isPrivate,        setIsPrivate]        = useState(project.is_private ?? false);
  const [isPrivacyPending, setIsPrivacyPending] = useState(false);

  // Editable field state
  const [title,       setTitle]       = useState(project.title);
  const [description, setDescription] = useState(project.cleanedDescription);
  const [startDate,   setStartDate]   = useState(project.start_date ?? "");
  const [endDate,     setEndDate]     = useState(project.end_date ?? "");

  // Edit mode
  const [editingTitle, setEditingTitle] = useState(false);
  const [editingDesc,  setEditingDesc]  = useState(false);

  // Refs to programmatically open the native date pickers
  

  // ── Team state ────────────────────────────────────────────────────────────
  // teamMembers: the confirmed list that will be saved
  // selectedMember: the candidate picked from search, not yet confirmed
  const [teamMembers,    setTeamMembers]    = useState<Member[]>(initialTeamMembers);
  const [showMemberPanel, setShowMemberPanel] = useState(false);
  const isLeavingRef = useRef(false);

  // Sync teamMembers and project fields automatically when server props refresh via RealtimeSyncProvider
  useEffect(() => {
    if (isLeavingRef.current || (typeof window !== "undefined" && (window as any).__isLeavingProject)) return;
    setTeamMembers(initialTeamMembers);
  }, [initialTeamMembers]);

  useEffect(() => {
    if (isLeavingRef.current || (typeof window !== "undefined" && (window as any).__isLeavingProject)) return;
    if (!editingTitle) setTitle(project.title);
    if (!editingDesc) setDescription(project.cleanedDescription);
    setStartDate(project.start_date ?? "");
    setEndDate(project.end_date ?? "");
    setIsPrivate(project.is_private ?? false);
  }, [
    project.title,
    project.cleanedDescription,
    project.start_date,
    project.end_date,
    project.is_private,
    editingTitle,
    editingDesc,
  ]);

  // Instant optimistic member status update when an invitee accepts/declines in Realtime
  useEffect(() => {
    function handleProjectMembersRealtime(e: Event) {
      if (isLeavingRef.current || (typeof window !== "undefined" && (window as any).__isLeavingProject)) return;
      const custom = e as CustomEvent<any>;
      const payload = custom.detail;
      if (!payload) return;
      const newRow = payload.new as any;
      const oldRow = payload.old as any;

      if (
        payload.eventType === "UPDATE" &&
        newRow &&
        newRow.project_id === project.id &&
        newRow.user_id
      ) {
        setTeamMembers((prev) =>
          prev.map((m) =>
            m.id === newRow.user_id
              ? { ...m, status: newRow.status || "accepted" }
              : m
          )
        );
      } else if (
        payload.eventType === "DELETE" &&
        oldRow &&
        (oldRow.project_id === project.id || !oldRow.project_id) &&
        oldRow.user_id
      ) {
        setTeamMembers((prev) => prev.filter((m) => m.id !== oldRow.user_id));
      }
    }

    window.addEventListener(
      "project_members_updated",
      handleProjectMembersRealtime
    );
    return () => {
      window.removeEventListener(
        "project_members_updated",
        handleProjectMembersRealtime
      );
    };
  }, [project.id]);
  const [memberQuery,     setMemberQuery]     = useState("");
  const [searchResults,   setSearchResults]   = useState<Member[]>([]);
  const [isSearching,     setIsSearching]     = useState(false);
  const [selectedMember,  setSelectedMember]  = useState<Member | null>(null);
  const [memberPending,   setMemberPending]   = useState(false);
  const [showLeaveModal,  setShowLeaveModal]  = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
    const [inviteTab, setInviteTab] = useState<'search' | 'link' | 'code'>('search');
    const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [generatedFallbackCode] = useState(() => 'STP-' + Math.random().toString(36).substring(2, 6).toUpperCase());
  const [inviteData, setInviteData] = useState({ code: project.invite_code || null, token: project.invite_token || null });
  const [isLoadingInvite, setIsLoadingInvite] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (isOwner && !project.invite_code && !inviteData.code && !isLoadingInvite) {
      setIsLoadingInvite(true);
      generateProjectInviteAction(project.id).then((res) => {
        if (!mounted) return;
        if ('success' in res && res.success) {
          setInviteData({ code: res.invite_code, token: res.invite_token });
        }
        setIsLoadingInvite(false);
      });
    }
    return () => { mounted = false; };
  }, [isOwner, project.id, project.invite_code, inviteData.code, isLoadingInvite]);
  
    
    const handleSimpleCopy = (e: React.MouseEvent, text: string, isLink: boolean) => {
      e.preventDefault();
      e.stopPropagation();
  
      const cleanText = text?.trim();
      if (!cleanText || cleanText === "KOD BULUNAMADI" || cleanText.includes("undefined")) {
        console.warn("Kopyalanacak geçerli kod bulunamadı:", text);
        return;
      }
  
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(cleanText);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = cleanText;
        textArea.style.position = "fixed";
        textArea.style.left = "-9999px";
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
      }
  
      if (isLink) {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
      } else {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
      }
    };
  
    const codeInputRef = useRef<HTMLInputElement>(null);
    const [codeCopied, setCodeCopied] = useState(false);

    const handleCopyCode = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (codeInputRef.current) {
        codeInputRef.current.select();
        codeInputRef.current.setSelectionRange(0, 99999);

        try {
          navigator.clipboard.writeText(codeInputRef.current.value);
        } catch (err) {
          document.execCommand('copy');
        }

        setCodeCopied(true);
        setTimeout(() => setCodeCopied(false), 2000);
      }
    };
  

  const [isPending, startTransition] = useTransition();

  // Dirty state — field changes OR member list changes
  const fieldsDirty =
    title       !== project.title ||
    description !== project.cleanedDescription ||
    startDate   !== (project.start_date ?? "") ||
    endDate     !== (project.end_date ?? "");

  const membersDirty =
    teamMembers.map((m) => m.id).sort().join(",") !==
    initialTeamMembers.map((m) => m.id).sort().join(",");

  const isDirty = fieldsDirty || membersDirty;

  // ── Save all ──────────────────────────────────────────────────────────────
  // Snapshot teamMembers into FormData synchronously before entering the transition.
  const saveAll = () => {
    const snapshot = teamMembers.map((m) => ({ id: m.id, full_name: m.full_name }));

    const fd = new FormData();
    fd.set("project_id",  project.id);
    fd.set("title",       title);
    fd.set("description", description);
    fd.set("start_date",  startDate);
    fd.set("end_date",    endDate);
    fd.set("team_members", JSON.stringify(snapshot));

    startTransition(async () => {
      try {
        const result = await updateProjectDetails(fd);
        if (result && "error" in result) {
          toast.error(result.error);
        } else {
          toast.success("Proje detayları kaydedildi!");
        }
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Kaydedilemedi");
      }
    });
  };

  // ── Privacy toggle ─────────────────────────────────────────────────────────
  const handlePrivacyToggle = async () => {
    const next = !isPrivate;
    setIsPrivate(next);
    setIsPrivacyPending(true);
    try {
      const result = await toggleProjectPrivacyAction(project.id, next);
      if (result && (result as any).columnMissing) {
        toast.error("Gizlilik özelliği için veritabanı güncellemesi gerekiyor. Yöneticinizle iletişime geçin.");
        setIsPrivate(!next);
      } else {
        toast.success(next ? "Proje artık özel." : "Proje artık herkese açık.");
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Gizlilik ayarı güncellenemedi.");
      setIsPrivate(!next);
    } finally {
      setIsPrivacyPending(false);
    }
  };

  // ── Member search ──────────────────────────────────────────────────────────
  const handleMemberSearch = async (q: string) => {
    setMemberQuery(q);
    if (q.length < 2) { setSearchResults([]); return; }
    setIsSearching(true);
    try {
      const results = await searchProfilesAction(q);
      // Filter out owner and already-confirmed members
      setSearchResults(
        results.filter(
          (r) => r.id !== project.student_id && !teamMembers.some((m) => m.id === r.id),
        ),
      );
    } finally {
      setIsSearching(false);
    }
  };

  // User clicked a search result — move to "pending selection" state
  const selectMember = (m: Member) => {
    setSelectedMember(m);
    setSearchResults([]);
    // Do NOT touch memberQuery here so the input doesn't re-fire onChange
  };

  // User clicked "Projeye Ekle" — persist immediately to DB then refresh
  const confirmAddMember = async () => {
    const toAdd = selectedMember;
    if (!toAdd || memberPending) return;

    const normalized: Member = {
      id:         toAdd.id,
      full_name:  toAdd.full_name,
      avatar_url: toAdd.avatar_url ?? null,
      role:       toAdd.role       ?? null,
      status:     "pending",
    };

    // Optimistic update
    setTeamMembers((prev) => [...prev, normalized]);
    setSelectedMember(null);
    setMemberQuery("");
    setSearchResults([]);

    setMemberPending(true);
    const result = await addProjectMemberAction(project.id, normalized.id);
    setMemberPending(false);

    if ("error" in result) {
      // Roll back optimistic update
      setTeamMembers((prev) => prev.filter((m) => m.id !== normalized.id));
      toast.error(`Üye eklenemedi: ${result.error}`);
    } else {
      toast.success(`${normalized.full_name} kullanıcısına proje daveti gönderildi!`);
      router.refresh();
    }
  };

  const handleLeaveProject = async () => {
    if (isLeavingRef.current || isLeaving) return;
    isLeavingRef.current = true;
    setIsLeaving(true);
    if (typeof window !== "undefined") {
      (window as any).__isLeavingProject = true;
      try {
        sessionStorage.setItem("left_project_id", project.id);
        // Clean any possible active or last project storage keys
        localStorage.removeItem("activeProjectId");
        localStorage.removeItem("lastProjectId");
        localStorage.removeItem("active_project_id");
        localStorage.removeItem("last_project_id");
        localStorage.removeItem(`project_read_${project.id}`);
        sessionStorage.removeItem("activeProjectId");
        sessionStorage.removeItem("lastProjectId");
        sessionStorage.removeItem("active_project_id");
        sessionStorage.removeItem("last_project_id");
      } catch {}
    }

    try {
      const result = await removeProjectMemberAction(project.id, currentUserId);
      if ("error" in result) {
        toast.error(`Ayrılma işlemi başarısız: ${result.error}`);
        isLeavingRef.current = false;
        setIsLeaving(false);
        if (typeof window !== "undefined") {
          (window as any).__isLeavingProject = false;
          try {
            sessionStorage.removeItem("left_project_id");
          } catch {}
        }
        setShowLeaveModal(false);
      } else {
        toast.success("Projeden başarıyla ayrıldınız");
        setShowLeaveModal(false);
        router.refresh();
        window.location.replace("/dashboard");
      }
    } catch (err: any) {
      toast.error(`Ayrılma işlemi başarısız: ${err?.message || "Bilinmeyen hata"}`);
      isLeavingRef.current = false;
      setIsLeaving(false);
      if (typeof window !== "undefined") {
        (window as any).__isLeavingProject = false;
        try {
          sessionStorage.removeItem("left_project_id");
        } catch {}
      }
      setShowLeaveModal(false);
    }
  };

  const removeMember = async (id: string) => {
    if (memberPending) return;
    // Optimistic update
    setTeamMembers((prev) => prev.filter((m) => m.id !== id));

    setMemberPending(true);
    const result = await removeProjectMemberAction(project.id, id);
    setMemberPending(false);

    if ("error" in result) {
      // Roll back
      const restored = initialTeamMembers.find((m) => m.id === id);
      if (restored) setTeamMembers((prev) => [...prev, restored]);
      toast.error(`Üye çıkarılamadı: ${result.error}`);
    } else {
      router.refresh();
    }
  };

  return (
    <>
      {/* ── About Project card ───────────────────────────────────────────── */}
      <div className="bg-white dark:bg-[#1a2234] dark:border dark:border-slate-700/60 dark:shadow-[0_12px_30px_rgba(0,0,0,0.7)] border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm">

        {/* Header: label + status badge */}
        <div className="flex justify-between items-center mb-5 gap-4">
          <h3 className="text-xl font-bold text-slate-800 dark:text-slate-200">Proje Hakkında</h3>
          {isCompleted ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-600 text-sm font-medium border border-emerald-500/20 shrink-0 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80">
              <CheckCircle className="w-4 h-4" /> Tamamlandı
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/10 text-amber-600 text-sm font-medium border border-amber-500/20 shrink-0 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80">
              <Clock className="w-4 h-4" /> Devam Ediyor
            </div>
          )}
        </div>

        {/* Editable project title (owner or collaborator) */}
        {canEdit && (
          <div className="mb-5">
            {editingTitle ? (
              <div className="flex items-center gap-2">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  autoFocus
                  className="flex-1 text-base font-semibold text-slate-800 dark:text-slate-200 bg-slate-50 border border-indigo-300 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  onKeyDown={(e) => {
                    if (e.key === "Enter")  setEditingTitle(false);
                    if (e.key === "Escape") { setTitle(project.title); setEditingTitle(false); }
                  }}
                />
                <button
                  onClick={() => setEditingTitle(false)}
                  className="p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                  title="Uygula"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  onClick={() => { setTitle(project.title); setEditingTitle(false); }}
                  className="p-1.5 text-slate-400 hover:bg-slate-50 rounded-lg transition-colors"
                  title="İptal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="group flex items-center gap-2">
                <span className="text-base font-semibold text-slate-600 dark:text-slate-300 truncate">{title}</span>
                <button
                  onClick={() => setEditingTitle(true)}
                  title="Başlığı düzenle"
                  className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-indigo-500 rounded-lg transition-all"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Editable description */}
        <div className="mb-8">
          {canEdit && editingDesc ? (
            <div className="flex flex-col gap-2">
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={5}
                autoFocus
                className="w-full px-4 py-3 bg-slate-50 border border-indigo-300 rounded-xl text-slate-600 dark:bg-slate-800 dark:border dark:border-slate-700/80 dark:text-slate-200 dark:bg-slate-800 dark:border dark:border-slate-700/80 dark:text-slate-200 dark:text-slate-300 leading-relaxed focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => { setDescription(project.cleanedDescription); setEditingDesc(false); }}
                  className="px-3 py-1.5 text-sm text-slate-500 dark:text-slate-400 hover:bg-slate-50 rounded-lg transition-colors"
                >
                  İptal
                </button>
                <button
                  onClick={() => setEditingDesc(false)}
                  className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:border dark:border-slate-700/80 dark:text-slate-200 rounded-lg hover:bg-slate-200 transition-colors"
                >
                  <Check className="w-3.5 h-3.5" /> Uygula
                </button>
              </div>
            </div>
          ) : (
            <div
              className={`relative group ${canEdit ? "cursor-pointer" : ""}`}
              onClick={() => canEdit && setEditingDesc(true)}
            >
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap pr-14">
                {description || "Bu proje için henüz bir açıklama girilmedi."}
              </p>
              {canEdit && (
                <span className="absolute top-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none flex items-center gap-1 text-xs text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-200">
                  <Pencil className="w-3 h-3" /> Düzenle
                </span>
              )}
            </div>
          )}
        </div>

        {/* Dates + GitHub row */}
        <div className="flex flex-wrap items-center gap-y-3 gap-x-6 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-800">
          {project.github_link && (
            <a
              href={project.github_link}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 text-dusty-rose hover:text-rose-600 transition-colors font-bold text-sm"
            >
              <Github className="w-4 h-4 shrink-0" /> GitHub Deposu
            </a>
          )}
          {/* Start date */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
              <Calendar className="w-4 h-4 text-slate-400" /> Başlangıç:
            </span>
            <span className="text-sm text-slate-600 dark:text-slate-300 font-medium">
              {project.start_date || project.created_at ? new Date((project.start_date || project.created_at) as string).toLocaleDateString("tr-TR") : "Belirtilmedi"}
            </span>
          </div>

          {/* End date */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
              <Calendar className="w-4 h-4 text-slate-400" /> Bitiş:
            </span>
            <span className="text-sm font-medium">
              {project.end_date 
                ? <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{new Date(project.end_date).toLocaleDateString("tr-TR")}</span>
                : <span className="text-violet-600 dark:text-violet-300 font-bold bg-violet-50 dark:bg-violet-950/70 border border-violet-200 dark:border-violet-800/60 px-2.5 py-0.5 rounded-full text-[11px] uppercase tracking-wider inline-flex items-center">Devam Ediyor</span>
              }
            </span>
          </div>
        </div>

        {/* ── Privacy Toggle (owner only) ──────────────────────────────────── */}
        {isOwner && (
          <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {isPrivate ? (
                  <Lock className="w-4 h-4 text-[#7C3AFF]" />
                ) : (
                  <Globe className="w-4 h-4 text-emerald-500" />
                )}
                <div>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    {isPrivate ? "Özel Proje" : "Herkese Açık Proje"}
                  </p>
                  <p className="text-xs text-slate-400">
                    {isPrivate
                      ? "Bu projeyi yalnızca öğretmenler ve siz görebilirsiniz."
                      : "Bağlantıya sahip herkes bu projeyi görebilir."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handlePrivacyToggle}
                disabled={isPrivacyPending}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none disabled:opacity-50 ${
                  isPrivate ? "bg-[#7C3AFF]" : "bg-slate-200"
                }`}
                title={isPrivate ? "Herkese Açık Yap" : "Özel Yap"}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    isPrivate ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>
        )}

        {/* ── Save Project Details button (owner or collaborator) ──────────── */}
        {canEdit && (
          <div className="mt-6 pt-5 border-t border-slate-100">
            <button
              onClick={saveAll}
              disabled={isPending || !isDirty}
              className={`w-full flex items-center justify-center gap-2.5 py-3.5 rounded-2xl font-bold text-sm transition-all active:scale-[.98] ${
                isDirty
                  ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow-[0_8px_24px_-6px_rgba(79,70,229,0.45)]"
                  : "bg-slate-100 text-slate-400 cursor-not-allowed"
              }`}
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Kaydediliyor...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {isDirty ? "Değişiklikleri Kaydet" : "Kaydedilmemiş değişiklik yok"}
                </>
              )}
            </button>
          </div>
        )}
      </div>

      {/* ── Ekip Üyeleri card ────────────────────────────────────────────── */}
      <div className="bg-white dark:bg-[#1a2234] dark:border dark:border-slate-700/60 dark:shadow-[0_12px_30px_rgba(0,0,0,0.7)] _12px_30px_rgba(0,0,0,0.7)]/80 backdrop-blur-sm border border-slate-200 rounded-3xl p-6 md:p-8 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
            <Users className="w-4 h-4 text-indigo-500" /> Ekip Üyeleri
          </h3>
          {isOwner && (
            <button
              type="button"
              onClick={() => setShowMemberPanel((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-600 border border-indigo-200 hover:bg-indigo-100 transition-colors dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80"
            >
              <UserPlus className="w-3.5 h-3.5" /> Üye Ekle
            </button>
          )}
        </div>

        {/* ── Confirmed member list — always maps over teamMembers state ── */}
        <div className="flex flex-col gap-1">
          <MemberRow
            member={{
              id: project.student_id ?? "",
              full_name: project.profiles?.full_name || "Proje Sahibi",
              avatar_url: project.profiles?.avatar_url,
            }}
            roleLabel="Proje Sahibi"
            roleColor="text-[#7C3AFF] font-bold uppercase tracking-wide text-[11px]"
          />
          {teamMembers.map((m) => (
            <MemberRow
              key={m.id}
              member={m}
              isPending={m.status === "pending"}
              roleLabel={m.role === "teacher" ? "Öğretmen" : m.role === "student" ? "Öğrenci" : m.role === "admin" ? "Yönetici" : "Üye"}
              onRemove={isOwner && m.id !== currentUserId ? () => removeMember(m.id) : undefined}
              onLeave={!isOwner && m.id === currentUserId && m.status !== "pending" ? () => setShowLeaveModal(true) : undefined}
            />
          ))}
        </div>

        {/* ── Search / add panel (owner only) ─────────────────────────────── */}
        {showMemberPanel && isOwner && (
            <div className="mt-4 p-4 bg-slate-50 dark:bg-[#1a2234] rounded-2xl border border-slate-200 dark:border-slate-700/60 flex flex-col gap-3 shadow-[0_12px_30px_rgba(0,0,0,0.7)]">
              <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-900/50 rounded-xl">
                <button type="button" onClick={() => setInviteTab('search')} className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${inviteTab === 'search' ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-800 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}>Arama</button>
                <button type="button" onClick={() => setInviteTab('link')} className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${inviteTab === 'link' ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-800 dark:text-slate-100' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'}`}>Bağlantı</button>
                
              </div>

              {inviteTab === 'search' && (
                <>

            
                </>
              )}

              {inviteTab === 'link' && (() => {
  // İstemci tarafında Origin ve Token tespiti (7 gün geçerli bağlantı)
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

  // inviteData.token, project.invite_token veya fallback olarak project.id kullan
  const activeToken = inviteData.token || project?.invite_token || project?.id;
  const inviteExpiresAt = Date.now() + SEVEN_DAYS_MS;
  const inviteUrl = activeToken ? `${origin}/join/${activeToken}.${inviteExpiresAt}` : '';

  return (
    <div className="space-y-4 mt-4">
      <label className="text-xs font-medium text-slate-400">Proje Davet Bağlantısı</label>
      <div className="flex items-center gap-2">
        <input
          type="text"
          readOnly
          value={inviteUrl || "Bağlantı oluşturulamadı"}
          className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-200 select-all focus:outline-none"
        />
        <button
          type="button"
          disabled={!inviteUrl}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            if (inviteUrl) {
              navigator.clipboard.writeText(inviteUrl);
              toast.success("Bağlantı panoya kopyalandı!");
            }
          }}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
        >
          Kopyala
        </button>
      </div>
      <p className="text-xs text-slate-500">
        Bu bağlantıya sahip olan herkes projeye doğrudan katılabilir.
      </p>
    </div>
  );
})()}

              
{/* Step 1 — Search input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={memberQuery}
                onChange={(e) => {
                  const q = e.target.value;
                  setMemberQuery(q);
                  // Clear pending selection if user types again
                  if (selectedMember) setSelectedMember(null);
                  handleMemberSearch(q);
                }}
                placeholder="Ad ile ara... (öğrenci veya öğretmen)"
                className="w-full pl-9 pr-9 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
              />
              {isSearching && (
                <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 animate-spin" />
              )}
            </div>

            {/* Step 2 — Search results dropdown (hidden once someone is selected) */}
            {!selectedMember && searchResults.length > 0 && (() => {
              const teachers = searchResults.filter((r) => r.role === "teacher");
              const students = searchResults.filter((r) => r.role !== "teacher");
              const groups: { label: string; color: string; items: Member[] }[] = [];
              if (teachers.length > 0) groups.push({ label: "Öğretmenler", color: "text-[#7C3AFF]", items: teachers });
              if (students.length > 0) groups.push({ label: "Öğrenciler", color: "text-indigo-500", items: students });

              return (
                <div className="flex flex-col bg-white rounded-xl border border-slate-200 overflow-hidden">
                  {groups.map((group) => (
                    <div key={group.label}>
                      <p className={`px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-widest ${group.color} bg-slate-50 border-b border-slate-100`}>
                        {group.label}
                      </p>
                      {group.items.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => selectMember(r)}
                          className="flex items-center gap-3 px-3 py-2.5 hover:bg-indigo-50 text-left transition-colors group w-full"
                        >
                          <Avatar src={r.avatar_url} name={r.full_name} size="sm" />
                          <span className="text-sm text-slate-700 font-medium flex-1 group-hover:text-indigo-700">
                            {r.full_name}
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                            r.role === "teacher"
                              ? "bg-[#7C3AFF]/10 text-[#7C3AFF] border-[#7C3AFF]/20"
                              : "bg-indigo-50 text-indigo-500 border-indigo-200"
                          }`}>
                            {r.role === "teacher" ? "Öğretmen" : "Öğrenci"}
                          </span>
                          <UserPlus className="w-3.5 h-3.5 text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              );
            })()}

            {!selectedMember && memberQuery.length >= 2 && !isSearching && searchResults.length === 0 && (
              <p className="text-xs text-slate-400 text-center">Kullanıcı bulunamadı.</p>
            )}

            {/* Step 3 — Pending selection preview + explicit confirm button */}
            {selectedMember && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3 px-3 py-2.5 bg-white border border-indigo-200 rounded-xl">
                  <Avatar src={selectedMember.avatar_url} name={selectedMember.full_name} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{selectedMember.full_name}</p>
                    <p className="text-xs text-indigo-400">Seçildi — onaylamak için aşağıya bas</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setSelectedMember(null); setMemberQuery(""); }}
                    className="p-1 text-slate-300 hover:text-slate-500 dark:text-slate-400 transition-colors rounded-lg"
                    title="İptal"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* THE confirmation button — persists immediately to DB */}
                <button
                  type="button"
                  onClick={confirmAddMember}
                  disabled={memberPending}
                  className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl font-bold text-sm bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm active:scale-[.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {memberPending
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : <Check className="w-4 h-4" />
                  }
                  {memberPending ? "Kaydediliyor..." : "Projeye Ekle"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Leave Project Modal */}
      {showLeaveModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 mb-3 text-rose-600 dark:text-rose-500">
              <div className="p-2 bg-rose-100 dark:bg-rose-500/20 rounded-full">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-slate-100 dark:text-white">Projeden Ayrıl</h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 dark:text-zinc-400 mb-6 leading-relaxed">
              Bu projeden ayrıldığınızda projedeki görevlere, dosyalara ve sohbet geçmişine erişiminizi kaybedeceksiniz. Emin misiniz?
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setShowLeaveModal(false)}
                disabled={isLeaving}
                className="px-4 py-2 text-sm font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:border dark:border-slate-700/80 dark:text-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300 rounded-xl transition-colors disabled:opacity-50"
              >
                İptal
              </button>
              <button
                onClick={handleLeaveProject}
                disabled={isLeaving}
                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-xl transition-colors shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isLeaving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {isLeaving ? "Ayrılıyor..." : "Evet, Ayrıl"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
