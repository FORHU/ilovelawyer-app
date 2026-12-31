"use client";
import React, { useState, useRef, useEffect, Suspense } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { withoutQueued } from "@/lib/uploads/queued-files";
import { PageShell } from "@/components/page-shell";
import { RequiredMark } from "@workspace/ui/components/input";
import CustomSelect from "@/components/ui/custom-select";
import {
  UploadCloud, FileText, X, CheckCircle2, AlertCircle, Plus, RotateCw, Loader2,
  ArrowLeft, ArrowRight, ArrowUpRight, CircleCheck, Lock,
  FolderUp,
  Folder,
} from "lucide-react";
import {
  useCreateCaseMutation,
  useUploadCaseDocumentsMutation,
  type ClientSide,
} from "@/lib/cases/mutations";
import { ALLOWED_EXTENSIONS, ALLOWED_FILE_TYPES_LABEL, checkUploadSelection, formatBytes } from "@/lib/cases/upload-batch";
import { createFolderTree } from "@/lib/folders/queries";
import { FolderPickerInput } from "@/components/uploads/folder-picker-input";
import { collectFromEntries, dropHasDirectory, takeDropEntries, topLevelFolder, type CollectedUpload } from "@/lib/uploads/collect-entries";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { TooltipText } from "@/components/tooltip-text";
import { generateId } from "@/lib/id";
import { CASE_NAME_MAX_LENGTH, PARTY_NAME_MAX_LENGTH } from "@/lib/cases/limits";
import { CharCount } from "@/components/ui/char-count";
import { DesignationPicker, splitDesignationLabel } from "@/components/cases/designation-picker";
import { useAuthStore } from "@/lib/store/auth.store";
import { useInPortfolio } from "@/components/cases/case-origin";
import { useCapabilityEnabled } from "@/components/capability-gate";
import { getTenantCodeConfig, UK_JURISDICTION_LABEL_KEYS } from "@/config/tenant-codes";

const DESIGNATION_OPTIONS = [
  { value: "Petitioner / Plaintiff", labelKey: "designations.petitionerPlaintiff" },
  { value: "Respondent / Defendant", labelKey: "designations.respondentDefendant" },
  { value: "Intervenor / Third-Party", labelKey: "designations.intervenorThirdParty" },
] as const;

// "" = not chosen yet; the lawyer can still set it from the case's overview later.
const CLIENT_SIDE_OPTIONS = [
  { value: "", labelKey: "sectionParties.clientSideUnset" },
  { value: "CLAIMANT", labelKey: "sectionParties.clientSideClaimant" },
  { value: "RESPONDENT", labelKey: "sectionParties.clientSideRespondent" },
] as const;

interface Party {
  id: string;
  name: string;
  designation: string;
}

type UploadStatus = "pending" | "uploading" | "uploaded" | "error";

interface UploadedFile {
  id: string;
  file: File;
  status: UploadStatus;
  /** S3 upload progress while "uploading", whole percent 0–100. */
  progress?: number;
  documentId?: string;
  error?: string;
  /** The folder it came from when a whole folder was added ("Evidence/2024"). */
  dir?: string;
  /** The folder made for `dir` in the new case — kept so a retry reuses it. */
  folderId?: string;
}

// Parties listed in the filing summary before the rest fold behind "+N more".
const SUMMARY_PARTY_LIMIT = 4;

// Persists everything except uploadedFiles — raw File objects can't survive a refresh (the
// browser drops their content for security reasons), so a not-yet-uploaded selection is
// unavoidably lost. Everything else the user typed in (title, parties, jurisdiction, which step
// they were on, and the case once it exists server-side) is restored instead of vanishing.
const DRAFT_STORAGE_KEY = "create-case:draft";

interface CaseDraft {
  caseTitle: string;
  jurisdiction: string;
  ukJurisdiction: string;
  parties: Party[];
  clientSide?: ClientSide | "";
  step: number;
  maxStepReached: number;
  createdCaseId: string | null;
}

function loadDraft(): CaseDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(DRAFT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CaseDraft) : null;
  } catch {
    return null;
  }
}

function saveDraft(draft: CaseDraft) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Storage full or unavailable (e.g. private browsing) — draft persistence is a nicety,
    // not something worth surfacing an error for.
  }
}

function clearDraft() {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Nothing to clean up if storage was never writable to begin with.
  }
}

/** Step II is complete once every party row has a name — a blank party isn't a party. */
function partiesComplete(parties: Party[]): boolean {
  return parties.length > 0 && parties.every((p) => p.name.trim());
}

export default function CreateCasePage() {
  return (
    <Suspense fallback={null}>
      <CreateCasePageContent />
    </Suspense>
  );
}

