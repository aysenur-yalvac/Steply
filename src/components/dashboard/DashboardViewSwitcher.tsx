"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { Plus, SlidersHorizontal, CheckCircle, Clock, Minus, ExternalLink, X, UserPlus } from "lucide-react";
import { KanbanBoard } from "@/components/dashboard/KanbanBoard";
import ProjectCard from "@/app/dashboard/ProjectCard";
import { Users } from "lucide-react";
import { GooeySearchBar } from "@/components/ui/animated-search-bar";

// â”€â”€ Types â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
type Project = {
  id: string;
  student_id?: string;
  title: string;
  description: string;
  github_link?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  updated_at?: string | null;
  created_at?: string | null;
  priority?: string | null;
  platform?: string | null;
  progress_percentage: number;
  status?: string;
  tags?: string[];
  comment_count?: number;
  profiles?: { full_name: string; avatar_url?: string | null } | null;
};

type ViewMode = "kanban" | "list";

type Filters = {
  status: string[];
  priority: string[];
  tags: string[];
  studentSearch: string;
};

// â”€â”€ Filter constants â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const STATUS_OPTIONS  = ["To Do", "In Review", "Completed"] as const;
const PRIORITY_OPTIONS = ["Low", "Medium", "High"]          as const;

const STATUS_LABELS: Record<string, string> = {
  "To Do": "Yapılacak",
  "In Review": "İncelemede",
  "Completed": "Tamamlandı",
};

const PRIORITY_LABELS: Record<string, string> = {
  Low: "Düşük",
  Medium: "Orta",
  High: "Yüksek",
  Düşük: "Düşük",
  Orta: "Orta",
  Yüksek: "Yüksek",
};

const PRIORITY_CLASSES: Record<string, string> = {
  Low:    "bg-emerald-100 text-emerald-700 border-emerald-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80",
  Medium: "bg-orange-100 text-orange-700 border-orange-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80",
  High:   "bg-red-100 text-red-700 border-red-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80",
};
const PRIORITY_DOT: Record<string, string> = {
  Low:    "bg-emerald-500",
  Medium: "bg-orange-500",
  High:   "bg-red-500",
};

// â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function projectStatus(p: Project): string {
  if (p.status === 'completed') return "Completed";
  if (p.status === 'in_review' || p.status === 'in_progress') return "In Review";
  return "To Do";
}

// Mirror KanbanBoard's getPriority: column first, then [Priority: X] in description,
// then "Medium" as display default — so filter always matches the visible badge.
function getEffectivePriority(p: Project): string {
  if (p.priority?.trim()) return p.priority.trim();
  const match = (p.description ?? "").match(/\[Priority:\s*([^\]]+)\]/i);
  if (match) return match[1].trim();
  return "Medium";
}

function applyFilters(projects: Project[], filters: Filters): Project[] {
  const studentQ = filters.studentSearch.trim().toLowerCase();
  return projects.filter((p) => {
    if (filters.status.length > 0 && !filters.status.includes(projectStatus(p))) return false;
    if (filters.priority.length > 0 && !filters.priority.includes(getEffectivePriority(p))) return false;
    if (filters.tags.length > 0 && !filters.tags.some(t => (p.tags ?? []).includes(t))) return false;
    if (studentQ && !(p.profiles?.full_name ?? "").toLowerCase().includes(studentQ)) return false;
    return true;
  });
}

function cleanDescription(raw: string): string {
  return raw.replace(/\[.*?\]/g, "").trim();
}

// â”€â”€ Status badge â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
function StatusBadge({ progress }: { progress: number }) {
  if (progress === 100) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80">
        <CheckCircle className="w-3 h-3" /> Tamamlandı
      </span>
    );
  }
  if (progress > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80">
        <Clock className="w-3 h-3" /> İncelemede
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80">
      <Minus className="w-3 h-3" /> Yapılacak
    </span>
  );
}

