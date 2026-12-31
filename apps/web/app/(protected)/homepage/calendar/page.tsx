"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PageShell } from "@/components/page-shell";
import { Button } from "@workspace/ui/components/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@workspace/ui/components/card";
import { Calendar } from "@workspace/ui/components/calendar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@workspace/ui/components/tooltip";
import { TooltipText } from "@/components/tooltip-text";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { useDelayedLoading } from "@workspace/ui/hooks/use-delayed-loading";
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@workspace/ui/components/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@workspace/ui/components/popover";
import { RequiredMark } from "@workspace/ui/components/input";
import { focusFirstInvalid } from "@/lib/focus-first-invalid";
import { appointmentSaveErrorKind, isValidNotifyEmail } from "@/lib/calendar/validation";
import CustomSelect from "@/components/ui/custom-select";
import { cn } from "@workspace/ui/lib/utils";
import type { DayButton } from "react-day-picker";
import { format, isBefore, isSameDay, isSameMonth, parse, startOfDay, startOfMonth, endOfMonth } from "date-fns";
import { AlertCircle, AlertTriangle, Ban, Briefcase, CalendarDays, Clock, Lock, Pencil, Plus, RotateCcw, RotateCw, StickyNote, Trash2, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { TimePicker } from "@/components/calendar/time-picker";
import { toMinutes, toValue } from "@/components/calendar/time-picker-utils";
import {
  useAppointmentsQuery,
  useCreateAppointmentMutation,
  useUpdateAppointmentMutation,
  useNotesQuery,
  useCreateNoteMutation,
  useUpdateNoteMutation,
  useDeleteNoteMutation,
  normalizeTimeString,
  findOverlappingAppointments,
} from "@/lib/calendar/mutations";
import type { Appointment } from "@/lib/calendar/mutations";
import { useCasesQuery } from "@/lib/cases/mutations";
import { dateLocale, useWeekStartsOn } from "@/lib/i18n/date-locale";
import { useDayPickerLocale } from "@/lib/i18n/day-picker-locale";

// Day cells have a fixed height (see CalendarDayCell) — 1 visible item plus an overflow
// label is what reliably fits without the cell growing or clipping mid-line.
const MAX_VISIBLE_PER_DAY = 1;

// Keeps a single pasted wall of text from ballooning the day's appointment/note list —
// the list container also scrolls (see the CardFooter <ul>) once content exceeds it.
// Matches EVENT_TITLE_MAX_LENGTH in the API's event validation.
const TITLE_MAX_LENGTH = 50;
const DESCRIPTION_MAX_LENGTH = 500;
const NOTE_MAX_LENGTH = 500;

function toDateKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

// Locale-aware (en-GB on the UK site: "Thursday 2 Oct", "2 Oct 2026") — date-fns format() patterns
// hard-code US order.
const formatWeekdayDay = (d: Date) => d.toLocaleDateString(dateLocale(), { weekday: "long", day: "numeric", month: "short" });
const formatDayMonth = (d: Date) => d.toLocaleDateString(dateLocale(), { day: "numeric", month: "short" });
const formatFullDate = (d: Date) => d.toLocaleDateString(dateLocale(), { day: "numeric", month: "short", year: "numeric" });
const formatMonthYear = (d: Date) => d.toLocaleDateString(dateLocale(), { month: "long", year: "numeric" });

function isPastDay(date: Date): boolean {
  return isBefore(startOfDay(date), startOfDay(new Date()));
}

/** An appointment reads as "Done" once its own date/time has passed — not a status the
 * lawyer sets manually, so this is computed fresh on every render rather than stored. */
function isAppointmentPast(appt: { date: string; startTime: string }): boolean {
  return new Date(`${appt.date}T${appt.startTime}`) < new Date();
}

function formatTime12h(time: string): string {
  return format(parse(time, "HH:mm", new Date()), "h:mm a");
}

/** Grows a textarea to fit its content (up to the element's own max-height/CSS cap,
 * where the browser's normal overflow scrolling takes back over) instead of staying at
 * its `rows` size and forcing the user to scroll within a tiny box to read what they
 * typed. Called both as a mount-time ref callback (sizes the field when it's populated
 * programmatically, e.g. opening the edit modal) and from each field's own onChange (a
 * stable function reference passed as `ref` only fires once, on mount/unmount — it does
 * NOT re-run on every render, so typing past the initial size needs its own explicit call). */
function autoGrowTextarea(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
}

/* ==========================================
   MONTH GRID DAY CELL (appointments)
   ========================================== */
type DayItem = { id: string; title: string; time: string | null; sortKey: string; kind: "appointment" | "note"; cancelled?: boolean; caseName?: string | null };
type DayItems = { visible: DayItem[]; overflowCount: number };

const CalendarItemsContext = React.createContext<{
  itemsByDate: Map<string, DayItems>;
  selectedDate: Date | undefined;
  onSelectDay: (date: Date) => void;
} | null>(null);

function CalendarDayCell({ className, day, modifiers, ...props }: React.ComponentProps<typeof DayButton>) {
  const { t } = useTranslation("calendar");
  const ctx = React.useContext(CalendarItemsContext);
  const itemsByDate = ctx?.itemsByDate;
  const selectedDate = ctx?.selectedDate;
  const onSelectDay = ctx?.onSelectDay ?? (() => {});

  const dayItems = itemsByDate?.get(toDateKey(day.date));
  const isSelected = selectedDate ? isSameDay(day.date, selectedDate) : false;
  const isPast = !!modifiers.past && !modifiers.today;
  const isWeekend = day.date.getDay() === 0 || day.date.getDay() === 6;
  // A day-wide "view or add appointments" tooltip would overlap the per-item ones below once
  // the cell has content, so it's only shown for empty cells.
  const hasItems = !!dayItems && (dayItems.visible.length > 0 || dayItems.overflowCount > 0);

  const button = (
    <button
      type="button"
      onClick={() => onSelectDay(day.date)}
      disabled={props.disabled}
      // Quiet by default — soft surface, hairline border — so appointments and the selected day
      // carry the colour. Weekends get a faint tint; days outside the month fade back.
      className={cn(
        "flex w-full min-w-0 flex-col items-start gap-1 overflow-hidden rounded-xl border p-2 text-left align-top text-card-foreground transition-[background-color,border-color,box-shadow] cursor-pointer disabled:pointer-events-none disabled:opacity-40",
        modifiers.outside
          ? "border-transparent bg-transparent text-muted-foreground/50 hover:bg-muted/40"
          : cn(
              "border-border/60 hover:border-foreground/20 hover:shadow-sm",
              isWeekend ? "bg-muted/50" : "bg-background",
            ),
        isSelected && "border-brand-gold/70 bg-brand-gold/6 shadow-sm ring-2 ring-brand-gold/25 hover:border-brand-gold/70",
        className
      )}
      // Inline, not a Tailwind class: guarantees a hard cap regardless of class-merge order
      // or stale-CSS-cache quirks — a day with many appointments must never grow this box.
      style={{ height: 92, maxHeight: 92, overflow: "hidden" }}
    >
      <span
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums",
          modifiers.today && "bg-brand-gold font-semibold text-brand-gold-foreground",
          isPast && !modifiers.outside && "text-muted-foreground"
        )}
      >
        {day.date.getDate()}
      </span>
      <div className="flex w-full min-w-0 flex-1 flex-col gap-0.5 overflow-hidden">
        {dayItems?.visible.map((item) => (
          <Tooltip key={item.id}>
            <TooltipTrigger asChild>
              <span
                className={cn(
                  "flex min-w-0 items-center gap-1 rounded px-1 py-0.5 text-[10px] leading-tight",
                  item.cancelled
                    ? "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300"
                    : item.kind === "note"
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                      : "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300"
                )}
              >
                {item.kind === "note" ? (
                  <StickyNote className="size-2.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Clock className="size-2.5 shrink-0" aria-hidden="true" />
                )}
                <span className={cn("min-w-0 truncate", item.cancelled && "line-through")}>
                  {item.time ? `${item.time} ` : ""}
                  {item.title}
                </span>
              </span>
            </TooltipTrigger>
            <TooltipContent className="h-[104px] w-64 max-w-64 px-3 py-2 text-left">
              <div className="flex h-full items-start gap-2">
                <span
                  className={cn(
                    "mt-1 size-2 shrink-0 rounded-full",
                    item.cancelled ? "bg-red-400" : item.kind === "note" ? "bg-amber-400" : "bg-blue-400"
                  )}
                  aria-hidden="true"
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  {/* Fixed height (not just a line-clamp max) so a one-word title and a
                      three-line title produce the same popout size — never grows/shrinks
                      with content, same as the fixed-size day cell it comes from. */}
                  <p
                    className={cn(
                      "line-clamp-3 h-12 overflow-hidden text-xs leading-snug font-semibold break-words",
                      item.cancelled && "line-through"
                    )}
                  >
                    {item.title}
                  </p>
                  {/* Same fixed-block approach as the title — 2 lines reserved so the full
                      date/time/status text is readable instead of getting ellipsis-cut. */}
                  <p className="mt-1 line-clamp-2 h-8 overflow-hidden text-[11px] break-words opacity-80">
                    {formatWeekdayDay(day.date)}
                    {item.time ? ` · ${item.time}` : ""}
                    {item.cancelled ? ` · ${t("statusCancelled")}` : ""}
                    {item.caseName ? ` · ${item.caseName}` : ""}
                  </p>
                </div>
              </div>
            </TooltipContent>
          </Tooltip>
        ))}
        {dayItems && dayItems.overflowCount > 0 && (
          <span className="text-[10px] text-muted-foreground">{t("overflowMore", { count: dayItems.overflowCount })}</span>
        )}
      </div>
    </button>
  );

  if (hasItems) return button;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent>{isPast ? t("pastDate.tooltip", { date: formatDayMonth(day.date) }) : `View or add appointments on ${formatDayMonth(day.date)}`}</TooltipContent>
    </Tooltip>
  );
}