function CreateCasePageContent() {
  const { t } = useTranslation("create-case");
  const router = useRouter();
  const tenantCode = useAuthStore((s) => s.organization?.tenantCode);
  const tenantConfig = getTenantCodeConfig(tenantCode);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  // An organization case can be walled off from the rest of the firm from the start; a portfolio
  // case is already private. Not saved with the draft, so it's always a deliberate choice.
  // A site without case sharing has no way to add people to a confidential case, so none is offered.
  const inPortfolio = useInPortfolio();
  const sharingEnabled = useCapabilityEnabled("caseSharing");
  const [confidential, setConfidential] = useState(false);
  // Seeded party keeps a stable id (safe for the initial server/client render);
  // parties added afterward only ever happen client-side, via addParty below.
  const [formData, setFormData] = useState({
    caseTitle: "",
    jurisdiction: "",
    ukJurisdiction: "",
    parties: [{ id: "party-1", name: "", designation: "Petitioner / Plaintiff" }] as Party[],
    clientSide: "" as ClientSide | "",
    uploadedFiles: [] as UploadedFile[],
  });
  const [caseTitleError, setCaseTitleError] = useState(false);
  const [clientSideError, setClientSideError] = useState(false);
  const [showAllParties, setShowAllParties] = useState(false);
  const [isDragActive, setIsDragActive] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  // Set once the case is created on first submit. Kept across retries so a resubmit after a
  // partial upload failure reuses the existing case instead of creating a duplicate.
  const [createdCaseId, setCreatedCaseId] = useState<string | null>(null);
  const nextPartyIdRef = useRef(2);

  const [step, setStep] = useState(1);
  const [maxStepReached, setMaxStepReached] = useState(1);
  // Continue (steps 1-2) and File (step 3) occupy the same spot in the button row, so a fast
  // double-click on Continue can land its second click on File the instant step 3 mounts,
  // submitting with zero files before the user ever sees the dropzone. Guards handleSubmitFiling
  // against firing within this window of a step change landing on 3.
  const stepEnteredAtRef = useRef(Date.now());

  const { mutateAsync: uploadDocuments } = useUploadCaseDocumentsMutation();
  const { mutateAsync: createCase, isPending: isSubmitting } = useCreateCaseMutation();

  // A draft left behind (a refresh, or a case started earlier and abandoned) is offered, never
  // restored silently: that used to drop the user straight onto step III of an old case, one
  // click from filing it. Read once after mount (not in a lazy useState initializer), so the
  // client's first render still matches the server's.
  const [pendingDraft, setPendingDraft] = useState<CaseDraft | null>(null);
  const hasHydratedRef = useRef(false);
  useEffect(() => {
    if (hasHydratedRef.current) return;
    hasHydratedRef.current = true;
    const draft = loadDraft();
    if (draft) setPendingDraft(draft);
  }, []);

  const discardDraft = () => {
    clearDraft();
    setPendingDraft(null);
  };

  const resumeDraft = () => {
    const draft = pendingDraft;
    if (!draft) return;
    setPendingDraft(null);
    setFormData((prev) => ({
      ...prev,
      // Clipped to the field limits: a draft saved before they existed could be longer, and
      // the inputs' maxLength doesn't trim a value that's already there.
      caseTitle: draft.caseTitle.slice(0, CASE_NAME_MAX_LENGTH),
      jurisdiction: draft.jurisdiction,
      ukJurisdiction: draft.ukJurisdiction,
      parties:
        draft.parties.length > 0
          ? draft.parties.map((p) => ({ ...p, name: p.name.slice(0, PARTY_NAME_MAX_LENGTH) }))
          : prev.parties,
      // Drafts saved before this field existed don't carry it.
      clientSide: draft.clientSide ?? "",
    }));
    // The first incomplete step, not necessarily the one it was left on.
    const resumeStep = !draft.caseTitle.trim() ? 1 : !partiesComplete(draft.parties) ? Math.min(draft.step, 2) : draft.step;
    setStep(resumeStep);
    setMaxStepReached(draft.maxStepReached);
    setCreatedCaseId(draft.createdCaseId);
    stepEnteredAtRef.current = Date.now();

    const highestPartyId = draft.parties.reduce((max, p) => {
      const match = /^party-(\d+)$/.exec(p.id);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 1);
    nextPartyIdRef.current = highestPartyId + 1;
  };

  // Keeps the draft in sync as the user types — skipped while everything is still at its
  // pristine default so an untouched visit never writes an empty draft to storage.
  useEffect(() => {
    const isPristine =
      step === 1 &&
      !createdCaseId &&
      !formData.caseTitle.trim() &&
      !formData.jurisdiction.trim() &&
      !formData.ukJurisdiction.trim() &&
      !formData.clientSide &&
      formData.parties.every((p) => !p.name.trim());
    if (isPristine) return;
    // Typing into the fresh form while a draft is on offer means starting over.
    setPendingDraft(null);

    saveDraft({
      caseTitle: formData.caseTitle,
      jurisdiction: formData.jurisdiction,
      ukJurisdiction: formData.ukJurisdiction,
      parties: formData.parties,
      clientSide: formData.clientSide,
      step,
      maxStepReached,
      createdCaseId,
    });
  }, [formData.caseTitle, formData.jurisdiction, formData.ukJurisdiction, formData.parties, formData.clientSide, step, maxStepReached, createdCaseId]);

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (field === "caseTitle" && value.trim()) setCaseTitleError(false);
  };

  const updateParty = (id: string, field: "name" | "designation", value: string) => {
    setFormData((prev) => ({
      ...prev,
      parties: prev.parties.map((p) => (p.id === id ? { ...p, [field]: value } : p)),
    }));
  };

  const addParty = () => {
    const id = `party-${nextPartyIdRef.current++}`;
    setFormData((prev) => ({
      ...prev,
      // New additions default to the opposing side, since the first party is
      // already a Petitioner/Plaintiff by default — the common case.
      parties: [...prev.parties, { id, name: "", designation: "Respondent / Defendant" }],
    }));
    focusPartyIdRef.current = id;
  };

  // Focus the party just added once it renders — which also scrolls it into view, since with
  // several parties it lands below the fold of the step card.
  const focusPartyIdRef = useRef<string | null>(null);
  useEffect(() => {
    const id = focusPartyIdRef.current;
    if (!id) return;
    focusPartyIdRef.current = null;
    document.getElementById(`party-name-${id}`)?.focus();
  }, [formData.parties]);

  const removeParty = (id: string) => {
    setFormData((prev) => {
      if (prev.parties.length <= 1) return prev;
      const target = prev.parties.find((p) => p.id === id);
      // Only prompt when there's actually something typed to lose — an untouched
      // blank row can be removed without friction.
      if (target?.name.trim() && !window.confirm(t("sectionParties.removePartyConfirm", { name: target.name }))) {
        return prev;
      }
      return { ...prev, parties: prev.parties.filter((p) => p.id !== id) };
    });
  };

  const updateUploadedFile = (id: string, patch: Partial<UploadedFile>) => {
    setFormData((prev) => ({
      ...prev,
      uploadedFiles: prev.uploadedFiles.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }));
  };

  // Uploads via presigned S3 URL (see useUploadCaseDocumentsMutation) — files are presigned
  // and confirmed in batches of 50, with a small S3 PUT pool. This only runs once the case
  // already exists (from handleSubmitFiling), so there's no separate link step afterward.
  const uploadBatch = async (entries: UploadedFile[], caseId: string): Promise<boolean> => {
    if (entries.length === 0) return true;
    entries.forEach((entry) => updateUploadedFile(entry.id, { status: "uploading", progress: 0, error: undefined }));

    // Whole percents only, so a large file's many progress events re-render the list ~100 times, not thousands.
    const lastPercent = new Map<File, number>();
    const onFileProgress = (file: File, fraction: number) => {
      const percent = Math.floor(fraction * 100);
      if (lastPercent.get(file) === percent) return;
      lastPercent.set(file, percent);
      const entry = entries.find((e) => e.file === file);
      if (entry) updateUploadedFile(entry.id, { progress: percent });
    };

    try {
      // Added folders: their tree is made in the new case first (once — a retry reuses it),
      // with the original names; each file then goes into its folder and skips AI sorting.
      const needTree = entries.filter((e) => e.dir && !e.folderId);
      if (needTree.length > 0) {
        const { folders } = await createFolderTree({ caseId }, null, [...new Set(needTree.map((e) => e.dir!))]);
        entries = entries.map((e) => (e.dir && !e.folderId ? { ...e, folderId: folders[e.dir] } : e));
        entries.forEach((e) => e.folderId && updateUploadedFile(e.id, { folderId: e.folderId }));
      }
      const placementByFile = new Map(
        entries.filter((e) => e.folderId).map((e) => [e.file, { folderId: e.folderId, category: topLevelFolder(e.dir ?? "") }]),
      );
      const { confirmed, failed, succeededFiles } = await uploadDocuments({
        files: entries.map((entry) => entry.file),
        caseId,
        onFileProgress,
        perFile: placementByFile.size ? (file) => placementByFile.get(file) ?? {} : undefined,
      });

      succeededFiles.forEach((file, i) => {
        const entry = entries.find((e) => e.file === file);
        if (entry) updateUploadedFile(entry.id, { status: "uploaded", documentId: confirmed[i]?.id });
      });
      failed.forEach(({ file, reason }) => {
        const entry = entries.find((e) => e.file === file);
        if (entry) updateUploadedFile(entry.id, { status: "error", error: reason });
      });

      return failed.length === 0;
    } catch (err) {
      // The confirm call itself failed after S3 PUTs succeeded — none of these entries got a
      // DB row, so all of them (not just one) need to be retried.
      entries.forEach((entry) =>
        updateUploadedFile(entry.id, {
          status: "error",
          error: err instanceof Error ? err.message : t("sectionEvidence.uploadFailed"),
        }),
      );
      return false;
    }
  };

  // Files are only queued here, not uploaded — the case doesn't exist yet, and upload
  // doesn't start until handleSubmitFiling creates it.
  const addFiles = (files: FileList | File[]) => {
    const incoming = Array.from(files);
    if (incoming.length === 0) return;

    const { accepted, unsupported } = checkUploadSelection(incoming);
    if (unsupported.length > 0) {
      toast.error(
        t("sectionEvidence.unsupportedFileType", {
          defaultValue: `${unsupported.map((f) => f.name).join(", ")} — unsupported file type, wasn't added. Supported formats: ${ALLOWED_FILE_TYPES_LABEL}.`,
          fileNames: unsupported.map((f) => f.name).join(", "),
          formats: ALLOWED_FILE_TYPES_LABEL,
        })
      );
    }

    if (accepted.length === 0) return;

    queueNew(accepted.map((file) => ({ id: generateId(), file, status: "pending" })));
  };

  // The queue as of the last change, kept in step by queueNew itself and by every other change
  // (a remove, a clear) through the effect.
  const queuedFilesRef = useRef(formData.uploadedFiles);
  useEffect(() => {
    queuedFilesRef.current = formData.uploadedFiles;
  }, [formData.uploadedFiles]);

  // A drop while the picker is open, then Open, hands over the same files twice as separate File
  // objects (#1212). Each file is queued once: one already in the list (same name, size, last
  // change and folder) is skipped, with a note saying how many were.
  const queueNew = (entries: UploadedFile[]) => {
    // Against what's queued right now, not this render's formData: a folder drop that resolves
    // late lands after files queued in between, and the note would miscount them.
    const fresh = withoutQueued(queuedFilesRef.current, entries);
    queuedFilesRef.current = [...queuedFilesRef.current, ...fresh];
    const skipped = entries.length - fresh.length;
    if (skipped > 0) {
      toast.info(
        t("sectionEvidence.alreadyAttached", {
          defaultValue: `${skipped} file(s) were already attached, so they weren't added again.`,
          count: skipped,
        })
      );
    }
    if (fresh.length === 0) return;
    setFormData((prev) => ({ ...prev, uploadedFiles: [...prev.uploadedFiles, ...withoutQueued(prev.uploadedFiles, fresh)] }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    addFiles(e.target.files || []);
    e.target.value = "";
  };

  // A whole folder (picked or dropped): its files are queued with their folder paths, and the
  // tree is recreated in the case on submit. Unsupported files are skipped with one summary.
  const addFolder = (collected: CollectedUpload) => {
    const { accepted, unsupported } = checkUploadSelection(collected.files.map((f) => f.file));
    if (unsupported.length > 0) {
      toast.warning(
        t("sectionEvidence.folderFilesSkipped", {
          defaultValue: `${unsupported.length} file(s) skipped — unsupported type.`,
          count: unsupported.length,
        })
      );
    }
    if (accepted.length === 0) return;
    const keep = new Set(accepted);
    const entries: UploadedFile[] = collected.files
      .filter((f) => keep.has(f.file))
      .map(({ file, dir }) => ({ id: generateId(), file, dir: dir || undefined, status: "pending" }));
    queueNew(entries);
  };


  // Only reachable once a submit attempt has already run (that's the only way a file can be
  // in "error" state), so createdCaseId is guaranteed to be set here.
  const retryUpload = (ids: string[]) => {
    if (!createdCaseId) return;
    const entries = formData.uploadedFiles.filter((f) => ids.includes(f.id) && f.status === "error");
    if (entries.length === 0) return;
    void uploadBatch(entries, createdCaseId);
  };

  // Drive-style list: a loose file is its own row; an added folder is one row for all its files.
  const attachedRows = (() => {
    const rows: { key: string; name: string; isFolder: boolean; entries: UploadedFile[] }[] = [];
    const byFolder = new Map<string, (typeof rows)[number]>();
    for (const f of formData.uploadedFiles) {
      const top = f.dir ? topLevelFolder(f.dir)! : null;
      if (!top) {
        rows.push({ key: f.id, name: f.file.name, isFolder: false, entries: [f] });
        continue;
      }
      let row = byFolder.get(top);
      if (!row) {
        row = { key: `folder:${top}`, name: top, isFolder: true, entries: [] };
        byFolder.set(top, row);
        rows.push(row);
      }
      row.entries.push(f);
    }
    return rows;
  })();

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragActive(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragActive(false);
    if (dropHasDirectory(e.dataTransfer)) {
      // Entries must be taken now: the browser empties dataTransfer once this handler returns.
      collectFromEntries(takeDropEntries(e.dataTransfer))
        .then(addFolder)
        .catch(() => toast.error(t("sectionEvidence.uploadFailed")));
      return;
    }
    addFiles(e.dataTransfer.files);
  };

  // Errored files don't block resubmission — clicking submit again is the retry path, since
  // the case (once created) is reused rather than duplicated.
  const hasFilesUploading = formData.uploadedFiles.some((f) => f.status === "uploading");

  const goToStep = (n: number) => {
    if (n <= maxStepReached) setStep(n);
  };

  // Deferred a frame: on a submit from step 3 the title field only mounts once step 1 renders.
  const focusCaseTitle = () => requestAnimationFrame(() => document.getElementById("caseTitle")?.focus());

  const handleContinue = () => {
    if (step === 1 && !formData.caseTitle.trim()) {
      setCaseTitleError(true);
      focusCaseTitle();
      return;
    }
    if (step === 2 && !formData.clientSide) {
      setClientSideError(true);
      return;
    }
    const next = Math.min(3, step + 1);
    setStep(next);
    setMaxStepReached((m) => Math.max(m, next));
    stepEnteredAtRef.current = Date.now();
  };

  const handleStepBack = () => {
    if (step > 1) {
      setStep(step - 1);
      return;
    }
    // Leaving the wizard from step 1 is an explicit discard — don't resurrect this draft
    // if the user starts a new case later.
    clearDraft();
    router.push("/homepage/case-portfolio");
  };

  const handleSubmitFiling = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (step !== 3) return;
    // See stepEnteredAtRef above — ignore a submit that fires immediately after arriving on
    // step 3, since that's a stray second click from advancing off step 2, not an intentional
    // file/submit click.
    if (Date.now() - stepEnteredAtRef.current < 400) return;
    setSubmitError(null);
    if (!formData.caseTitle.trim()) {
      setStep(1);
      setCaseTitleError(true);
      focusCaseTitle();
      return;
    }
    if (!formData.clientSide) {
      setStep(2);
      setClientSideError(true);
      return;
    }
    if (hasFilesUploading) return;

    try {
      // Reuse the case from a prior attempt if this is a retry after some files failed to
      // upload — otherwise creating a new case on every resubmit would leave duplicates behind.
      let caseId = createdCaseId;
      if (!caseId) {
        // Free-text Jurisdiction has no home on the backend yet (see CONTEXT.md pending
        // section) — it's captured in the form but not sent. Parties go as an array, one entry
        // per party: the old joined `partyInvolved` string came back as a single party.
        const parties = formData.parties
          .filter((p) => p.name.trim())
          .map((p) => ({ name: p.name.trim(), designation: p.designation }));

        const newCase = await createCase({
          caseName: formData.caseTitle.trim(),
          parties: parties.length > 0 ? parties : undefined,
          // The court / venue the lawyer typed in step 1. It used to be dropped here, so the
          // overview, Red Team and the case brief all said no court was set.
          jurisdiction: formData.jurisdiction.trim() || undefined,
          ukJurisdiction: formData.ukJurisdiction || undefined,
          clientSide: formData.clientSide,
          confidential: !inPortfolio && confidential ? true : undefined,
        });
        caseId = newCase.id;
        setCreatedCaseId(caseId);
      }

      const pending = formData.uploadedFiles.filter((f) => f.status !== "uploaded");
      const ok = await uploadBatch(pending, caseId as string);
      if (!ok) {
        // Case already exists (createdCaseId is set) — stay on the form so the user can retry
        // the failed files individually or via resubmit, rather than losing the case entirely.
        return;
      }

      clearDraft();
      // Always the Legal Terminal — it links on to the case's workspace from there.
      router.push(`/homepage/terminal/${caseId}`);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : t("submitFailed"));
    }
  };

  // A step only shows its tick once it's actually filled in — passing through step II with a
  // blank party used to tick it anyway.
  const stepComplete = (n: number) =>
    n === 1 ? !!formData.caseTitle.trim() : n === 2 ? partiesComplete(formData.parties) : false;
  const namedParties = formData.parties.filter((p) => p.name.trim());
  // A long party list collapses in the filing summary so it can't push the upload area off-screen;
  // the "+N more" toggle still lets every party be checked before filing.
  const partiesCollapsed = namedParties.length > SUMMARY_PARTY_LIMIT && !showAllParties;
  const summaryParties = partiesCollapsed ? namedParties.slice(0, SUMMARY_PARTY_LIMIT - 1) : namedParties;

  const steps = [
    { n: 1, numeral: t("steps.identity.numeral"), title: t("steps.identity.title"), hint: t("steps.identity.hint") },
    { n: 2, numeral: t("steps.parties.numeral"), title: t("steps.parties.title"), hint: t("steps.parties.hint") },
    { n: 3, numeral: t("steps.documents.numeral"), title: t("steps.documents.title"), hint: t("steps.documents.hint") },
  ];

  return (
    <PageShell>
      <form onSubmit={handleSubmitFiling} className="flex-1 flex flex-col">
        {/* md+ is pinned to the viewport height (no page-level scroll) — the back link and the
            grid below split that height via flex-1, and the step card scrolls internally as a
            fallback if its content doesn't fit. Below md this reverts to normal page flow, since
            a fixed-height layout fights the keyboard/viewport-resize behavior of mobile browsers. */}
        <div className="max-w-[1280px] w-full mx-auto px-6 md:px-12 pt-24 md:pt-20 pb-16 md:pb-8 flex flex-col gap-8 md:gap-4 md:h-screen">
          <Tooltip>
            <TooltipTrigger asChild>
              <Link
                href="/homepage/case-portfolio"
                onClick={clearDraft}
                className="self-start shrink-0 flex items-center gap-2 text-[10px] font-semibold tracking-[1.2px] uppercase text-muted-foreground hover:text-foreground transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                {t("backToCases")}
              </Link>
            </TooltipTrigger>
            <TooltipContent><TooltipText id="casePortfolioList" /></TooltipContent>
          </Tooltip>

          <div className="grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)] gap-5 md:gap-12 items-start md:items-stretch md:flex-1 md:min-h-0">
            <div className="flex flex-col gap-4 md:gap-7 md:sticky md:top-24 md:self-start">
              <div className="hidden md:flex flex-col gap-3">
                <h1 className="font-['Libre_Caslon_Text'] text-[40px] font-light leading-none tracking-[-0.02em] text-foreground">
                  {t("newCaseHeading")}
                </h1>
                <p className="text-muted-foreground text-[13px] leading-relaxed">
                  {t("newCaseSubheading")}
                </p>
              </div>
              {/* Compact heading on mobile — the full-size version above plus a step list with
               * hints would push the actual form off the first screen entirely. */}
              <h1 className="md:hidden font-['Libre_Caslon_Text'] text-[20px] font-light leading-none tracking-[-0.02em] text-foreground">
                {t("newCaseHeading")}
              </h1>

              {/* Compact horizontal stepper on mobile (numeral + short title only, no hint
               * text, no divider lines) — the full vertical list with hints returns at md+,
               * where it sits beside the form instead of stacked above it. */}
              <ol className="flex items-start justify-between gap-1 md:flex-col">
                {steps.map((s) => {
                  const done = s.n < step && stepComplete(s.n);
                  const current = s.n === step;
                  const enabled = s.n <= maxStepReached;
                  return (
                    <li
                      key={s.n}
                      onClick={() => goToStep(s.n)}
                      className={`flex flex-1 flex-col items-center gap-1.5 text-center md:flex-none md:flex-row md:items-center md:gap-3.5 md:py-3.5 md:border-t md:border-border md:text-left ${enabled ? "cursor-pointer" : "cursor-default"}`}
                    >
                      {done ? (
                        <span className="w-6 h-6 md:w-6.5 md:h-6.5 rounded-full bg-brand-gold text-brand-gold-foreground flex items-center justify-center shrink-0">
                          <CircleCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      ) : (
                        <span
                          className={`w-6 h-6 md:w-6.5 md:h-6.5 rounded-full border flex items-center justify-center shrink-0 font-['Libre_Caslon_Text'] text-xs box-border ${
                            current ? "border-brand-gold text-brand-gold" : "border-border text-muted-foreground"
                          }`}
                        >
                          {s.numeral}
                        </span>
                      )}
                      <div className="flex flex-col gap-0.5 md:contents">
                        <span className={`text-[10.5px] md:text-[13px] leading-tight font-medium ${done || current ? "text-foreground" : "text-muted-foreground"}`}>
                          {s.title}
                        </span>
                        <span className="hidden md:block text-[11.5px] text-muted-foreground leading-relaxed">{s.hint}</span>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="flex flex-col gap-5 min-w-0 md:min-h-0">
              {pendingDraft && (
                <div
                  role="status"
                  className="flex flex-col gap-3 rounded-xl border border-brand-gold/40 bg-brand-gold/5 px-4 py-3 sm:flex-row sm:items-center md:shrink-0"
                >
                  <p className="flex-1 text-sm text-foreground">
                    {pendingDraft.caseTitle.trim()
                      ? t("draftPrompt.withTitle", { title: pendingDraft.caseTitle.trim() })
                      : t("draftPrompt.untitled")}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={resumeDraft}
                      className="h-9 px-4 rounded-full bg-brand-gold text-brand-gold-foreground text-[10px] font-semibold tracking-[1.2px] uppercase hover:opacity-85 transition-opacity cursor-pointer"
                    >
                      {t("draftPrompt.resume")}
                    </button>
                    <button
                      type="button"
                      onClick={discardDraft}
                      className="h-9 px-4 rounded-full border border-border text-[10px] font-semibold tracking-[1.2px] uppercase text-foreground hover:border-foreground/40 transition-colors cursor-pointer"
                    >
                      {t("draftPrompt.startOver")}
                    </button>
                  </div>
                </div>
              )}

              {submitError && (
                <div className="flex items-center gap-3 bg-red-50 border border-red-200 text-red-800 dark:bg-red-500/15 dark:border-red-500/30 dark:text-red-300 rounded-xl px-4 py-3 md:shrink-0" role="alert">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <p className="text-sm">{submitError}</p>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => setSubmitError(null)}
                        className="ml-auto rounded-full p-1 -m-1 text-red-700 hover:text-red-900 dark:text-red-400 dark:hover:text-red-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/30"
                        aria-label={t("dismissError")}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>{t("dismissError")}</TooltipContent>
                  </Tooltip>
                </div>
              )}

              {step === 1 && (
                <section className="bg-card rounded-2xl border border-border p-5 sm:p-7 md:p-8 flex flex-col gap-7 md:min-h-0 md:overflow-y-auto">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-semibold tracking-[1.2px] uppercase text-brand-gold">
                      {t("steps.identity.numeral")}
                    </span>
                    <h2 className="font-['Libre_Caslon_Text'] text-lg sm:text-2xl font-normal text-foreground">{t("sectionIdentity.heading")}</h2>
                    <p className="text-[13px] text-muted-foreground">{t("sectionIdentity.subheading")}</p>
                  </div>

                  <div className="flex flex-col gap-3">
                    <label htmlFor="caseTitle" className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                      {t("sectionIdentity.caseTitleLabel")}<RequiredMark />
                    </label>
                    <input
                      id="caseTitle"
                      type="text"
                      className={`w-full rounded-xl border bg-background px-3.5 py-3 outline-none font-['Libre_Caslon_Text'] text-[17px] transition-colors focus:ring-2 ${
                        caseTitleError
                          ? "border-red-400 focus:border-red-500 focus:ring-red-500/10"
                          : "border-border hover:border-foreground/30 focus:border-brand-gold focus:ring-brand-gold/10"
                      }`}
                      placeholder={t("sectionIdentity.caseTitlePlaceholder", { example: tenantConfig.ui.caseIntake.caseTitleExample })}
                      value={formData.caseTitle}
                      maxLength={CASE_NAME_MAX_LENGTH}
                      onChange={(e) => handleInputChange("caseTitle", e.target.value)}
                      aria-required="true"
      aria-invalid={caseTitleError}
                      aria-describedby={caseTitleError ? "caseTitle-error caseTitle-count" : "caseTitle-count"}
                    />
                    <CharCount id="caseTitle-count" length={formData.caseTitle.length} max={CASE_NAME_MAX_LENGTH} />
                    {caseTitleError && (
                      <p id="caseTitle-error" className="flex items-center gap-1.5 text-xs text-red-600">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {t("sectionIdentity.caseTitleError")}
                      </p>
                    )}
                  </div>

                  {tenantConfig.ui.caseIntake.ukJurisdictionOptions.length > 0 ? (
                    <div className="flex flex-col gap-3">
                      <label htmlFor="ukJurisdiction" className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                        {t("sectionIdentity.ukJurisdictionLabel")}
                      </label>
                      <CustomSelect
                        id="ukJurisdiction"
                        value={formData.ukJurisdiction}
                        onChange={(v) => handleInputChange("ukJurisdiction", v)}
                        options={tenantConfig.ui.caseIntake.ukJurisdictionOptions.map((v) => ({
                          value: v,
                          label: t(UK_JURISDICTION_LABEL_KEYS[v] ?? v),
                        }))}
                        placeholder={t("sectionIdentity.selectUkJurisdiction")}
                        triggerTooltip="Which UK jurisdiction's law, courts, and procedure apply to this case"
                      />
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      <label htmlFor="jurisdiction" className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                        {t("sectionIdentity.jurisdictionLabel")}
                      </label>
                      <input
                        id="jurisdiction"
                        type="text"
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-3 outline-none text-base sm:text-sm transition-colors hover:border-foreground/30 focus:border-brand-gold focus:ring-2 focus:ring-brand-gold/10"
                        placeholder={t("sectionIdentity.jurisdictionPlaceholder", { example: tenantConfig.ui.caseIntake.jurisdictionExample })}
                        value={formData.jurisdiction}
                        onChange={(e) => handleInputChange("jurisdiction", e.target.value)}
                      />
                    </div>
                  )}
                </section>
              )}

              {step === 2 && (
                <section className="bg-card rounded-2xl border border-border p-5 sm:p-7 md:p-8 flex flex-col gap-6 md:min-h-0 md:overflow-y-auto">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-semibold tracking-[1.2px] uppercase text-brand-gold">
                      {t("steps.parties.numeral")}
                    </span>
                    <h2 className="font-['Libre_Caslon_Text'] text-lg sm:text-2xl font-normal text-foreground">{t("sectionParties.heading")}</h2>
                    <p className="text-[13px] text-muted-foreground">{t("sectionParties.subheading")}</p>
                  </div>

                  <div>
                    {/* No scroll box of its own: the step card already scrolls (md:overflow-y-auto
                        above), and a second, nested one beside it meant two scrollbars and a wheel
                        that moved whichever happened to be under the pointer (see ADR 0007). */}
                    <div className="flex flex-col gap-3.5">
                      {formData.parties.map((party, index) => (
                        <div key={party.id} className="border border-border rounded-xl p-4.5 flex flex-col gap-4 bg-background">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
                              {t("sectionParties.partyLabel", { number: index + 1 })}
                            </span>
                            {formData.parties.length > 1 && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <button
                                    type="button"
                                    onClick={() => removeParty(party.id)}
                                    className="cursor-pointer rounded-full p-2 -m-1 text-muted-foreground transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/15 dark:hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30"
                                    aria-label={t("sectionParties.removeParty", { number: index + 1 })}
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </TooltipTrigger>
                                <TooltipContent>{t("sectionParties.removeParty", { number: index + 1 })}</TooltipContent>
                              </Tooltip>
                            )}
                          </div>

                          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:gap-6">
                            <div className="flex flex-col gap-2">
                              <label htmlFor={`party-name-${party.id}`} className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                                {t("sectionParties.fullNameLabel")}
                              </label>
                              <input
                                id={`party-name-${party.id}`}
                                type="text"
                                className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 outline-none text-base sm:text-sm transition-colors hover:border-foreground/30 focus:border-brand-gold focus:ring-2 focus:ring-brand-gold/10"
                                placeholder={t("sectionParties.fullNamePlaceholder")}
                                value={party.name}
                                maxLength={PARTY_NAME_MAX_LENGTH}
                                onChange={(e) => updateParty(party.id, "name", e.target.value)}
                                aria-describedby={`party-name-count-${party.id}`}
                              />
                              <CharCount id={`party-name-count-${party.id}`} length={party.name.length} max={PARTY_NAME_MAX_LENGTH} />
                            </div>

                            <DesignationPicker
                              name={`party-designation-${party.id}`}
                              legend={t("sectionParties.designationLabel")}
                              value={party.designation}
                              onChange={(v) => updateParty(party.id, "designation", v)}
                              options={DESIGNATION_OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) }))}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                  </div>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={addParty}
                        className="self-start flex items-center gap-2 text-xs font-semibold tracking-wider text-muted-foreground hover:text-foreground hover:border-foreground/40 border border-dashed border-border rounded-full px-4 py-2.5 uppercase transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        {t("sectionParties.addParty")}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent><TooltipText id="addParty" /></TooltipContent>
                  </Tooltip>

                  <div className="flex flex-col gap-2 pt-5 border-t border-border">
                    <label htmlFor="clientSide" className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                      {t("sectionParties.clientSideLabel")}
                    </label>
                    <CustomSelect
                      id="clientSide"
                      value={formData.clientSide}
                      onChange={(v) => {
                        setClientSideError(false);
                        handleInputChange("clientSide", v);
                      }}
                      options={CLIENT_SIDE_OPTIONS.filter((o) => o.value).map((o) => ({ value: o.value, label: t(o.labelKey) }))}
                      placeholder={t("sectionParties.clientSidePlaceholder")}
                      triggerTooltip="Which side of the case you represent"
                    />
                    {clientSideError && (
                      <p role="alert" className="flex items-center gap-1.5 text-xs text-red-600">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {t("sectionParties.clientSideRequired")}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">{t("sectionParties.clientSideHint")}</p>
                  </div>
                </section>
              )}

              {step === 3 && (
                <section className="bg-card rounded-2xl border border-border p-5 sm:p-7 md:p-8 flex flex-col gap-6 md:min-h-0 md:overflow-y-auto">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] font-semibold tracking-[1.2px] uppercase text-brand-gold">
                      {t("steps.documents.numeral")}
                    </span>
                    <h2 className="font-['Libre_Caslon_Text'] text-lg sm:text-2xl font-normal text-foreground">{t("sectionEvidence.heading")}</h2>
                    <p className="text-[13px] text-muted-foreground">{t("sectionEvidence.subheading")}</p>
                  </div>

                  {/* What's about to be filed — the title and parties aren't visible on this step
                      otherwise, and Initiate Filing creates the case. */}
                  <dl className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-2 rounded-xl border border-border bg-background px-4 py-3 text-[13px]">
                    <dt className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">{t("filingSummary.title")}</dt>
                    <dd className="font-['Libre_Caslon_Text'] text-foreground [overflow-wrap:anywhere]">{formData.caseTitle.trim()}</dd>
                    <button type="button" onClick={() => goToStep(1)} className="text-[11px] text-muted-foreground hover:text-foreground hover:underline cursor-pointer">
                      {t("filingSummary.edit")}
                    </button>
                    <dt className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">{t("filingSummary.parties")}</dt>
                    {/* One party per line with its designation, so every name and side can be checked
                        before filing — a single joined line truncated everything after the first. */}
                    <dd className="text-foreground">
                      {namedParties.length > 0 ? (
                        <ul className="flex flex-col gap-1.5">
                          {summaryParties.map((p) => {
                            const option = DESIGNATION_OPTIONS.find((o) => o.value === p.designation);
                            return (
                              <li key={p.id} className="flex items-baseline justify-between gap-3">
                                <span className="min-w-0 [overflow-wrap:anywhere]">{p.name.trim()}</span>
                                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                                  {splitDesignationLabel(option ? t(option.labelKey) : p.designation)[0]}
                                </span>
                              </li>
                            );
                          })}
                          {namedParties.length > SUMMARY_PARTY_LIMIT && (
                            <li>
                              <button
                                type="button"
                                onClick={() => setShowAllParties((v) => !v)}
                                aria-expanded={!partiesCollapsed}
                                className="cursor-pointer text-[12px] font-medium text-muted-foreground hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 rounded"
                              >
                                {partiesCollapsed
                                  ? t("filingSummary.moreParties", { count: namedParties.length - summaryParties.length })
                                  : t("filingSummary.fewerParties")}
                              </button>
                            </li>
                          )}
                        </ul>
                      ) : (
                        <span className="text-muted-foreground">{t("filingSummary.noParties")}</span>
                      )}
                    </dd>
                    <button type="button" onClick={() => goToStep(2)} className="text-[11px] text-muted-foreground hover:text-foreground hover:underline cursor-pointer">
                      {t("filingSummary.edit")}
                    </button>
                    <dt className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">{t("filingSummary.clientSide")}</dt>
                    <dd className="truncate text-foreground">
                      {formData.clientSide
                        ? t(CLIENT_SIDE_OPTIONS.find((o) => o.value === formData.clientSide)!.labelKey)
                        : <span className="text-muted-foreground">{t("sectionParties.clientSideUnset")}</span>}
                    </dd>
                    <button type="button" onClick={() => goToStep(2)} className="text-[11px] text-muted-foreground hover:text-foreground hover:underline cursor-pointer">
                      {t("filingSummary.edit")}
                    </button>
                  </dl>

                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={triggerFileSelect}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && triggerFileSelect()}
                    className={`border border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center gap-3 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${
                      isDragActive ? "border-brand-gold bg-background" : "border-border bg-background hover:border-foreground/30"
                    }`}
                  >
                    <input
                      type="file"
                      multiple
                      ref={fileInputRef}
                      className="hidden"
                      accept={ALLOWED_EXTENSIONS.map((ext) => `.${ext}`).join(",")}
                      onChange={handleFileChange}
                    />

                    <UploadCloud className="w-6.5 h-6.5 text-muted-foreground" strokeWidth={1.5} aria-hidden="true" />
                    <h4 className="font-['Libre_Caslon_Text'] text-lg text-foreground">
                      {t("sectionEvidence.depositCaseFiles")}
                    </h4>
                    <p className="text-muted-foreground text-[12.5px]">
                      {t("sectionEvidence.dropHint")}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        // Inside the drop zone, whose own click opens the file picker.
                        e.stopPropagation();
                        folderInputRef.current?.click();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-[12px] text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                    >
                      <FolderUp className="h-3.5 w-3.5" aria-hidden="true" />
                      {t("sectionEvidence.chooseFolder", { defaultValue: "Or choose a folder" })}
                    </button>
                  </div>

                  <FolderPickerInput ref={folderInputRef} onPick={addFolder} />

                  {formData.uploadedFiles.length > 0 && (
                    <div className="flex flex-col gap-2 shrink-0">
                      <span className="text-[10px] font-bold tracking-wider text-muted-foreground uppercase">
                        {t("sectionEvidence.attachedDossiers", { count: attachedRows.length })}
                      </span>

                      {/* Bounded + scrollable instead of growing the page forever — a handful of
                          files fit with no scrollbar at all, more than that scrolls within this box.
                          shrink-0 on the wrapper stops the parent flex column (itself height-capped
                          on md+) from squashing this list down to a single row. */}
                      <div className="flex flex-col border border-border rounded-xl overflow-y-auto max-h-72">
                        {attachedRows.map((row) => {
                          const { entries } = row;
                          const bytes = entries.reduce((n, f) => n + f.file.size, 0);
                          const uploading = entries.some((f) => f.status === "uploading");
                          const failed = entries.filter((f) => f.status === "error");
                          const uploaded = entries.filter((f) => f.status === "uploaded").length;
                          const allUploaded = uploaded === entries.length;
                          const percent = Math.floor(
                            (entries.reduce((n, f) => n + (f.status === "uploaded" ? f.file.size : f.status === "uploading" ? (f.file.size * (f.progress ?? 0)) / 100 : 0), 0) /
                              Math.max(bytes, 1)) *
                              100,
                          );
                          const Icon = row.isFolder ? Folder : FileText;
                          return (
                        <div key={row.key} className="flex items-center gap-3 px-4 py-3 border-b border-border last:border-b-0 text-[13px]">
                          <Icon className={`w-4 h-4 shrink-0 ${row.isFolder ? "text-brand-gold" : "text-muted-foreground"}`} aria-hidden="true" />
                          <span className="flex-1 min-w-0 truncate" title={failed[0]?.error ?? row.name}>
                            {row.name}
                          </span>
                          {row.isFolder && (
                            <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                              {uploading || uploaded > 0
                                ? t("sectionEvidence.folderProgress", { defaultValue: "{{done}} of {{count}}", done: uploaded, count: entries.length })
                                : t("sectionEvidence.folderFiles", { defaultValue: "{{count}} files", count: entries.length })}
                            </span>
                          )}
                          <span className="shrink-0 text-[11px] text-muted-foreground">{formatBytes(bytes)}</span>
                          {uploading && (
                            <>
                              <span className="text-[11px] tabular-nums text-muted-foreground">{percent}%</span>
                              <Loader2 className="w-3.5 h-3.5 text-muted-foreground shrink-0 animate-spin" aria-hidden="true" />
                            </>
                          )}
                          {!uploading && allUploaded && (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                          )}
                          {!uploading && failed.length > 0 && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  onClick={() => retryUpload(failed.map((f) => f.id))}
                                  className="flex items-center gap-1 rounded p-0.5 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600/30"
                                  aria-label={t("sectionEvidence.retryUpload", { fileName: row.name })}
                                >
                                  <RotateCw className="w-3.5 h-3.5" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent>
                                {t("sectionEvidence.retryUpload", { fileName: row.name })}
                                {failed[0]?.error ? ` — ${failed[0].error}` : ""}
                              </TooltipContent>
                            </Tooltip>
                          )}
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                onClick={() => {
                                  const ids = new Set(entries.map((f) => f.id));
                                  setFormData((prev) => ({ ...prev, uploadedFiles: prev.uploadedFiles.filter((f) => !ids.has(f.id)) }));
                                }}
                                className="rounded p-0.5 text-muted-foreground hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30"
                                aria-label={t("sectionEvidence.removeFile", { fileName: row.name })}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </TooltipTrigger>
                            <TooltipContent>{t("sectionEvidence.removeFile", { fileName: row.name })}</TooltipContent>
                          </Tooltip>
                        </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {sharingEnabled && !inPortfolio && (
                    <label
                      className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 ${
                        confidential ? "border-brand-gold/40 bg-brand-gold/5" : "border-border"
                      }`}
                    >
                      <input
                        type="checkbox"
                        id="confidential"
                        checked={confidential}
                        disabled={!!createdCaseId}
                        onChange={(e) => setConfidential(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-border accent-brand-gold"
                        aria-describedby="confidential-hint"
                      />
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          {t("confidentialLabel")}
                        </span>
                        <span id="confidential-hint" className="text-[12px] text-muted-foreground">
                          {t("confidentialHint")}
                        </span>
                      </span>
                    </label>
                  )}
                </section>
              )}

              <div className={`flex items-center gap-4 md:shrink-0 ${step === 1 ? "justify-end sm:justify-between" : "justify-between"}`}>
                {/* On step 1, this button and the "Cases" link at the top of the page do the
                 * exact same thing (leave the wizard) — redundant on mobile, where the link
                 * above is already on screen. Desktop keeps it for symmetry with steps 2/3. */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={handleStepBack}
                      className={`h-11 sm:h-10 px-4.5 rounded-full border border-border text-[10px] font-semibold tracking-[1.2px] uppercase text-foreground hover:border-foreground/40 transition-colors cursor-pointer ${
                        step === 1 ? "hidden sm:block" : ""
                      }`}
                    >
                      {t("back")}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>{step > 1 ? "Go back to the previous step" : "Discard and return to Cases"}</TooltipContent>
                </Tooltip>

                {step < 3 ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={handleContinue}
                        className="flex items-center gap-2.5 h-11 sm:h-10 px-5 rounded-full bg-brand-gold text-brand-gold-foreground text-[10px] font-semibold tracking-[1.2px] uppercase hover:opacity-85 transition-opacity cursor-pointer"
                      >
                        {t("continue")}
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent><TooltipText id="continueNextStep" /></TooltipContent>
                  </Tooltip>
                ) : (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="submit"
                        disabled={hasFilesUploading || isSubmitting}
                        className="flex items-center gap-2.5 h-11 sm:h-10 px-5 rounded-full bg-brand-gold text-brand-gold-foreground text-[10px] font-semibold tracking-[1.2px] uppercase hover:opacity-85 transition-opacity cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {isSubmitting ? t("submitting") : t("initiateFiling")}
                        {!isSubmitting && <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent><TooltipText id="createCaseWithDetails" /></TooltipContent>
                  </Tooltip>
                )}
              </div>
            </div>
          </div>
        </div>
      </form>
    </PageShell>
  );
}