// â”€â”€ Filter Dropdown â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const TAG_COLORS: Record<number, string> = {
  0: "bg-violet-100 text-violet-700 border-violet-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80",
  1: "bg-sky-100 text-sky-700 border-sky-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80",
  2: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80",
  3: "bg-amber-100 text-amber-700 border-amber-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80",
  4: "bg-rose-100 text-rose-700 border-rose-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80",
  5: "bg-indigo-100 text-indigo-700 border-indigo-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80",
  6: "bg-teal-100 text-teal-700 border-teal-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80",
  7: "bg-orange-100 text-orange-700 border-orange-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80",
};
function tagColor(tag: string): string {
  let h = 0;
  for (let i = 0; i < tag.length; i++) h = (h * 31 + tag.charCodeAt(i)) >>> 0;
  return TAG_COLORS[h % 8];
}

function FilterDropdown({
  filters,
  onToggle,
  onStudentSearch,
  onClear,
  allTags,
  isTeacher,
}: {
  filters: Filters;
  onToggle: (group: 'status' | 'priority' | 'tags', value: string) => void;
  onStudentSearch: (v: string) => void;
  onClear: () => void;
  allTags: string[];
  isTeacher: boolean;
}) {
  const total = filters.status.length + filters.priority.length + filters.tags.length
    + (filters.studentSearch.trim() ? 1 : 0);

  const statusMeta: Record<string, { icon: React.ReactNode; color: string }> = {
    "To Do":     { icon: <Minus className="w-3 h-3" />,       color: "text-slate-500 dark:text-slate-400"  },
    "In Review": { icon: <Clock className="w-3 h-3" />,       color: "text-blue-600"   },
    "Completed": { icon: <CheckCircle className="w-3 h-3" />, color: "text-emerald-600" },
  };

  return (
    <div className="w-full md:w-80 md:min-w-[320px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50 dark:bg-slate-950/60">
        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Filtreler</span>
        {total > 0 && (
          <button
            onClick={onClear}
            className="flex items-center gap-1 text-[11px] font-semibold text-violet-600 hover:text-violet-700 transition-colors"
          >
            <X className="w-3 h-3" /> Temizle
          </button>
        )}
      </div>

      {/* Student search — teachers only */}
      {isTeacher && (
        <div className="px-4 pt-3 pb-2 border-b border-slate-100">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Öğrenci</p>
          <input
            type="text"
            value={filters.studentSearch}
            onChange={e => onStudentSearch(e.target.value)}
            placeholder="İsme göre ara…"
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-700 dark:bg-slate-800 dark:border dark:border-slate-700/80 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-violet-400 focus:bg-white dark:bg-slate-900 transition-colors"
          />
        </div>
      )}

      {/* Status */}
      <div className="px-4 pt-3 pb-2">
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Durum</p>
        <div className="flex flex-col gap-1.5">
          {STATUS_OPTIONS.map((opt) => {
            const checked = filters.status.includes(opt);
            const meta = statusMeta[opt];
            return (
              <label
                key={opt}
                className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg cursor-pointer hover:bg-slate-50 dark:bg-slate-950 transition-colors group"
              >
                <div
                  onClick={() => onToggle("status", opt)}
                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                    checked
                      ? "bg-violet-600 border-violet-600"
                      : "border-slate-300 bg-white dark:bg-slate-900 group-hover:border-violet-400"
                  }`}
                >
                  {checked && (
                    <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                      <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
                <span className={`${meta.color} flex items-center gap-1.5 text-sm font-medium`}>
                  {meta.icon} {STATUS_LABELS[opt] || opt}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      <div className="mx-4 my-1 border-t border-slate-100" />

      {/* Priority */}
      <div className="px-4 pt-2 pb-3">
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Öncelik</p>

        <div className="flex flex-col gap-1.5">
          {PRIORITY_OPTIONS.map((opt) => {
            const checked = filters.priority.includes(opt);
            const dot = PRIORITY_DOT[opt];
            return (
              <label
                key={opt}
                className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg cursor-pointer hover:bg-slate-50 dark:bg-slate-950 transition-colors group"
              >
                <div
                  onClick={() => onToggle("priority", opt)}
                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                    checked
                      ? "bg-violet-600 border-violet-600"
                      : "border-slate-300 bg-white dark:bg-slate-900 group-hover:border-violet-400"
                  }`}
                >
                  {checked && (
                    <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
                      <path d="M1 4L3.5 6.5L9 1" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </div>
                <span className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
                  
                  {PRIORITY_LABELS[opt] || opt}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Tags */}
      {allTags.length > 0 && (
        <>
          <div className="mx-4 my-1 border-t border-slate-100" />
          <div className="px-4 pt-2 pb-3">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Etiketler</p>
            <div className="flex flex-wrap gap-1.5">
              {allTags.map(tag => {
                const active = filters.tags.includes(tag);
                return (
                  <button
                    key={tag}
                    onClick={() => onToggle("tags", tag)}
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-all ${
                      active
                        ? "bg-violet-600 text-white border-violet-600"
                        : tagColor(tag)
                    }`}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Footer: active count */}
      {total > 0 && (
        <div className="px-4 py-2.5 bg-violet-50 border-t border-violet-100 text-[11px] text-violet-600 font-semibold text-center dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80">
          {total} filtre aktif
        </div>
      )}
    </div>
  );
}

// ── List view ──────────────────────────────────────────────────────────────────
const ListView = React.memo(function ListView({ projects, isTeacher, showOwner = false }: { projects: Project[]; isTeacher: boolean; showOwner?: boolean }) {
  const showStudentCol = isTeacher || showOwner;
  const gridCols = showStudentCol
    ? "grid-cols-[1fr_130px_140px_100px_120px_40px]"
    : "grid-cols-[1fr_140px_100px_120px_40px]";

  return (
    <div className="w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
      <div className="w-full overflow-x-auto">
      <div className="min-w-[600px]">
      <div className={`grid ${gridCols} gap-4 px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950`}>
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Proje Adı</span>
        {showStudentCol && <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">{isTeacher ? "Öğrenci" : "Proje Sahibi"}</span>}
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Durum</span>
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Öncelik</span>
        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Bitiş Tarihi</span>
        <span />
      </div>

        <div className="divide-y divide-slate-50 dark:divide-slate-800/60">
          {projects.map((project) => (
            <div
              key={project.id}
              className={`grid ${gridCols} gap-4 px-5 py-3.5 items-center hover:bg-slate-50 dark:hover:bg-slate-800/50 dark:bg-slate-950/80 transition-colors group`}
            >
              <div className="min-w-0">
                <Link
                  href={`/dashboard/projects/${project.id}`}
                  prefetch={true}
                  className="text-sm font-bold text-slate-800 dark:text-slate-200 hover:text-violet-600 dark:hover:text-violet-400 truncate block leading-tight transition-colors"
                >
                  {project.title}
                </Link>
                {project.description && cleanDescription(project.description) && (
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate hidden sm:block">
                    {cleanDescription(project.description)}
                  </p>
                )}
              </div>
              {showStudentCol && (
                <div className="min-w-0">
                  {project.profiles?.full_name ? (
                    <span className="text-xs font-semibold text-orange-700 bg-orange-50 border border-orange-200 dark:!bg-slate-800/90 dark:!text-slate-200 dark:!border-slate-700/80 px-2.5 py-0.5 rounded-full truncate block max-w-[120px]">
                      {project.profiles.full_name}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-300 dark:text-slate-600">—</span>
                  )}
                </div>
              )}
              <div>
                <span className={`text-[10px] font-bold px-2 py-1 rounded-full uppercase tracking-widest ${projectStatus(project) === 'Completed' ? 'bg-emerald-100 text-emerald-700 ' : projectStatus(project) === 'In Review' ? 'bg-amber-100 text-amber-700 ' : 'bg-violet-100 text-violet-700'} dark:!bg-slate-800/90 dark:!text-slate-200 dark:!border dark:!border-slate-700/80`}>
                  {STATUS_LABELS[projectStatus(project)] ?? projectStatus(project)}
                </span>
              </div>
              <div>
                {(() => {
                  const p   = getEffectivePriority(project);
                  const cls = PRIORITY_CLASSES[p] ?? PRIORITY_CLASSES["Medium"];
                  return (
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${cls}`}>
                       {PRIORITY_LABELS[p] ?? p}
                    </span>
                  );
                })()}
              </div>
              <div>
                {projectStatus(project) === 'Completed' ? (() => {
                  const dateStr = project.end_date || project.updated_at || project.created_at;
                  return dateStr ? (
                    <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      {new Date(dateStr).toLocaleDateString("tr-TR")}
                    </span>
                  ) : <span className="text-xs text-slate-300 dark:text-slate-600">-</span>;
                })() : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-widest bg-violet-50 text-violet-600 border border-violet-100 dark:!bg-slate-800/90 dark:!text-slate-200 dark:!border dark:!border-slate-700/80">
                    Devam Ediyor
                  </span>
                )}
              </div>
              <div>
                <Link
                  href={`/dashboard/projects/${project.id}`}
                  prefetch={true}
                  className="p-1.5 rounded-lg text-slate-300 dark:text-slate-500 hover:text-violet-600 dark:hover:text-violet-400 hover:bg-violet-50 dark:hover:bg-slate-800 transition-all opacity-0 group-hover:opacity-100 flex items-center justify-center"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>

      </div>
      </div>
      <div className="px-4 sm:px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-slate-400 font-medium">{projects.length} proje</span>
        <div className="flex items-center gap-4 text-[11px] text-slate-400 font-medium">
          <span className="flex items-center gap-1.5">
            
            {projects.filter((p) => p.progress_percentage === 100).length} tamamlandı
          </span>
          <span className="flex items-center gap-1.5">
            
            {projects.filter((p) => p.progress_percentage > 0 && p.progress_percentage < 100).length} incelemede
          </span>
          <span className="flex items-center gap-1.5">
            
            {projects.filter((p) => p.progress_percentage === 0).length} yapılacak
          </span>
        </div>
      </div>
    </div>
  );
});

// ── Main component ─────────────────────────────────────────────────────────────
interface Props {
  projects: Project[];
  isTeacher: boolean;
  isStudent: boolean;
  projectNotes: Record<string, { content: string; teacherName?: string }>;
  currentUserId?: string;
  collaboratorProjects?: any[];
}

export default function DashboardViewSwitcher({
  projects,
  isTeacher,
  isStudent,
  projectNotes,
  currentUserId,
  collaboratorProjects = [],
}: Props) {
  const [viewMode,    setViewMode]    = useState<ViewMode>("kanban");
  const [filters,     setFilters]     = useState<Filters>({ status: [], priority: [], tags: [], studentSearch: "" });
  const [filterOpen,  setFilterOpen]  = useState(false);
    
  
  const filterRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    if (!filterOpen) return;
    const handle = (e: MouseEvent) => {
      if (!filterRef.current?.contains(e.target as Node)) setFilterOpen(false);
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [filterOpen]);

  const toggleFilter = (group: 'status' | 'priority' | 'tags', value: string) => {
    setFilters((prev) => {
      const arr = prev[group];
      return {
        ...prev,
        [group]: arr.includes(value) ? arr.filter((v) => v !== value) : [...arr, value],
      };
    });
  };

  const clearFilters = () => setFilters({ status: [], priority: [], tags: [], studentSearch: "" });

  const activeCount = filters.status.length + filters.priority.length + filters.tags.length
    + (filters.studentSearch.trim() ? 1 : 0);

  // Ayrılınan proje hafızadaysa ortak projeler listesinden derhal filtrele
  const activeCollaboratorProjects = useMemo(() => {
    let leftId: string | null = null;
    if (typeof window !== "undefined") {
      try {
        leftId = sessionStorage.getItem("left_project_id");
      } catch {}
    }
    if (!leftId) return collaboratorProjects ?? [];
    return (collaboratorProjects ?? []).filter((cp: any) => cp.id !== leftId);
  }, [collaboratorProjects]);

  // Öğrenci görünümünde üstteki ana pano ve liste yalnızca kullanıcının kendi oluşturduğu projeleri içermelidir
  const ownProjects = useMemo(() => {
    if (isTeacher || !currentUserId) return projects;
    const collabIdSet = new Set((activeCollaboratorProjects ?? []).map((cp: any) => cp.id));
    return projects.filter((p: any) => {
      const ownerId = p.student_id || p.owner_id || p.user_id;
      return ownerId === currentUserId && !collabIdSet.has(p.id);
    });
  }, [projects, isTeacher, currentUserId, activeCollaboratorProjects]);

  const filteredProjects = useMemo(
    () => applyFilters(ownProjects, filters),
    [ownProjects, filters]
  );
  const allTags = useMemo(
    () => [...new Set(ownProjects.flatMap(p => p.tags ?? []))].sort(),
    [ownProjects]
  );

  return (
    <>
      {/* ── Controls row ─────────────────────────────────────────────────── */}
      <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        {/* View tabs */}
        <div className="grid grid-cols-2 sm:flex items-center gap-1 p-1.5 bg-slate-100 dark:bg-slate-800/50 rounded-xl w-full sm:w-auto">
          <button
            onClick={() => setViewMode("kanban")}
            className={`flex items-center justify-center gap-2 px-4 sm:px-5 min-h-[40px] py-2 text-sm font-bold rounded-lg transition-all duration-200 ${
              viewMode === "kanban" ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 dark:bg-slate-800 dark:border dark:border-slate-700/80 dark:text-slate-200 dark:text-slate-400 hover:text-slate-700"
            }`}
          >
            <svg className="w-4 h-4" viewBox="0 0 16 16" fill="currentColor">
              <rect x="1" y="1" width="6" height="6" rx="1.5" />
              <rect x="9" y="1" width="6" height="6" rx="1.5" />
              <rect x="1" y="9" width="6" height="6" rx="1.5" />
              <rect x="9" y="9" width="6" height="6" rx="1.5" />
            </svg>
            Kanban
          </button>
          <button
            onClick={() => setViewMode("list")}
            className={`flex items-center justify-center gap-2 px-4 sm:px-5 min-h-[40px] py-2 text-sm font-bold rounded-lg transition-all duration-200 ${
              viewMode === "list" ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 dark:bg-slate-800 dark:border dark:border-slate-700/80 dark:text-slate-200 dark:text-slate-400 hover:text-slate-700"
            }`}
          >
            <svg className="w-4 h-4" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
              <line x1="2" y1="4" x2="14" y2="4" />
              <line x1="2" y1="8" x2="14" y2="8" />
              <line x1="2" y1="12" x2="14" y2="12" />
            </svg>
            Liste
          </button>
        </div>

        {/* Search + Filter + New */}
        <div ref={filterRef} className="relative flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end">
          <GooeySearchBar />

          {/* Filter button + dropdown */}
          <div className="md:relative">
            <button
              onClick={() => setFilterOpen((o) => !o)}
              className={`flex items-center justify-center gap-2 px-3.5 sm:px-4 min-h-[44px] py-2.5 text-sm font-semibold rounded-xl border transition-all shrink-0 ${
                activeCount > 0
                  ? "bg-violet-600 text-white border-violet-600 shadow-md shadow-violet-200"
                  : "text-slate-600 dark:text-slate-300 border-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:bg-slate-950"
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              Filtrele
              {activeCount > 0 && (
                <span className="ml-0.5 flex items-center justify-center w-5 h-5 rounded-full bg-white dark:bg-slate-900 text-violet-700 text-[10px] font-black leading-none">
                  {activeCount}
                </span>
              )}
            </button>

            <AnimatePresence>
              {filterOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.1, ease: "easeOut" }}
                  className="absolute left-0 right-0 top-full mt-2 w-full md:left-auto md:right-0 md:w-80 md:min-w-[320px] z-50"
                >
                  <FilterDropdown
                    filters={filters}
                    onToggle={toggleFilter}
                    onStudentSearch={v => setFilters(f => ({ ...f, studentSearch: v }))}
                    onClear={clearFilters}
                    allTags={allTags}
                    isTeacher={isTeacher}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {isStudent && (
            <>
              
              <Link
                href="/dashboard/projects/new"
                prefetch={true}
                className="btn-aura flex items-center justify-center gap-2 text-sm font-bold text-white px-4 sm:px-5 min-h-[44px] py-2.5 rounded-xl shrink-0 active:scale-95 overflow-hidden"
              >
                <Plus className="w-4 h-4" strokeWidth={2.5} />
                Yeni Proje
              </Link>
            </>
          )}
        </div>
      </div>

      {/* â”€â”€ Active filter chips â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <AnimatePresence>
        {activeCount > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="flex items-center gap-2 flex-wrap overflow-hidden"
          >
            {[
              ...filters.status.map(v => ({ label: STATUS_LABELS[v] ?? v, group: "status" as const, raw: v })),
              ...filters.priority.map(v => ({ label: PRIORITY_LABELS[v] ?? v, group: "priority" as const, raw: v })),
              ...filters.tags.map(v => ({ label: `#${v}`, group: "tags" as const, raw: v })),
              ...(filters.studentSearch.trim() ? [{ label: `👤 ${filters.studentSearch.trim()}`, group: "studentSearch" as const }] : []),
            ].map(({ label, group, ...rest }) => (
              <motion.span
                key={label}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-violet-100 text-violet-700 border border-violet-200 dark:!bg-slate-800 dark:!text-slate-200 dark:!border dark:!border-slate-700/80"
              >
                {label}
                <button
                  onClick={() =>
                    group === "studentSearch"
                      ? setFilters(f => ({ ...f, studentSearch: "" }))
                      : toggleFilter(group as 'status' | 'priority' | 'tags', (rest as any).raw ?? label)
                  }
                  className="hover:text-violet-900 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </motion.span>
            ))}
            <button
              onClick={clearFilters}
              className="text-xs font-semibold text-slate-400 hover:text-slate-600 dark:text-slate-300 transition-colors"
            >
              Tümünü temizle
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* â”€â”€ Empty state when filters match nothing â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      <AnimatePresence>
        {filteredProjects.length === 0 && activeCount > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="flex flex-col items-center gap-3 py-16 text-slate-400"
          >
            <SlidersHorizontal className="w-8 h-8 opacity-30" />
            <p className="text-sm font-medium">Aktif filtrelere uyan proje bulunamadı.</p>
            <button onClick={clearFilters} className="text-xs font-semibold text-violet-600 hover:underline">
              Filtreleri temizle
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* â”€â”€ View content â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */}
      {filteredProjects.length > 0 && (
        <div className="relative mt-6">
          <AnimatePresence mode="wait">
            <motion.div
              key={viewMode}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.1 }}
            >
              {viewMode === "kanban" ? (
                <KanbanBoard
                  projects={filteredProjects}
                  isTeacher={isTeacher}
                  projectNotes={projectNotes}
                  currentUserId={currentUserId}
                />
              ) : (
                <ListView projects={filteredProjects} isTeacher={isTeacher} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      )}
      {/* ── Ortak Olduğum Projeler ─────────────────────────────────────── */}
      {activeCollaboratorProjects && activeCollaboratorProjects.length > 0 && (
        <div className="mt-8">
          {!isTeacher && <div className="h-px w-full bg-slate-100 dark:bg-slate-800/50 mb-6" />}

          <div className="flex items-center gap-2.5 mb-5">
            <div className="p-2 rounded-xl bg-violet-50 border border-violet-200">
              <Users className="w-4 h-4 text-violet-600" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-800 dark:text-slate-200 tracking-tight">
                Ortak Projeler
              </h2>
              <p className="text-xs text-slate-400 font-medium">
                Dahil edildiğiniz projeler — görüntüleyebilir ve düzenleyebilirsiniz.
              </p>
            </div>
          </div>

          <div className="relative">
            <AnimatePresence mode="wait">
              <motion.div
                key={viewMode + "-collab"}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.1 }}
              >
                {viewMode === "kanban" ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {activeCollaboratorProjects.map((p: any) => (
                      <ProjectCard
                        key={p.id}
                        project={p}
                        isTeacher={isTeacher}
                        currentUserId={currentUserId}
                        isCollaborator
                      />
                    ))}
                  </div>
                ) : (
                  <ListView projects={activeCollaboratorProjects} isTeacher={isTeacher} showOwner />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      )}
    </>
  );
}