/* ==========================================
   DISMISSIBLE INLINE ERROR BANNER
   ========================================== */
function ErrorBanner({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  const { t } = useTranslation("calendar");
  return (
    <div className="flex items-center gap-3 rounded-sm border border-red-200 bg-red-50 px-3 py-2 text-red-800 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-300" role="alert">
      <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
      <p className="text-xs">{message}</p>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" onClick={onDismiss} className="ml-auto cursor-pointer text-red-700 hover:text-red-900 dark:text-red-300 dark:hover:text-red-100" aria-label={t("dismissError")}>
            <X className="size-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent><TooltipText id="dismissError" /></TooltipContent>
      </Tooltip>
    </div>
  );
}

/* ==========================================
   MONTH GRID SKELETON
   ========================================== */
// A literal react-day-picker DOM reproduction would be fragile to keep in
// sync — this matches the fixed-weeks grid's visual weight (6 weeks x 7
// days) instead, at the same dimensions the real Calendar renders at.
function CalendarGridSkeleton() {
  return (
    <div className="flex flex-col gap-1 p-0.5">
      {Array.from({ length: 6 }).map((_, week) => (
        <div key={week} className="flex w-full items-start gap-1">
          {Array.from({ length: 7 }).map((_, day) => (
            <Skeleton key={day} className="h-[92px] flex-1 basis-0 min-w-0 rounded-xl" />
          ))}
        </div>
      ))}
    </div>
  );
}

/* ==========================================
   PLANNER PANEL (mini calendar + add form + selected day list)
   ========================================== */
function PlannerPanel({
  selectedDate,
  currentMonth,
  onSelectDay,
  onMonthChange,
  selectedAppointments,
  selectedNotes,
  initialCaseId,
  datesWithItems,
  isLoadingDay,
}: {
  selectedDate: Date | undefined;
  currentMonth: Date;
  onSelectDay: (date: Date) => void;
  onMonthChange: (month: Date) => void;
  selectedAppointments: Appointment[];
  selectedNotes: { id: string; body: string }[];
  initialCaseId: string | null;
  datesWithItems: Set<string>;
  isLoadingDay: boolean;
}) {
  const [entryType, setEntryType] = React.useState<"appointment" | "note">("appointment");
  const [title, setTitle] = React.useState("");
  const [startTime, setStartTime] = React.useState("");
  const [endTime, setEndTime] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [notifyEmail, setNotifyEmail] = React.useState("");
  const [caseId, setCaseId] = React.useState(initialCaseId ?? "");
  const [reminderLeadMinutes, setReminderLeadMinutes] = React.useState("");
  const [noteBody, setNoteBody] = React.useState("");
  const [formError, setFormError] = React.useState<string | null>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  // Only used while editing: the day the appointment is being moved to (starts as its own day).
  const [editDate, setEditDate] = React.useState<Date | undefined>(undefined);
  const [editDateOpen, setEditDateOpen] = React.useState(false);
  // The appointment's day before this edit, so it stays pickable even if it's now in the past.
  const [editOriginalDate, setEditOriginalDate] = React.useState<string | null>(null);
  const [editOriginalStartTime, setEditOriginalStartTime] = React.useState<string | null>(null);
  const [editOriginalReminder, setEditOriginalReminder] = React.useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = React.useState<string | null>(null);
  const [modalOpen, setModalOpen] = React.useState(false);
  // Set by a submit with a required field empty; the fields below derive their error from it.
  const [showRequired, setShowRequired] = React.useState(false);
  // The notify email was refused: by the check before saving, or by the API after it.
  const [emailInvalid, setEmailInvalid] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement>(null);
  // Appointments the one being saved clashes with; non-null shows the overlap warning.
  const [overlaps, setOverlaps] = React.useState<Appointment[] | null>(null);
  const [isCheckingOverlap, setIsCheckingOverlap] = React.useState(false);
  const { t } = useTranslation("calendar");
  const weekStartsOn = useWeekStartsOn();
  const dayPickerLocale = useDayPickerLocale();

  const createAppointment = useCreateAppointmentMutation();
  const updateAppointment = useUpdateAppointmentMutation();
  const createNote = useCreateNoteMutation();
  const updateNote = useUpdateNoteMutation();
  const deleteNote = useDeleteNoteMutation();
  const isSubmitting =
    isCheckingOverlap ||
    createAppointment.isPending || createNote.isPending || updateAppointment.isPending || updateNote.isPending;
  const casesQuery = useCasesQuery(1, 100);
  const cases = casesQuery.data?.data ?? [];
  const isPastSelected = selectedDate ? isPastDay(selectedDate) : false;
  const formDate = editingId ? editDate : selectedDate;
  const pickerDateLabel = formDate ? formatFullDate(formDate) : undefined;

  /** True when `lead` minutes before the form's start time is already past — such a reminder
   * would go out right away instead of at the chosen lead time, so it can't be picked. The
   * reminder an appointment was saved with stays allowed while its date and time are
   * untouched: it may simply have been sent already, which shouldn't block other edits. */
  function isReminderInPast(lead: string): boolean {
    if (!lead || !formDate) return false;
    // No start time yet: judge against the day's last minute — a reminder that's already past
    // even then is past whatever time gets picked (e.g. "1 day before" on today's date).
    const start = normalizeTimeString(startTime) ?? "23:59";
    const dateKey = toDateKey(formDate);
    const untouched =
      !!editingId && lead === editOriginalReminder && dateKey === editOriginalDate && start === editOriginalStartTime;
    if (untouched) return false;
    return new Date(`${dateKey}T${start}`).getTime() - Number(lead) * 60_000 <= Date.now();
  }

  /** Picking a start time pre-fills a one-hour end time when the end is empty or would
   * now fall at/before the start, so the common case is a single pick. */
  function handleStartTimeChange(next: string) {
    setStartTime(next);
    const start = toMinutes(next);
    const end = toMinutes(endTime);
    if (start !== null && (end === null || end <= start)) {
      setEndTime(toValue(Math.min(start + 60, 23 * 60 + 59)));
    }
  }

  function resetAppointmentFields() {
    setTitle("");
    setStartTime("");
    setEndTime("");
    setDescription("");
    setNotifyEmail("");
    setEmailInvalid(false);
    setCaseId(initialCaseId ?? "");
    setReminderLeadMinutes("");
    setEditingId(null);
    setEditDate(undefined);
    setEditOriginalDate(null);
    setEditOriginalStartTime(null);
    setEditOriginalReminder(null);
    setEditDateOpen(false);
  }

  function resetNoteFields() {
    setNoteBody("");
    setEditingNoteId(null);
  }

  function openCreateModal() {
    setFormError(null);
    resetAppointmentFields();
    resetNoteFields();
    setEntryType("appointment");
    setModalOpen(true);
  }

  function handleModalOpenChange(open: boolean) {
    setModalOpen(open);
    if (!open) {
      setFormError(null);
      resetAppointmentFields();
      resetNoteFields();
    }
  }

  function startEdit(appt: Appointment) {
    if (isAppointmentPast(appt)) return setFormError(t("errors.pastReadOnly"));
    setFormError(null);
    setEntryType("appointment");
    resetNoteFields();
    setEditingId(appt.id);
    setEditDate(parse(appt.date, "yyyy-MM-dd", new Date()));
    setEditOriginalDate(appt.date);
    setEditOriginalStartTime(appt.startTime);
    setEditOriginalReminder(appt.reminderLeadMinutes ? String(appt.reminderLeadMinutes) : "");
    setTitle(appt.title.slice(0, TITLE_MAX_LENGTH));
    setStartTime(appt.startTime);
    setEndTime(appt.endTime ?? "");
    setDescription((appt.description ?? "").slice(0, DESCRIPTION_MAX_LENGTH));
    setNotifyEmail(appt.notifyEmail ?? "");
    setEmailInvalid(false);
    setCaseId(appt.caseId ?? "");
    setReminderLeadMinutes(appt.reminderLeadMinutes ? String(appt.reminderLeadMinutes) : "");
    setModalOpen(true);
  }

  function startEditNote(note: { id: string; body: string }) {
    setFormError(null);
    setEntryType("note");
    resetAppointmentFields();
    setEditingNoteId(note.id);
    setNoteBody(note.body.slice(0, NOTE_MAX_LENGTH));
    setModalOpen(true);
  }

  async function setAppointmentStatus(appt: Appointment, status: string) {
    setFormError(null);
    if (isAppointmentPast(appt)) return setFormError(t("errors.pastReadOnly"));
    try {
      await updateAppointment.mutateAsync({ id: appt.id, status });
      if (editingId === appt.id) resetAppointmentFields();
    } catch {
      setFormError(t("errors.appointmentSaveFailed"));
    }
  }

  async function handleDeleteNote(note: { id: string; body: string }) {
    setFormError(null);
    if (!window.confirm(t("confirmDeleteNote"))) return;
    try {
      await deleteNote.mutateAsync(note.id);
      if (editingNoteId === note.id) resetNoteFields();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t("errors.noteDeleteFailed"));
    }
  }

  React.useEffect(() => {
    setShowRequired(false);
    setEmailInvalid(false);
  }, [modalOpen, entryType, editingId, editingNoteId]);
  const noteMissing = showRequired && !noteBody.trim();
  const titleMissing = showRequired && !title.trim();
  const startMissing = showRequired && !startTime;
  const endMissing = showRequired && !endTime;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitForm();
  }

  /** `skipOverlapCheck` is set when the user chose "Save anyway" in the overlap warning. */
  async function submitForm(skipOverlapCheck = false) {
    setFormError(null);
    if (!selectedDate) return;
    // Editing an appointment may move it to another day; everything else saves to the selected day.
    const date = editingId && entryType === "appointment" && editDate ? toDateKey(editDate) : toDateKey(selectedDate);

    if (entryType === "note") {
      if (!editingNoteId && isPastSelected) return;
      if (!noteBody.trim()) {
        setShowRequired(true);
        focusFirstInvalid(formRef.current);
        return;
      }
      try {
        if (editingNoteId) {
          await updateNote.mutateAsync({ id: editingNoteId, body: noteBody.trim() });
        } else {
          await createNote.mutateAsync({ date, body: noteBody.trim() });
        }
        resetNoteFields();
        setModalOpen(false);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : t("errors.noteSaveFailed"));
      }
      return;
    }

    // Checked with the required fields, before any request (the overlap check below is one too).
    const emailRefused = !isValidNotifyEmail(notifyEmail);
    if (!title.trim() || !startTime || !endTime || emailRefused) {
      setShowRequired(true);
      setEmailInvalid(emailRefused);
      focusFirstInvalid(formRef.current);
      return;
    }
    // Presence alone doesn't guarantee shape: <input type="time"> can fall back to free text on
    // some browsers (older/desktop Safari, some mobile browsers), letting through values like
    // "9:00 AM" or "14h30" that would otherwise reach the mutation's Date construction and throw
    // a raw, untranslated engine error. Normalizing (and zero-padding, e.g. "9:00" -> "09:00")
    // here also fixes the endAfterStart comparison below, which previously compared raw strings.
    const normalizedStart = normalizeTimeString(startTime);
    const normalizedEnd = normalizeTimeString(endTime);
    if (!normalizedStart || !normalizedEnd) return setFormError(t("errors.invalidTime"));
    if (normalizedEnd <= normalizedStart) return setFormError(t("errors.endAfterStart"));
    // isPastSelected only rules out a wholly past *day* — a same-day appointment still needs
    // its own start time checked against the clock, otherwise "today at 12:00" typed at 12:05
    // sails through unchallenged (isAppointmentPast is the same check the list view uses to
    // mark an existing appointment "Done").
    // Past appointments are read-only. The Edit button is hidden for them, but the form can stay
    // open while the start time passes, so check the saved time again here.
    if (editingId && editOriginalDate && editOriginalStartTime &&
        isAppointmentPast({ date: editOriginalDate, startTime: editOriginalStartTime })) {
      resetAppointmentFields();
      return setFormError(t("errors.pastReadOnly"));
    }
    // Moving an existing appointment (to another day or time) gets the same check as a new one —
    // nothing can be rescheduled into the past.
    const movedToAnotherDay = !!editingId && date !== editOriginalDate;
    const timeChanged = !editingId || movedToAnotherDay || normalizedStart !== editOriginalStartTime;
    if (timeChanged && isAppointmentPast({ date, startTime: normalizedStart })) {
      return setFormError(t("errors.startTimeInPast"));
    }
    if (isReminderInPast(reminderLeadMinutes)) return setFormError(t("errors.reminderInPast"));
    // Defense-in-depth: the Edit button is already hidden for cancelled appointments (it's
    // swapped for Restore below), but this form's `editingId` can outlive that — e.g. the
    // appointment gets cancelled in another tab while this form is still open. Re-check here
    // rather than trusting the button was clicked while the appointment was still editable.
    if (editingId && selectedAppointments.find((appt) => appt.id === editingId)?.status === "cancelled") {
      resetAppointmentFields();
      return setFormError(t("errors.cannotEditCancelled"));
    }
    if (!skipOverlapCheck && !(!editingId && isPastSelected)) {
      setIsCheckingOverlap(true);
      try {
        const clashes = await findOverlappingAppointments({
          date,
          startTime: normalizedStart,
          endTime: normalizedEnd,
          excludeId: editingId ?? undefined,
        });
        if (clashes.length > 0) return setOverlaps(clashes);
      } catch {
        // The check is only a courtesy warning — if it can't run, don't block the save.
      } finally {
        setIsCheckingOverlap(false);
      }
    }
    try {
      if (editingId) {
        await updateAppointment.mutateAsync({
          id: editingId,
          title: title.trim(),
          date,
          startTime: normalizedStart,
          endTime: normalizedEnd,
          description: description.trim(),
          notifyEmail: notifyEmail.trim(),
          caseId,
          reminderLeadMinutes: reminderLeadMinutes ? Number(reminderLeadMinutes) : null,
        });
        // Follow the appointment to its new day so it doesn't seem to vanish from the list.
        if (movedToAnotherDay && editDate) onSelectDay(editDate);
      } else {
        if (isPastSelected) return;
        await createAppointment.mutateAsync({
          title: title.trim(),
          date,
          startTime: normalizedStart,
          endTime: normalizedEnd,
          description: description.trim() || undefined,
          notifyEmail: notifyEmail.trim() || undefined,
          caseId: caseId || undefined,
          reminderLeadMinutes: reminderLeadMinutes ? Number(reminderLeadMinutes) : undefined,
        });
      }
      resetAppointmentFields();
      setModalOpen(false);
    } catch (err) {
      // Never the API's own text: it names internal fields ("clientEmail" must be a valid email).
      if (appointmentSaveErrorKind(err) === "invalidEmail") {
        setEmailInvalid(true);
        focusFirstInvalid(formRef.current);
      } else {
        setFormError(t("errors.appointmentSaveFailed"));
      }
    }
  }

  return (
    <>
    <Card className="w-full shrink-0 backdrop-blur-sm lg:w-[340px]" size="sm">
      <CardContent className="flex flex-col gap-4">
        <Calendar
          locale={dayPickerLocale}
          mode="single"
          selected={selectedDate}
          onSelect={(date) => date && onSelectDay(date)}
          month={currentMonth}
          onMonthChange={onMonthChange}
          weekStartsOn={weekStartsOn}
          fixedWeeks
          modifiers={{ past: isPastDay, hasEvents: (date) => datesWithItems.has(toDateKey(date)) }}
          modifiersClassNames={{
            // Muted text only — a grey disc behind every past day made the month look half-disabled.
            past: "text-muted-foreground/70",
          }}
          classNames={{
            today: "rounded-(--cell-radius) bg-accent text-accent-foreground data-[selected=true]:rounded-none",
          }}
          className="mx-auto p-0 [--cell-size:--spacing(8)]"
        />
      </CardContent>

      <CardFooter data-tour-id="cal-day" className="flex flex-col items-stretch gap-2 border-t">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[10px] font-semibold tracking-[1px] uppercase text-muted-foreground">
            {selectedDate ? formatWeekdayDay(selectedDate) : t("selectDay")}
          </p>
          {!isPastSelected && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={openCreateModal}
                  disabled={!selectedDate}
                  data-tour-id="cal-add"
                  className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40 dark:hover:bg-overlay-hover"
                  aria-label={t("addEntryTooltip")}
                >
                  <Plus className="size-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent>{t("addEntryTooltip")}</TooltipContent>
            </Tooltip>
          )}
        </div>
        {isLoadingDay ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-2 rounded-lg border border-border p-2">
                <Skeleton className="h-6 w-6 shrink-0 rounded-full" />
                <div className="flex-1 flex flex-col gap-1.5">
                  <Skeleton className="h-3 w-2/3" />
                  <Skeleton className="h-2.5 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : selectedAppointments.length === 0 && selectedNotes.length === 0 ? (
          <p className="text-xs text-muted-foreground">{t("nothingScheduledDay")}</p>
        ) : (
          <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
            {selectedAppointments.map((appt) => {
              const isCancelled = appt.status === "cancelled";
              const isDone = !isCancelled && isAppointmentPast(appt);
              return (
                <li
                  key={appt.id}
                  className={cn(
                    "flex items-start gap-2 rounded-md px-2.5 py-1.5 text-xs",
                    isCancelled
                      ? "bg-red-50 text-red-900 dark:bg-red-500/10 dark:text-red-300"
                      : isDone
                        ? "bg-green-50 text-green-900 dark:bg-green-500/10 dark:text-green-300"
                        : "bg-blue-50 text-blue-900 dark:bg-blue-500/15 dark:text-blue-300"
                  )}
                >
                  <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className={cn("font-medium", isCancelled && "line-through")}>
                      {appt.title}
                      {isCancelled && <span className="ml-1.5 font-normal">({t("statusCancelled")})</span>}
                      {isDone && <span className="ml-1.5 font-normal">({t("statusDone")})</span>}
                    </p>
                    <p
                      className={cn(
                        isCancelled ? "text-red-700 dark:text-red-300" : isDone ? "text-green-700 dark:text-green-300" : "text-blue-700 dark:text-blue-300"
                      )}
                    >
                      {appt.endTime
                        ? `${formatTime12h(appt.startTime)} – ${formatTime12h(appt.endTime)}`
                        : formatTime12h(appt.startTime)}
                    </p>
                    {appt.caseId && (
                      // Only active cases are in the picker's list — an archived/other case still
                      // shows as linked, just without its name.
                      <Link
                        href={`/homepage/case-portfolio/${appt.caseId}`}
                        className="mt-0.5 inline-flex max-w-full items-center gap-1 font-medium underline-offset-2 hover:underline"
                      >
                        <Briefcase className="size-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{cases.find((c) => c.id === appt.caseId)?.caseName ?? t("linkedCase")}</span>
                      </Link>
                    )}
                    {appt.description && <p className="mt-0.5 line-clamp-4 break-words">{appt.description}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    {isAppointmentPast(appt) ? (
                      // Past appointments (done or cancelled) are a record now: no edit,
                      // cancel or restore, same as past days not taking new items.
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="rounded p-1 opacity-60" aria-label={t("pastReadOnly")} role="img">
                            <Lock className="size-3.5" />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>{t("pastReadOnly")}</TooltipContent>
                      </Tooltip>
                    ) : isCancelled ? (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() => setAppointmentStatus(appt, "pending")}
                            className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
                            aria-label={t("restore")}
                          >
                            <RotateCcw className="size-3.5" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent>{t("restore")}</TooltipContent>
                      </Tooltip>
                    ) : (
                      <>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              onClick={() => startEdit(appt)}
                              className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
                              aria-label={t("edit")}
                            >
                              <Pencil className="size-3.5" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>{t("edit")}</TooltipContent>
                        </Tooltip>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <button
                              type="button"
                              onClick={() => setAppointmentStatus(appt, "cancelled")}
                              className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
                              aria-label={t("cancelAppointment")}
                            >
                              <Ban className="size-3.5" />
                            </button>
                          </TooltipTrigger>
                          <TooltipContent>{t("cancelAppointment")}</TooltipContent>
                        </Tooltip>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
            {selectedNotes.map((note) => (
              <li
                key={note.id}
                className="flex items-start gap-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 dark:bg-amber-500/15 dark:text-amber-300"
              >
                <StickyNote className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                <p className="min-w-0 flex-1 line-clamp-4 break-words">{note.body}</p>
                <div className="flex shrink-0 items-center gap-0.5">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => startEditNote(note)}
                        className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
                        aria-label={t("edit")}
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>{t("edit")}</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note)}
                        className="rounded p-1 hover:bg-black/5 dark:hover:bg-white/10"
                        aria-label={t("deleteNote")}
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>{t("deleteNote")}</TooltipContent>
                  </Tooltip>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardFooter>
    </Card>

    <Dialog open={modalOpen} onOpenChange={handleModalOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-md overflow-y-auto gap-3 p-5">
        <DialogHeader>
          <DialogTitle>
            {editingNoteId
              ? t("editingNote")
              : editingId
                ? t("editingAppointment")
                : t("addTo", { date: selectedDate ? formatFullDate(selectedDate) : "" })}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} ref={formRef} noValidate className="flex flex-col gap-2">
          {formError && <ErrorBanner message={formError} onDismiss={() => setFormError(null)} />}

          {!editingId && !editingNoteId && (
            <div className="flex gap-1 rounded-md border border-border p-0.5">
              <button
                type="button"
                onClick={() => setEntryType("appointment")}
                className={cn(
                  "flex-1 rounded-sm py-1 text-xs font-medium transition-colors",
                  entryType === "appointment" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent dark:hover:bg-overlay-hover"
                )}
              >
                {t("appointment")}
              </button>
              <button
                type="button"
                onClick={() => setEntryType("note")}
                className={cn(
                  "flex-1 rounded-sm py-1 text-xs font-medium transition-colors",
                  entryType === "note" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent dark:hover:bg-overlay-hover"
                )}
              >
                {t("note")}
              </button>
            </div>
          )}

          {entryType === "note" ? (
            <div className="flex flex-col gap-1">
              <label htmlFor="cal-note" className="text-xs font-medium text-foreground">
                {t("notePlaceholder")}
                <RequiredMark />
              </label>
              <textarea
                id="cal-note"
                ref={autoGrowTextarea}
                placeholder={t("notePlaceholder")}
                aria-required="true"
                aria-invalid={noteMissing}
                aria-describedby={noteMissing ? "cal-note-error" : undefined}
                value={noteBody}
                onChange={(e) => {
                  setNoteBody(e.target.value.slice(0, NOTE_MAX_LENGTH));
                  autoGrowTextarea(e.currentTarget);
                }}
                maxLength={NOTE_MAX_LENGTH}
                rows={4}
                className={cn(
                  "w-full max-h-64 resize-none overflow-y-auto rounded-md border border-border bg-transparent px-2.5 py-1 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary",
                  noteMissing && "border-danger"
                )}
              />
              {noteMissing && (
                <p id="cal-note-error" role="alert" className="text-xs text-danger">
                  {t("errors.noteRequired")}
                </p>
              )}
              <p className="self-end text-xs text-muted-foreground">
                {noteBody.length}/{NOTE_MAX_LENGTH}
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <label htmlFor="cal-title" className="text-xs font-medium text-foreground">
                  {t("titlePlaceholder")}
                  <RequiredMark />
                </label>
                <input
                  id="cal-title"
                  type="text"
                  placeholder={t("titlePlaceholder")}
                  aria-required="true"
                  aria-invalid={titleMissing}
                  aria-describedby={titleMissing ? "cal-title-error" : undefined}
                  value={title}
                  onChange={(e) => setTitle(e.target.value.slice(0, TITLE_MAX_LENGTH))}
                  maxLength={TITLE_MAX_LENGTH}
                  className={cn(
                    "w-full rounded-md border border-border bg-transparent px-2.5 py-1 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary",
                    titleMissing && "border-danger"
                  )}
                />
                {titleMissing && (
                  <p id="cal-title-error" role="alert" className="text-xs text-danger">
                    {t("errors.titleRequired")}
                  </p>
                )}
                <p className="self-end text-xs text-muted-foreground">
                  {title.length}/{TITLE_MAX_LENGTH}
                </p>
              </div>
              {editingId && (
                <Popover open={editDateOpen} onOpenChange={setEditDateOpen}>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      aria-label={t("dateLabel")}
                      className="flex w-full items-center justify-between gap-2 rounded-md border border-border bg-transparent px-2.5 py-1.5 text-sm text-foreground outline-none transition-colors focus:border-primary data-[state=open]:border-primary"
                    >
                      {editDate ? formatFullDate(editDate) : t("dateLabel")}
                      <CalendarDays className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-auto p-2">
                    <Calendar
                      locale={dayPickerLocale}
                      mode="single"
                      selected={editDate}
                      defaultMonth={editDate}
                      onSelect={(next) => {
                        if (!next) return;
                        setEditDate(next);
                        setEditDateOpen(false);
                      }}
                      weekStartsOn={weekStartsOn}
                      // Past days can't be picked, except the day the appointment is already on.
                      disabled={(day) => isPastDay(day) && toDateKey(day) !== editOriginalDate}
                      className="p-0 [--cell-size:--spacing(8)]"
                    />
                  </PopoverContent>
                </Popover>
              )}
              <div className="flex gap-2">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-xs font-medium text-foreground">
                    {t("startTime")}
                    <RequiredMark />
                  </span>
                  <TimePicker
                    value={startTime}
                    onChange={handleStartTimeChange}
                    placeholder={t("startTime")}
                    aria-label={t("startTime")}
                    dateLabel={pickerDateLabel}
                    invalid={startMissing}
                  />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-xs font-medium text-foreground">
                    {t("endTime")}
                    <RequiredMark />
                  </span>
                  <TimePicker
                    value={endTime}
                    onChange={setEndTime}
                    placeholder={t("endTime")}
                    aria-label={t("endTime")}
                    dateLabel={pickerDateLabel}
                    minTime={startTime || undefined}
                    showDuration
                    align="end"
                    invalid={endMissing}
                  />
                </div>
              </div>
              {(startMissing || endMissing) && (
                <p role="alert" className="text-xs text-danger">
                  {t("errors.timeRequired")}
                </p>
              )}
              {(() => {
                // Guidance shown in our own styling instead of a `min` attribute — a `min` on
                // the end-time input works, but Chrome pops up its own native constraint
                // bubble ("Value must be X or later") mid-edit, outside the app's control and
                // inconsistent with the rest of the UI. This is purely informational; the
                // actual enforcement still happens via the endAfterStart check on submit.
                const normalizedStartHint = normalizeTimeString(startTime);
                if (!normalizedStartHint) return null;
                return (
                  <p className="text-xs text-muted-foreground">
                    {t("endTimeHint", { time: formatTime12h(normalizedStartHint) })}
                  </p>
                );
              })()}
              <div className="flex flex-col gap-1">
                <label htmlFor="cal-notify-email" className="text-xs font-medium text-foreground">
                  {t("notifyEmailLabel")}
                </label>
                <input
                  id="cal-notify-email"
                  type="email"
                  placeholder={t("notifyEmailPlaceholder")}
                  aria-invalid={emailInvalid}
                  aria-describedby={emailInvalid ? "cal-notify-email-error" : undefined}
                  value={notifyEmail}
                  onChange={(e) => {
                    setNotifyEmail(e.target.value);
                    setEmailInvalid(false);
                  }}
                  className={cn(
                    "w-full rounded-md border border-border bg-transparent px-2.5 py-1 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary",
                    emailInvalid && "border-danger"
                  )}
                />
                {emailInvalid && (
                  <p id="cal-notify-email-error" role="alert" className="text-xs text-danger">
                    {t("errors.invalidEmail")}
                  </p>
                )}
              </div>
              <CustomSelect
                value={caseId}
                onChange={setCaseId}
                options={[
                  { value: "", label: t("noCase") },
                  ...cases.map((c) => ({ value: c.id, label: c.caseName })),
                ]}
              />
              <CustomSelect
                value={reminderLeadMinutes}
                onChange={setReminderLeadMinutes}
                triggerTooltip={t("reminderLabel")}
                options={[
                  { value: "", label: t("reminderNone") },
                  { value: "1440", label: t("reminder1Day") },
                  { value: "2880", label: t("reminder2Days") },
                  { value: "4320", label: t("reminder3Days") },
                  { value: "7200", label: t("reminder5Days") },
                  { value: "10080", label: t("reminder1Week") },
                ].map((option) =>
                  isReminderInPast(option.value) ? { ...option, disabled: true, hint: t("reminderPassed") } : option
                )}
              />
              {/* Picked while valid, then the date/time moved closer: flag it before Save does. */}
              {isReminderInPast(reminderLeadMinutes) && (
                <p className="text-xs text-amber-700 dark:text-amber-300">{t("errors.reminderInPast")}</p>
              )}
              <div className="flex flex-col gap-1">
                <textarea
                  ref={autoGrowTextarea}
                  placeholder={t("descriptionPlaceholder")}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value.slice(0, DESCRIPTION_MAX_LENGTH));
                    autoGrowTextarea(e.currentTarget);
                  }}
                  maxLength={DESCRIPTION_MAX_LENGTH}
                  rows={2}
                  className="w-full max-h-64 resize-none overflow-y-auto rounded-md border border-border bg-transparent px-2.5 py-1 text-sm text-foreground outline-none placeholder:text-muted-foreground focus:border-primary"
                />
                <p className="self-end text-xs text-muted-foreground">
                  {description.length}/{DESCRIPTION_MAX_LENGTH}
                </p>
              </div>
            </>
          )}

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                {t("cancel")}
              </Button>
            </DialogClose>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button type="submit" disabled={!selectedDate || isSubmitting}>
                  {isSubmitting
                    ? t("saving")
                    : editingId || editingNoteId
                      ? t("saveChanges")
                      : entryType === "note"
                        ? t("addNote")
                        : t("addAppointment")}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {editingId
                  ? "Save changes to this appointment"
                  : editingNoteId
                    ? "Save changes to this note"
                    : entryType === "note"
                      ? "Save this note to the selected day"
                      : "Save this appointment to the selected day"}
              </TooltipContent>
            </Tooltip>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>

    {/* Opens over the appointment form when the new time clashes with others on that day. The
        form stays open underneath, so "Change time" just drops back to it. */}
    <Dialog open={overlaps !== null} onOpenChange={(open) => !open && setOverlaps(null)}>
      <DialogContent className="max-w-sm gap-4 p-5">
        <DialogHeader className="items-center text-center">
          <span className="mb-1 flex size-11 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </span>
          <DialogTitle>{t("overlap.title")}</DialogTitle>
          <p className="text-sm text-muted-foreground">
            {overlaps?.length === 1
              ? t("overlap.descriptionSingle", { title: overlaps[0]!.title })
              : t("overlap.descriptionMultiple", { count: overlaps?.length ?? 0 })}
          </p>
        </DialogHeader>

        <ul className="flex max-h-48 flex-col gap-1.5 overflow-y-auto">
          {overlaps?.map((appt) => (
            <li
              key={appt.id}
              className="flex items-start gap-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-sm text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"
            >
              <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate font-medium">{appt.title}</p>
                <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
                  {formatTime12h(appt.startTime)}
                  {appt.endTime ? ` – ${formatTime12h(appt.endTime)}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ul>

        <DialogFooter className="gap-2 sm:justify-center">
          <Button type="button" variant="outline" onClick={() => setOverlaps(null)}>
            {t("overlap.changeTime")}
          </Button>
          <Button
            type="button"
            disabled={isSubmitting}
            onClick={() => {
              setOverlaps(null);
              void submitForm(true);
            }}
          >
            {t("overlap.saveAnyway")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}

/* ==========================================
   MAIN CALENDAR PAGE
   ========================================== */
export default function CalendarPage() {
  const { t } = useTranslation("calendar");
  const searchParams = useSearchParams();
  const initialCaseId = searchParams.get("caseId");
  // Notification links (see EventSvc.create / EventReminderQueue) carry the appointment's own
  // dateTime as an ISO string so a click lands on that day instead of always today's date.
  // Only read on mount, matching initialCaseId above — a later change to the URL's `date`
  // param without a remount (there isn't one, in practice) won't re-trigger this.
  function initialDateFromParam(): Date {
    const param = searchParams.get("date");
    if (!param) return new Date();
    const parsed = new Date(param);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }
  const [currentMonth, setCurrentMonth] = React.useState<Date>(() => startOfMonth(initialDateFromParam()));
  const weekStartsOn = useWeekStartsOn();
  const dayPickerLocale = useDayPickerLocale();
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(initialDateFromParam);

  const from = toDateKey(startOfMonth(currentMonth));
  const to = toDateKey(endOfMonth(currentMonth));

  const appointmentsQuery = useAppointmentsQuery(from, to);
  const appointments = appointmentsQuery.data ?? [];
  const notesQuery = useNotesQuery(from, to);
  const notes = notesQuery.data ?? [];
  // Same query (and cache entry) as the appointment form's case picker, so this costs no extra request.
  const casesQuery = useCasesQuery(1, 100);
  const caseNameById = React.useMemo(
    () => new Map((casesQuery.data?.data ?? []).map((c) => [c.id, c.caseName])),
    [casesQuery.data]
  );
  const showCalendarSkeleton = useDelayedLoading(appointmentsQuery.isLoading || notesQuery.isLoading);

  const handleSelectDay = React.useCallback(
    (date: Date) => {
      setSelectedDate(date);
      if (!isSameMonth(date, currentMonth)) {
        setCurrentMonth(startOfMonth(date));
      }
    },
    [currentMonth]
  );

  const itemsByDate = React.useMemo(() => {
    const grouped = new Map<string, DayItem[]>();

    for (const appt of appointments) {
      const list = grouped.get(appt.date) ?? [];
      list.push({
        id: appt.id,
        title: appt.title,
        time: formatTime12h(appt.startTime),
        sortKey: appt.startTime,
        kind: "appointment",
        cancelled: appt.status === "cancelled",
        caseName: appt.caseId ? (caseNameById.get(appt.caseId) ?? t("linkedCase")) : null,
      });
      grouped.set(appt.date, list);
    }

    for (const note of notes) {
      const list = grouped.get(note.date) ?? [];
      list.push({
        id: note.id,
        title: note.body,
        time: null,
        // Notes have no time, so they always sort after the day's appointments.
        sortKey: "24:00",
        kind: "note",
      });
      grouped.set(note.date, list);
    }

    const result = new Map<string, DayItems>();
    for (const [date, list] of grouped) {
      list.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
      result.set(date, {
        visible: list.slice(0, MAX_VISIBLE_PER_DAY),
        overflowCount: Math.max(0, list.length - MAX_VISIBLE_PER_DAY),
      });
    }
    return result;
  }, [appointments, notes, caseNameById, t]);

  const datesWithItems = React.useMemo(() => new Set(itemsByDate.keys()), [itemsByDate]);

  // Cancelled appointments still render (struck through) on the grid, but they aren't
  // part of the month's schedule, so the header count leaves them out.
  const activeAppointmentCount = React.useMemo(
    () => appointments.filter((a) => a.status !== "cancelled").length,
    [appointments]
  );

  const selectedDateKey = selectedDate ? toDateKey(selectedDate) : null;
  const selectedAppointments = React.useMemo(
    () =>
      appointments
        .filter((a) => a.date === selectedDateKey)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [appointments, selectedDateKey]
  );
  const selectedNotes = React.useMemo(
    () => notes.filter((n) => n.date === selectedDateKey),
    [notes, selectedDateKey]
  );

  return (
    <PageShell>
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 md:px-16 pb-6 pt-24">
        {/* One row: title, subtitle, then the month's count pushed to the far end. Wraps on
            narrow screens rather than squeezing the subtitle. */}
        <div className="mb-8 flex flex-wrap items-baseline gap-x-5 gap-y-2">
          <h1 className="font-['Libre_Caslon_Text'] text-[23px] sm:text-[clamp(28px,2.8vw,38px)] font-light leading-none tracking-[-0.02em] text-foreground">
            {t("title")}
          </h1>
          <p className="min-w-0 text-[13px] text-muted-foreground sm:text-[15px]">{t("subtitle")}</p>
          <span className="flex shrink-0 items-center gap-2 self-center rounded-full border border-border bg-card px-3 py-1.5 text-[10px] font-semibold tracking-[1.2px] uppercase text-muted-foreground sm:ml-auto">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-gold" aria-hidden="true" />
            {t("monthAppointmentCount", { count: activeAppointmentCount })}
          </span>
        </div>

        <div className="flex flex-col items-start gap-6 lg:flex-row">
          <PlannerPanel
            selectedDate={selectedDate}
            currentMonth={currentMonth}
            onSelectDay={handleSelectDay}
            onMonthChange={setCurrentMonth}
            selectedAppointments={selectedAppointments}
            selectedNotes={selectedNotes}
            initialCaseId={initialCaseId}
            datesWithItems={datesWithItems}
            isLoadingDay={showCalendarSkeleton}
          />

          {/* Desktop/tablet only — PlannerPanel's own calendar grid + selected-day list above
              already covers mobile's date-picking and "what's on this day" needs, so this
              month-grid + agenda pairing would otherwise just repeat the same day's notes. */}
          <Card className="hidden w-full flex-1 backdrop-blur-sm md:block">
            {/* Three equal-sided columns so the month stays centred whether or not Today / the
                error pill are showing on the right. */}
            <CardHeader className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-border px-6 py-4">
              <span aria-hidden="true" />
              <CardTitle className="text-center font-['Libre_Caslon_Text'] text-[22px] font-normal tracking-[-0.01em]">
                {formatMonthYear(currentMonth)}
              </CardTitle>
              {/* Month arrows live on the left card's calendar only; this is just the jump back. */}
              <div className="flex items-center justify-end gap-2">
                {!isSameMonth(currentMonth, new Date()) && (
                  <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => handleSelectDay(new Date())}>
                    {t("today")}
                  </Button>
                )}

              {(appointmentsQuery.isError || notesQuery.isError) && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-full border border-red-200 bg-red-50 py-1 pl-3 pr-1 text-xs text-red-700 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-300"
                >
                  <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{t("errors.loadFailed")}</span>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => {
                          appointmentsQuery.refetch();
                          notesQuery.refetch();
                        }}
                        className="flex items-center gap-1 rounded-full px-2 py-0.5 font-medium text-red-700 transition-colors hover:bg-red-100 hover:text-red-900 dark:text-red-200 dark:hover:bg-red-500/20 dark:hover:text-white"
                      >
                        <RotateCw className="size-3" aria-hidden="true" />
                        {t("retry")}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent><TooltipText id="retryMonthSchedule" /></TooltipContent>
                  </Tooltip>
                </div>
              )}
              </div>
            </CardHeader>
            <CardContent data-tour-id="cal-grid" className="p-0 md:px-5 md:pt-4 md:pb-5">
              {showCalendarSkeleton ? (
                <CalendarGridSkeleton />
              ) : (
              <CalendarItemsContext.Provider value={{ itemsByDate, selectedDate, onSelectDay: handleSelectDay }}>
                <Calendar
                  locale={dayPickerLocale}
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => date && handleSelectDay(date)}
                  month={currentMonth}
                  onMonthChange={setCurrentMonth}
                  weekStartsOn={weekStartsOn}
                  showOutsideDays
                  fixedWeeks
                  components={{ DayButton: CalendarDayCell }}
                  modifiers={{ past: isPastDay }}
                  classNames={{
                    nav: "hidden",
                    month_caption: "hidden",
                    day: "flex-1 basis-0 min-w-0 max-w-full self-start overflow-hidden p-0.5 align-top",
                    weekday: "flex-1 pb-1 text-[10px] font-semibold uppercase tracking-[1.2px] text-muted-foreground",
                    week: "mt-1 flex w-full items-start",
                    // table-fixed pins each column to an equal share of the table's own width
                    // (set once, by the table itself — not by any cell's content). Without it,
                    // the browser's table auto-layout still sizes columns from each cell's
                    // *unconstrained* content width (a <td> stays a table-layout participant for
                    // width purposes even once its display is overridden to flex), so one long,
                    // unwrapped appointment/note title was enough to blow a single column wide
                    // and shove the rest of the week off-screen — the flex-1/min-w-0 overrides on
                    // "day" alone couldn't prevent that.
                    month_grid: "w-full table-fixed border-collapse",
                    today: "",
                  }}
                  className="w-full p-0"
                />
              </CalendarItemsContext.Provider>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </PageShell>
  );
}
