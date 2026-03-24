"use client";

import { useEffect, useState } from "react";
import { SignOutButton } from "@/components/sign-out-button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  buildSpecialCalendarOccasions,
  daysBetween,
  daysSince,
  FollowUp,
  followUpSeed,
  formatLongDate,
  getTodayDate,
  getTodayIso,
  Interaction,
  interactionSeed,
  Occasion,
  occasionSeed,
  peopleSeed,
  Person,
  scorePerson,
  SpecialCalendarOccasion,
} from "@/lib/warmly-data";

type PersonForm = Omit<Person, "id" | "lastContacted">;

type PersonDraft = Omit<PersonForm, "phone"> & {
  countryCode: string;
  phoneNumber: string;
};

type InteractionDraft = Pick<Interaction, "type" | "date" | "summary" | "notes">;

type FollowUpDraft = Pick<FollowUp, "title" | "dueDate" | "note" | "status">;

type OccasionWithPerson = {
  id: string;
  title: string;
  date: string;
  kind: Occasion["kind"] | SpecialCalendarOccasion["kind"];
  personId?: string;
  daysAway: number;
  person?: Person;
  audienceLabel: string;
};

type FollowUpWithPerson = FollowUp & {
  person?: Person;
};

type CalendarEntry = {
  id: string;
  title: string;
  date: string;
  subtitle: string;
  badge: string;
  variant: "occasion" | "holiday" | "follow-up";
};

type LoadedWarmlyData = {
  people: Person[];
  interactions: Interaction[];
  followUps: FollowUp[];
  occasions: Occasion[];
};

type RadarTab = "All" | Person["priority"];
const radarTabs: RadarTab[] = ["All", "High", "Medium", "Low"];

const TODAY_ISO = getTodayIso();
const TODAY = getTodayDate();

const countryCodeOptions = [
  { label: "Argentina (+54)", value: "+54" },
  { label: "Australia (+61)", value: "+61" },
  { label: "Austria (+43)", value: "+43" },
  { label: "Azerbaijan (+994)", value: "+994" },
  { label: "Belgium (+32)", value: "+32" },
  { label: "Brazil (+55)", value: "+55" },
  { label: "Bulgaria (+359)", value: "+359" },
  { label: "Canada (+1)", value: "+1" },
  { label: "Chile (+56)", value: "+56" },
  { label: "China (+86)", value: "+86" },
  { label: "Czech Republic (+420)", value: "+420" },
  { label: "Denmark (+45)", value: "+45" },
  { label: "Egypt (+20)", value: "+20" },
  { label: "Finland (+358)", value: "+358" },
  { label: "France (+33)", value: "+33" },
  { label: "Germany (+49)", value: "+49" },
  { label: "Georgia (+995)", value: "+995" },
  { label: "Greece (+30)", value: "+30" },
  { label: "Hungary (+36)", value: "+36" },
  { label: "Iceland (+354)", value: "+354" },
  { label: "India (+91)", value: "+91" },
  { label: "Indonesia (+62)", value: "+62" },
  { label: "Ireland (+353)", value: "+353" },
  { label: "Italy (+39)", value: "+39" },
  { label: "Japan (+81)", value: "+81" },
  { label: "Malaysia (+60)", value: "+60" },
  { label: "Mexico (+52)", value: "+52" },
  { label: "Netherlands (+31)", value: "+31" },
  { label: "New Zealand (+64)", value: "+64" },
  { label: "Norway (+47)", value: "+47" },
  { label: "Pakistan (+92)", value: "+92" },
  { label: "Poland (+48)", value: "+48" },
  { label: "Portugal (+351)", value: "+351" },
  { label: "Qatar (+974)", value: "+974" },
  { label: "Romania (+40)", value: "+40" },
  { label: "Russia (+7)", value: "+7" },
  { label: "Saudi Arabia (+966)", value: "+966" },
  { label: "Singapore (+65)", value: "+65" },
  { label: "South Africa (+27)", value: "+27" },
  { label: "South Korea (+82)", value: "+82" },
  { label: "Spain (+34)", value: "+34" },
  { label: "Sweden (+46)", value: "+46" },
  { label: "Switzerland (+41)", value: "+41" },
  { label: "Thailand (+66)", value: "+66" },
  { label: "Turkey (+90)", value: "+90" },
  { label: "Ukraine (+380)", value: "+380" },
  { label: "United Arab Emirates (+971)", value: "+971" },
  { label: "United Kingdom (+44)", value: "+44" },
  { label: "United States (+1)", value: "+1" },
];

function createDefaultPersonForm(): PersonDraft {
  return {
    name: "",
    relation: "",
    birthday: "",
    preferredContact: "Text",
    priority: "Medium",
    notes: "",
    countryCode: "+90",
    phoneNumber: "",
  };
}

function createDefaultInteractionDraft(): InteractionDraft {
  return {
    type: "Text",
    date: TODAY_ISO,
    summary: "",
    notes: "",
  };
}

function createDefaultFollowUpDraft(): FollowUpDraft {
  return {
    title: "",
    dueDate: TODAY_ISO,
    note: "",
    status: "Due",
  };
}

const priorityClasses = {
  High: "bg-rose-100 text-rose-700",
  Medium: "bg-amber-100 text-amber-700",
  Low: "bg-emerald-100 text-emerald-700",
};

type WarmlyAppProps = {
  hasSupabaseConnection: boolean;
  supabaseProjectHost: string;
  userEmail: string;
};

export function WarmlyApp({
  hasSupabaseConnection,
  supabaseProjectHost,
  userEmail,
}: WarmlyAppProps) {
  const supabase = getSupabaseBrowserClient();
  const [people, setPeople] = useState<Person[]>([]);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [occasions, setOccasions] = useState<Occasion[]>([]);
  const [selectedPersonId, setSelectedPersonId] = useState<string>("");
  const [deleteTarget, setDeleteTarget] = useState<Person | null>(null);
  const [personForm, setPersonForm] = useState<PersonDraft>(createDefaultPersonForm);
  const [editingInteractionId, setEditingInteractionId] = useState<string | null>(null);
  const [interactionDraft, setInteractionDraft] = useState<InteractionDraft | null>(null);
  const [editingFollowUpId, setEditingFollowUpId] = useState<string | null>(null);
  const [followUpDraft, setFollowUpDraft] = useState<FollowUpDraft | null>(null);
  const [isAddingInteraction, setIsAddingInteraction] = useState(false);
  const [isAddingFollowUp, setIsAddingFollowUp] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => `${TODAY_ISO.slice(0, 7)}-01`);
  const [exportMessage, setExportMessage] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSavingPerson, setIsSavingPerson] = useState(false);
  const [activeRadarPriority, setActiveRadarPriority] = useState<RadarTab>("All");

  const rankedContacts = [...people]
    .map((person) => ({ ...person, score: scorePerson(person, followUps, occasions) }))
    .sort((a, b) => b.score - a.score);
  const visibleRankedContacts =
    activeRadarPriority === "All"
      ? rankedContacts
      : rankedContacts.filter((person) => person.priority === activeRadarPriority);
  const selectedPerson = people.find((person) => person.id === selectedPersonId) ?? rankedContacts[0];
  const selectedTimeline = interactions
    .filter((interaction) => interaction.personId === selectedPerson?.id)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  const selectedFollowUps = followUps
    .filter((followUp) => followUp.personId === selectedPerson?.id)
    .sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));
  const upcomingFollowUps: FollowUpWithPerson[] = [...followUps]
    .map((followUp) => ({
      ...followUp,
      person: people.find((person) => person.id === followUp.personId),
    }))
    .sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));
  const calendarYear = Number(calendarMonth.slice(0, 4));
  const computedHolidayOccasions = buildSpecialCalendarOccasions(TODAY.getFullYear(), Math.max(TODAY.getFullYear() + 1, calendarYear));
  const personalUpcomingOccasions: OccasionWithPerson[] = [...occasions]
    .map((occasion) => {
      const person = people.find((entry) => entry.id === occasion.personId);

      return {
        ...occasion,
        daysAway: daysBetween(TODAY, occasion.date),
        person,
        audienceLabel: person?.name ?? "Personal event",
      };
    })
    .filter((occasion) => occasion.daysAway >= 0);
  const holidayUpcomingOccasions: OccasionWithPerson[] = computedHolidayOccasions
    .map((occasion) => ({
      ...occasion,
      daysAway: daysBetween(TODAY, occasion.date),
      audienceLabel: occasion.audience,
    }))
    .filter((occasion) => occasion.daysAway >= 0);
  const allUpcomingOccasions: OccasionWithPerson[] = [...personalUpcomingOccasions, ...holidayUpcomingOccasions]
    .sort((a, b) => a.daysAway - b.daysAway);
  const upcomingOccasions = allUpcomingOccasions.slice(0, 4);
  const calendarTitle = formatCalendarMonth(calendarMonth);
  const calendarDays = buildCalendarDays(calendarMonth);
  const visibleCalendarOccasions = allUpcomingOccasions.filter((occasion) =>
    occasion.date.startsWith(calendarMonth.slice(0, 7)),
  );
  const visibleCalendarFollowUps = upcomingFollowUps.filter((followUp) => followUp.dueDate.startsWith(calendarMonth.slice(0, 7)));
  const visibleCalendarEntries: CalendarEntry[] = [
    ...visibleCalendarOccasions.map((occasion) => ({
      id: occasion.id,
      title: occasion.title,
      date: occasion.date,
      subtitle: occasion.audienceLabel,
      badge: occasion.kind,
      variant: occasion.kind === "Holiday" ? ("holiday" as const) : ("occasion" as const),
    })),
    ...visibleCalendarFollowUps.map((followUp) => ({
      id: followUp.id,
      title: followUp.title,
      date: followUp.dueDate,
      subtitle: followUp.person?.name ?? "Unknown contact",
      badge: `Follow-up · ${followUp.status}`,
      variant: "follow-up" as const,
    })),
  ].sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : a.variant.localeCompare(b.variant)));

  function applyLoadedData(data: LoadedWarmlyData) {
    setPeople(data.people);
    setInteractions(data.interactions);
    setFollowUps(data.followUps);
    setOccasions(data.occasions);
    setSelectedPersonId(data.people[0]?.id ?? "");
  }

  useEffect(() => {
    let isCancelled = false;

    async function hydrateApp() {
      setIsLoadingData(true);
      setSyncError(null);

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (isCancelled) {
        return;
      }

      if (authError || !user) {
        setSyncError(authError ? "Could not load your account." : null);
        setIsLoadingData(false);
        return;
      }

      setCurrentUserId(user.id);

      const loadedData = await loadWarmlyData(supabase, user.id);
      if (isCancelled) {
        return;
      }

      if (!loadedData) {
        setSyncError("Could not load your saved relationship data.");
        setIsLoadingData(false);
        return;
      }

      if (!loadedData.people.length) {
        if (isSeedInProgress(user.id, supabaseProjectHost)) {
          const awaitedData = await waitForSeededData(supabase, user.id, supabaseProjectHost);
          if (isCancelled) {
            return;
          }

          if (awaitedData) {
            applyLoadedData(awaitedData);
            setIsLoadingData(false);
            return;
          }
        }

        setSeedInProgress(user.id, supabaseProjectHost, true);
        const seeded = await seedWarmlyData(supabase, user.id);
        setSeedInProgress(user.id, supabaseProjectHost, false);
        if (isCancelled) {
          return;
        }

        if (!seeded) {
          setSyncError("Could not prepare your starter data.");
          setIsLoadingData(false);
          return;
        }

        const reloadedData = await loadWarmlyData(supabase, user.id);
        if (isCancelled) {
          return;
        }

        if (!reloadedData) {
          setSyncError("Could not load your saved relationship data.");
          setIsLoadingData(false);
          return;
        }

        applyLoadedData(reloadedData);
        setIsLoadingData(false);
        return;
      }

      applyLoadedData(loadedData);
      setIsLoadingData(false);
    }

    void hydrateApp();

    return () => {
      isCancelled = true;
    };
  }, [supabase, supabaseProjectHost]);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setCurrentUserId(session?.user?.id ?? null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase]);

  async function handlePersonCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSyncError(null);
    setIsSavingPerson(true);

    let userId = currentUserId;
    if (!userId) {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setSyncError(getReadableSyncError(authError?.message ?? "Could not confirm your signed-in account. Please refresh and try again."));
        setIsSavingPerson(false);
        return;
      }

      userId = user.id;
      setCurrentUserId(user.id);
    }

    const { data: insertedPersonRow, error: personError } = await supabase
      .from("people")
      .insert({
        user_id: userId,
        name: personForm.name.trim(),
        relation: personForm.relation.trim(),
        country_code: personForm.countryCode,
        phone_number: personForm.phoneNumber,
        birthday: personForm.birthday || null,
        preferred_contact: personForm.preferredContact,
        priority: personForm.priority,
        notes: personForm.notes.trim(),
        last_contacted_at: `${TODAY_ISO}T00:00:00Z`,
      })
      .select("*")
      .single();

    if (personError || !insertedPersonRow) {
      setSyncError(getReadableSyncError(personError?.message ?? "Could not save that contact."));
      setIsSavingPerson(false);
      return;
    }

    const person = mapPersonRow(insertedPersonRow);
    setPeople((current) => [person, ...current]);
    setSelectedPersonId(person.id);

    if (person.birthday) {
      const { data: insertedOccasionRow } = await supabase
        .from("occasions")
        .insert({
          user_id: userId,
          person_id: person.id,
          title: "Birthday",
          occasion_date: `${new Date().getFullYear()}${person.birthday.slice(4)}`,
          kind: "Birthday",
        })
        .select("*")
        .single();

      if (insertedOccasionRow) {
        setOccasions((current) => [mapOccasionRow(insertedOccasionRow), ...current]);
      }
    }

    setPersonForm(createDefaultPersonForm());
    setIsSavingPerson(false);
  }

  function formatPhoneNumber(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 10);
    const parts = [
      digits.slice(0, 3),
      digits.slice(3, 6),
      digits.slice(6, 8),
      digits.slice(8, 10),
    ].filter(Boolean);

    return parts.join(" ");
  }

  async function toggleFollowUpStatus(id: string) {
    const currentItem = followUps.find((item) => item.id === id);
    if (!currentItem) return;

    const nextStatus = currentItem.status === "Done" ? "Due" : "Done";
    setSyncError(null);

    const { error } = await supabase
      .from("follow_ups")
      .update({
        status: nextStatus,
      })
      .eq("id", id);

    if (error) {
      setSyncError("Could not update that reminder.");
      return;
    }

    setFollowUps((current) =>
      current.map((item) => (item.id === id ? { ...item, status: nextStatus } : item)),
    );
  }

  function startInteractionEdit(entry: Interaction) {
    setIsAddingInteraction(false);
    setEditingInteractionId(entry.id);
    setInteractionDraft({
      type: entry.type,
      date: entry.date,
      summary: entry.summary,
      notes: entry.notes,
    });
  }

  function cancelInteractionEdit() {
    setEditingInteractionId(null);
    setInteractionDraft(null);
  }

  function startInteractionCreate() {
    setEditingInteractionId(null);
    setInteractionDraft(createDefaultInteractionDraft());
    setIsAddingInteraction(true);
  }

  function cancelInteractionCreate() {
    setIsAddingInteraction(false);
    setInteractionDraft(null);
  }

  async function saveInteractionEdit(event: React.FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    if (!interactionDraft) return;

    setSyncError(null);

    const { error } = await supabase
      .from("interactions")
      .update({
        type: interactionDraft.type,
        interaction_at: `${interactionDraft.date}T00:00:00Z`,
        summary: interactionDraft.summary,
        notes: interactionDraft.notes,
      })
      .eq("id", id);

    if (error) {
      setSyncError("Could not update that memory.");
      return;
    }

    setInteractions((current) =>
      current.map((item) => (item.id === id ? { ...item, ...interactionDraft } : item)),
    );
    cancelInteractionEdit();
  }

  async function deleteInteraction(id: string) {
    setSyncError(null);

    const { error } = await supabase.from("interactions").delete().eq("id", id);
    if (error) {
      setSyncError(getReadableSyncError(error.message || "Could not delete that memory."));
      return;
    }

    setInteractions((current) => current.filter((item) => item.id !== id));

    if (editingInteractionId === id) {
      cancelInteractionEdit();
    }
  }

  async function createInteraction(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!interactionDraft || !selectedPerson || !currentUserId) return;

    setSyncError(null);
    const nextLastContactedAt = `${interactionDraft.date}T00:00:00Z`;

    const { data: insertedInteractionRow, error } = await supabase
      .from("interactions")
      .insert({
        user_id: currentUserId,
        person_id: selectedPerson.id,
        type: interactionDraft.type,
        interaction_at: nextLastContactedAt,
        summary: interactionDraft.summary,
        notes: interactionDraft.notes,
      })
      .select("*")
      .single();

    if (error || !insertedInteractionRow) {
      setSyncError("Could not save that memory.");
      return;
    }

    const { error: personUpdateError } = await supabase
      .from("people")
      .update({
        last_contacted_at: nextLastContactedAt,
      })
      .eq("id", selectedPerson.id);

    if (personUpdateError) {
      setSyncError("Saved the memory, but could not refresh the last contact date.");
      return;
    }

    setInteractions((current) => [mapInteractionRow(insertedInteractionRow), ...current]);
    setPeople((current) =>
      current.map((person) =>
        person.id === selectedPerson.id ? { ...person, lastContacted: interactionDraft.date } : person,
      ),
    );
    cancelInteractionCreate();
  }

  function startFollowUpEdit(item: FollowUp) {
    setIsAddingFollowUp(false);
    setEditingFollowUpId(item.id);
    setFollowUpDraft({
      title: item.title,
      dueDate: item.dueDate,
      note: item.note,
      status: item.status,
    });
  }

  function cancelFollowUpEdit() {
    setEditingFollowUpId(null);
    setFollowUpDraft(null);
  }

  function startFollowUpCreate() {
    setEditingFollowUpId(null);
    setFollowUpDraft(createDefaultFollowUpDraft());
    setIsAddingFollowUp(true);
  }

  function cancelFollowUpCreate() {
    setIsAddingFollowUp(false);
    setFollowUpDraft(null);
  }

  async function saveFollowUpEdit(event: React.FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    if (!followUpDraft) return;

    setSyncError(null);

    const { error } = await supabase
      .from("follow_ups")
      .update({
        title: followUpDraft.title,
        due_at: `${followUpDraft.dueDate}T00:00:00Z`,
        note: followUpDraft.note,
        status: followUpDraft.status,
      })
      .eq("id", id);

    if (error) {
      setSyncError("Could not update that reminder.");
      return;
    }

    setFollowUps((current) =>
      current.map((item) => (item.id === id ? { ...item, ...followUpDraft } : item)),
    );
    cancelFollowUpEdit();
  }

  async function deleteFollowUp(id: string) {
    setSyncError(null);

    const { error } = await supabase.from("follow_ups").delete().eq("id", id);
    if (error) {
      setSyncError(getReadableSyncError(error.message || "Could not delete that reminder."));
      return;
    }

    setFollowUps((current) => current.filter((item) => item.id !== id));

    if (editingFollowUpId === id) {
      cancelFollowUpEdit();
    }
  }

  async function createFollowUp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!followUpDraft || !selectedPerson || !currentUserId) return;

    setSyncError(null);

    const { data: insertedFollowUpRow, error } = await supabase
      .from("follow_ups")
      .insert({
        user_id: currentUserId,
        person_id: selectedPerson.id,
        title: followUpDraft.title,
        due_at: `${followUpDraft.dueDate}T00:00:00Z`,
        note: followUpDraft.note,
        status: followUpDraft.status,
      })
      .select("*")
      .single();

    if (error || !insertedFollowUpRow) {
      setSyncError("Could not save that reminder.");
      return;
    }

    setFollowUps((current) => [mapFollowUpRow(insertedFollowUpRow), ...current]);
    cancelFollowUpCreate();
  }

  function shiftCalendarMonth(direction: number) {
    setCalendarMonth((current) => shiftMonth(current, direction));
    setExportMessage(null);
  }

  function openConversationMemory(personId: string) {
    setSelectedPersonId(personId);
    window.location.hash = "relationship-profile";
    window.setTimeout(() => {
      document.getElementById("conversation-memory")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 80);
  }

  function exportCalendar() {
    const events = visibleCalendarOccasions;
    if (!events.length) {
      setExportMessage("No events in this month to export.");
      return;
    }

    const icsContent = createIcsFile(events, supabaseProjectHost);
    const fileName = `warmly-${calendarMonth}.ics`;
    const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    setExportMessage(`Exported ${events.length} event${events.length === 1 ? "" : "s"} to ${fileName}.`);
  }

  async function confirmDeletePerson() {
    if (!deleteTarget) return;

    setSyncError(null);

    const { error } = await supabase.from("people").delete().eq("id", deleteTarget.id);
    if (error) {
      setSyncError("Could not delete that contact.");
      return;
    }

    const nextPeople = people.filter((person) => person.id !== deleteTarget.id);
    setPeople(nextPeople);
    setInteractions((current) => current.filter((item) => item.personId !== deleteTarget.id));
    setFollowUps((current) => current.filter((item) => item.personId !== deleteTarget.id));
    setOccasions((current) => current.filter((item) => item.personId !== deleteTarget.id));
    setSelectedPersonId(nextPeople[0]?.id ?? "");
    setDeleteTarget(null);
  }

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(253,186,116,0.28),_transparent_32%),linear-gradient(180deg,_#fffdf7_0%,_#fff7ed_42%,_#fff_100%)] text-slate-900">
      <section className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-4 py-6 sm:px-6 lg:px-8">
        <header className="overflow-hidden rounded-[2rem] border border-white/80 bg-white/80 shadow-[0_30px_80px_rgba(148,84,21,0.12)] backdrop-blur">
          <div className="grid gap-10 px-6 py-8 lg:grid-cols-[1.45fr_0.9fr] lg:px-10 lg:py-10">
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 rounded-full bg-orange-100 px-4 py-2 text-sm font-medium text-orange-700">
                  Warmly <span className="h-1.5 w-1.5 rounded-full bg-orange-500" /> Relationship memory and reminders
                </div>
                <div className="flex items-center gap-3 rounded-full bg-slate-950 px-3 py-2 text-sm text-white">
                  <span className="max-w-48 truncate px-1">{userEmail}</span>
                  <SignOutButton />
                </div>
              </div>
              <div className="space-y-4">
                <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
                  A thoughtful dashboard for the people you never want to lose touch with.
                </h1>
                <p className="max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
                  Warmly turns scattered notes, birthdays, and follow-ups into a living relationship system with suggestion logic, conversation memory, and people management.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="People tracked" value={String(people.length)} helper="Personal network" href="#contact-radar" ctaLabel="Take me there" />
                <StatCard label="Follow-ups due" value={String(followUps.filter((item) => item.status === "Due").length)} helper="Action this week" href="#upcoming-follow-ups" ctaLabel="Take me there" />
                <StatCard label="Upcoming events" value={String(visibleCalendarOccasions.length)} helper="Occasions this month" href="#calendar" ctaLabel="Take me there" />
                <StatCard label="High priority" value={String(people.filter((person) => person.priority === "High").length)} helper="Closest relationships" href="#contact-radar" ctaLabel="Take me there" />
              </div>
              {isLoadingData ? <p className="text-sm text-slate-500">Loading your saved relationship data...</p> : null}
              {syncError ? <p className="text-sm font-medium text-rose-600">{syncError}</p> : null}
            </div>

            <div className="rounded-[1.75rem] bg-slate-950 p-6 text-white shadow-[0_20px_50px_rgba(15,23,42,0.28)]">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm uppercase tracking-[0.28em] text-orange-300">Daily suggestion</p>
                  <h2 className="mt-3 text-2xl font-semibold">{rankedContacts[0]?.name}</h2>
                  <p className="mt-2 text-sm leading-6 text-slate-300">
                    {rankedContacts[0]?.relation} | Last contacted {formatLastContact(rankedContacts[0]?.lastContacted ?? TODAY_ISO)}
                  </p>
                </div>
                <div className="rounded-full bg-white/10 px-4 py-2 text-sm font-medium text-orange-200">
                  Score {rankedContacts[0]?.score ?? 0}
                </div>
              </div>
              <div className="mt-6 space-y-4">
                <InsightRow title="Why now" value="Priority, recency, upcoming occasions, and open follow-ups combine into a simple relationship score." />
                <InsightRow title="Best next step" value={`Reach out by ${rankedContacts[0]?.preferredContact ?? "Text"} and mention the latest life update in your notes.`} />
              </div>
            </div>
          </div>
        </header>

        <section id="calendar" className="scroll-mt-6 rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-[0_20px_50px_rgba(15,23,42,0.08)]">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm uppercase tracking-[0.24em] text-orange-500">Calendar</p>
              <h2 className="mt-2 text-2xl font-semibold text-slate-950">Upcoming events calendar</h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
                Browse the full month view for relationship events and follow-up reminders. Calendar export still includes the occasion events for that month as an `.ics` file.
              </p>
            </div>
            <button
              type="button"
              onClick={exportCalendar}
              className="rounded-full bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
            >
              Export calendar
            </button>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[1.25fr_0.75fr]">
            <div className="rounded-[1.5rem] border border-orange-100 bg-gradient-to-br from-orange-50 via-white to-amber-50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => shiftCalendarMonth(-1)}
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Previous month
                </button>
                <h3 className="text-xl font-semibold text-slate-950">{calendarTitle}</h3>
                <button
                  type="button"
                  onClick={() => shiftCalendarMonth(1)}
                  className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  Next month
                </button>
              </div>

              <div className="mt-5 grid grid-cols-7 gap-2 text-center text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                  <div key={day} className="py-2">
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {calendarDays.map((day) => {
                  const dayEntries = visibleCalendarEntries.filter((entry) => entry.date === day.isoDate);

                  return (
                    <div
                      key={day.isoDate}
                      className={`min-h-28 rounded-2xl border p-3 ${
                        day.inMonth ? "border-orange-100 bg-white" : "border-slate-100 bg-slate-50/70"
                      } ${day.isToday ? "ring-2 ring-orange-300" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-sm font-semibold ${day.inMonth ? "text-slate-950" : "text-slate-400"}`}>
                          {day.dayNumber}
                        </span>
                        {dayEntries.length ? (
                          <span className="rounded-full bg-orange-100 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-orange-700">
                            {dayEntries.length}
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-3 space-y-2">
                        {dayEntries.slice(0, 2).map((entry) => (
                          <div
                            key={entry.id}
                            className={`rounded-xl px-2.5 py-2 text-left text-xs ${
                              entry.variant === "follow-up"
                                ? "bg-sky-100 text-sky-950"
                                : entry.variant === "holiday"
                                  ? "bg-emerald-100 text-emerald-950"
                                  : "bg-slate-950 text-white"
                            }`}
                          >
                            <p className="font-semibold">{entry.title}</p>
                            <p
                              className={`mt-1 text-[11px] ${
                                entry.variant === "follow-up"
                                  ? "text-sky-700"
                                  : entry.variant === "holiday"
                                    ? "text-emerald-700"
                                    : "text-slate-300"
                              }`}
                            >
                              {entry.subtitle}
                            </p>
                          </div>
                        ))}
                        {dayEntries.length > 2 ? (
                          <p className="text-xs font-medium text-slate-500">+{dayEntries.length - 2} more</p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm uppercase tracking-[0.2em] text-orange-500">Month agenda</p>
                  <h3 className="mt-2 text-xl font-semibold text-slate-950">{calendarTitle}</h3>
                </div>
                <span className="rounded-full bg-white px-3 py-2 text-sm font-medium text-slate-600">
                  {visibleCalendarEntries.length} item{visibleCalendarEntries.length === 1 ? "" : "s"}
                </span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 text-xs font-medium">
                <span className="rounded-full bg-slate-950 px-3 py-1 text-white">Events</span>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">Special holidays</span>
                <span className="rounded-full bg-sky-100 px-3 py-1 text-sky-800">Follow-ups</span>
              </div>
              <div className="mt-5 space-y-3">
                {visibleCalendarEntries.length ? (
                  visibleCalendarEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className={`rounded-2xl border p-4 shadow-sm ${
                        entry.variant === "follow-up"
                          ? "border-sky-100 bg-sky-50/70"
                          : entry.variant === "holiday"
                            ? "border-emerald-100 bg-emerald-50"
                            : "border-slate-950 bg-slate-950"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p
                            className={`font-semibold ${
                              entry.variant === "follow-up"
                                ? "text-slate-950"
                                : entry.variant === "holiday"
                                  ? "text-slate-950"
                                  : "text-white"
                            }`}
                          >
                            {entry.title}
                          </p>
                          <p
                            className={`mt-1 text-sm ${
                              entry.variant === "follow-up"
                                ? "text-slate-500"
                                : entry.variant === "holiday"
                                  ? "text-emerald-700"
                                  : "text-slate-300"
                            }`}
                          >
                            {entry.subtitle}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            entry.variant === "follow-up"
                              ? "bg-sky-100 text-sky-700"
                              : entry.variant === "holiday"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-white/10 text-orange-200"
                          }`}
                        >
                          {entry.badge}
                        </span>
                      </div>
                      <p
                        className={`mt-3 text-sm ${
                          entry.variant === "follow-up"
                            ? "text-slate-600"
                            : entry.variant === "holiday"
                              ? "text-emerald-700"
                              : "text-slate-300"
                        }`}
                      >
                        {formatLongDate(entry.date)}
                      </p>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5 text-sm text-slate-500">
                    No calendar items in this month.
                  </div>
                )}
              </div>
              {exportMessage ? (
                <p className="mt-4 text-sm font-medium text-slate-600">{exportMessage}</p>
              ) : null}
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <div id="contact-radar" className="scroll-mt-6 rounded-[1.75rem] border border-orange-100 bg-white p-6 shadow-[0_20px_50px_rgba(148,84,21,0.08)]">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm uppercase tracking-[0.24em] text-orange-500">Contact radar</p>
                <h2 className="mt-2 text-2xl font-semibold text-slate-950">Who to contact next</h2>
              </div>
              <p className="text-sm text-slate-500">Suggestion logic from the PRD</p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2 border-b border-orange-100">
              {radarTabs.map((priority) => {
                const isActive = activeRadarPriority === priority;
                const count =
                  priority === "All"
                    ? rankedContacts.length
                    : rankedContacts.filter((person) => person.priority === priority).length;

                return (
                  <button
                    key={priority}
                    type="button"
                    onClick={() => setActiveRadarPriority(priority)}
                    className={`relative rounded-t-2xl border border-b-0 px-5 py-3 text-sm font-semibold transition ${
                      isActive
                        ? "border-orange-200 bg-white text-slate-950"
                        : "border-transparent bg-orange-50/60 text-slate-500 hover:bg-orange-100/70 hover:text-slate-700"
                    }`}
                  >
                    <span>{priority}</span>
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${isActive ? "bg-orange-100 text-orange-700" : "bg-white text-slate-500"}`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-6 space-y-3">
              {visibleRankedContacts.length ? (
                visibleRankedContacts.map((person, index) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => setSelectedPersonId(person.id)}
                    className={`flex w-full items-center justify-between rounded-2xl border px-4 py-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg ${
                      selectedPerson?.id === person.id ? "border-orange-300 bg-orange-50" : "border-slate-200 bg-white"
                    }`}
                  >
                    <div>
                      <p className="text-lg font-semibold text-slate-950">{index + 1}. {person.name}</p>
                      <p className="mt-1 text-sm text-slate-600">{person.relation} | {daysSince(person.lastContacted)} days since last contact</p>
                    </div>
                    <div className="text-right">
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${priorityClasses[person.priority]}`}>{person.priority}</span>
                      <p className="mt-2 text-sm font-medium text-slate-700">Score {person.score}</p>
                    </div>
                  </button>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500">
                  {activeRadarPriority === "All"
                    ? "No contacts yet."
                    : `No ${activeRadarPriority.toLowerCase()} priority contacts yet.`}
                </div>
              )}
            </div>
          </div>

          <div id="upcoming-follow-ups" className="scroll-mt-6 rounded-[1.75rem] border border-slate-200 bg-slate-950 p-6 text-white shadow-[0_20px_50px_rgba(15,23,42,0.22)]">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="text-sm uppercase tracking-[0.24em] text-orange-300">Follow-ups</p>
                <h2 className="mt-2 text-2xl font-semibold">Upcoming follow-ups</h2>
              </div>
              <p className="text-sm text-slate-400">Every reminder you set for your contacts</p>
            </div>
            <div className="mt-6 space-y-3">
              {upcomingFollowUps.length ? (
                upcomingFollowUps.map((item) => (
                  <div key={item.id} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-white">{item.title}</p>
                        <p className="mt-1 text-sm text-slate-300">{item.person?.name ?? "Unknown contact"}</p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          item.status === "Done"
                            ? "bg-emerald-400/20 text-emerald-200"
                            : item.status === "Planned"
                              ? "bg-sky-400/20 text-sky-200"
                              : "bg-orange-400/20 text-orange-200"
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-slate-400">{formatLongDate(item.dueDate)}</p>
                    {item.note ? <p className="mt-2 text-sm text-slate-300">{item.note}</p> : null}
                    <button
                      type="button"
                      onClick={() => openConversationMemory(item.personId)}
                      className="mt-4 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10"
                    >
                      Check conversation memory
                    </button>
                  </div>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-white/15 bg-white/5 p-5 text-sm text-slate-300">
                  No follow-up reminders yet.
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
          <div id="relationship-profile" className="scroll-mt-6 rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-[0_20px_50px_rgba(15,23,42,0.08)]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm uppercase tracking-[0.24em] text-orange-500">People management</p>
                <h2 className="mt-2 text-2xl font-semibold text-slate-950">Relationship profile</h2>
              </div>
              {selectedPerson ? (
                <button
                  type="button"
                  onClick={() => setDeleteTarget(selectedPerson)}
                  className="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
                >
                  Delete contact
                </button>
              ) : null}
            </div>

            {selectedPerson ? (
              <div className="mt-6 grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
                <div className="rounded-[1.5rem] bg-slate-50 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-2xl font-semibold text-slate-950">{selectedPerson.name}</h3>
                      <p className="mt-1 text-sm text-slate-600">{selectedPerson.relation}</p>
                    </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${priorityClasses[selectedPerson.priority]}`}>{selectedPerson.priority}</span>
                  </div>
                  <dl className="mt-6 space-y-4 text-sm text-slate-600">
                    <InfoRow label="Preferred contact" value={selectedPerson.preferredContact} />
                    <InfoRow label="Phone" value={selectedPerson.phone} />
                    <InfoRow label="Birthday" value={formatLongDate(selectedPerson.birthday)} />
                    <InfoRow label="Last contact" value={formatLastContact(selectedPerson.lastContacted)} />
                  </dl>
                  <div className="mt-6 rounded-2xl border border-orange-100 bg-white p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.24em] text-orange-500">Notes</p>
                    <p className="mt-3 text-sm leading-6 text-slate-600">{selectedPerson.notes}</p>
                  </div>
                </div>

                <div className="space-y-6">
                  <div id="conversation-memory" className="scroll-mt-6">
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="text-lg font-semibold text-slate-950">Conversation memory</h3>
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-slate-500">Interaction timeline</span>
                        <button
                          type="button"
                          onClick={startInteractionCreate}
                          className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                          Add memory
                        </button>
                      </div>
                    </div>
                    <div className="mt-4 space-y-4">
                      {isAddingInteraction && interactionDraft ? (
                        <div className="rounded-2xl border border-orange-200 bg-orange-50/60 p-4">
                          <form onSubmit={createInteraction} className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                              <Field label="Type">
                                <select
                                  value={interactionDraft.type}
                                  onChange={(event) =>
                                    setInteractionDraft((current) =>
                                      current ? { ...current, type: event.target.value as Interaction["type"] } : current,
                                    )
                                  }
                                  className="input"
                                >
                                  <option>Call</option>
                                  <option>Coffee</option>
                                  <option>Text</option>
                                  <option>Dinner</option>
                                  <option>Video</option>
                                  <option>Email</option>
                                </select>
                              </Field>
                              <Field label="Date">
                                <input
                                  required
                                  type="date"
                                  value={interactionDraft.date}
                                  onChange={(event) =>
                                    setInteractionDraft((current) =>
                                      current ? { ...current, date: event.target.value } : current,
                                    )
                                  }
                                  className="input"
                                />
                              </Field>
                            </div>
                            <Field label="Summary">
                              <input
                                required
                                value={interactionDraft.summary}
                                onChange={(event) =>
                                  setInteractionDraft((current) =>
                                    current ? { ...current, summary: event.target.value } : current,
                                  )
                                }
                                className="input"
                                placeholder="What happened?"
                              />
                            </Field>
                            <Field label="Notes">
                              <textarea
                                required
                                value={interactionDraft.notes}
                                onChange={(event) =>
                                  setInteractionDraft((current) =>
                                    current ? { ...current, notes: event.target.value } : current,
                                  )
                                }
                                className="input min-h-24 resize-none"
                                placeholder="Details worth remembering"
                              />
                            </Field>
                            <div className="flex flex-wrap justify-end gap-3">
                              <button
                                type="button"
                                onClick={cancelInteractionCreate}
                                className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                className="rounded-full bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
                              >
                                Save memory
                              </button>
                            </div>
                          </form>
                        </div>
                      ) : null}
                      {selectedTimeline.map((entry) => (
                        <div key={entry.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                            {editingInteractionId === entry.id && interactionDraft ? (
                              <form onSubmit={(event) => saveInteractionEdit(event, entry.id)} className="space-y-4">
                                <div className="grid gap-4 sm:grid-cols-2">
                                  <Field label="Type">
                                    <select
                                      value={interactionDraft.type}
                                      onChange={(event) =>
                                        setInteractionDraft((current) =>
                                          current ? { ...current, type: event.target.value as Interaction["type"] } : current,
                                        )
                                      }
                                      className="input"
                                    >
                                      <option>Call</option>
                                      <option>Coffee</option>
                                      <option>Text</option>
                                      <option>Dinner</option>
                                      <option>Video</option>
                                      <option>Email</option>
                                    </select>
                                  </Field>
                                  <Field label="Date">
                                    <input
                                      required
                                      type="date"
                                      value={interactionDraft.date}
                                      onChange={(event) =>
                                        setInteractionDraft((current) =>
                                          current ? { ...current, date: event.target.value } : current,
                                        )
                                      }
                                      className="input"
                                    />
                                  </Field>
                                </div>
                                <Field label="Summary">
                                  <input
                                    required
                                    value={interactionDraft.summary}
                                    onChange={(event) =>
                                      setInteractionDraft((current) =>
                                        current ? { ...current, summary: event.target.value } : current,
                                      )
                                    }
                                    className="input"
                                  />
                                </Field>
                                <Field label="Notes">
                                  <textarea
                                    required
                                    value={interactionDraft.notes}
                                    onChange={(event) =>
                                      setInteractionDraft((current) =>
                                        current ? { ...current, notes: event.target.value } : current,
                                      )
                                    }
                                    className="input min-h-24 resize-none"
                                  />
                                </Field>
                                <div className="flex flex-wrap justify-end gap-3">
                                  <button
                                    type="button"
                                    onClick={cancelInteractionEdit}
                                    className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="submit"
                                    className="rounded-full bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
                                  >
                                    Save update
                                  </button>
                                </div>
                              </form>
                            ) : (
                              <>
                                <div className="flex items-start justify-between gap-4">
                                  <div>
                                    <p className="font-semibold text-slate-950">{entry.summary}</p>
                                    <p className="mt-2 text-sm text-slate-500">{formatLongDate(entry.date)}</p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{entry.type}</span>
                                    <button
                                      type="button"
                                      onClick={() => startInteractionEdit(entry)}
                                      className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                                    >
                                      Update
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void deleteInteraction(entry.id)}
                                      className="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </div>
                                <p className="mt-3 text-sm leading-6 text-slate-600">{entry.notes}</p>
                              </>
                            )}
                          </div>
                        ))}
                      {!selectedTimeline.length && !isAddingInteraction ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 p-5 text-sm text-slate-500">
                          No conversation memory yet for this contact. Use <span className="font-medium text-slate-700">Add memory</span> to create the first entry.
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="text-lg font-semibold text-slate-950">Follow-up reminders</h3>
                      <div className="flex items-center gap-3">
                        <span className="text-sm text-slate-500">Due date, note, status</span>
                        <button
                          type="button"
                          onClick={startFollowUpCreate}
                          className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                          Add reminder
                        </button>
                      </div>
                    </div>
                    <div className="mt-4 space-y-3">
                      {isAddingFollowUp && followUpDraft ? (
                        <div className="rounded-2xl border border-orange-200 bg-orange-50/60 p-4">
                          <form onSubmit={createFollowUp} className="space-y-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                              <Field label="Title">
                                <input
                                  required
                                  value={followUpDraft.title}
                                  onChange={(event) =>
                                    setFollowUpDraft((current) =>
                                      current ? { ...current, title: event.target.value } : current,
                                    )
                                  }
                                  className="input"
                                  placeholder="What should you follow up on?"
                                />
                              </Field>
                              <Field label="Due date">
                                <input
                                  required
                                  type="date"
                                  value={followUpDraft.dueDate}
                                  onChange={(event) =>
                                    setFollowUpDraft((current) =>
                                      current ? { ...current, dueDate: event.target.value } : current,
                                    )
                                  }
                                  className="input"
                                />
                              </Field>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-[1.2fr_0.8fr]">
                              <Field label="Note">
                                <textarea
                                  required
                                  value={followUpDraft.note}
                                  onChange={(event) =>
                                    setFollowUpDraft((current) =>
                                      current ? { ...current, note: event.target.value } : current,
                                    )
                                  }
                                  className="input min-h-24 resize-none"
                                  placeholder="Add context for the reminder"
                                />
                              </Field>
                              <Field label="Status">
                                <select
                                  value={followUpDraft.status}
                                  onChange={(event) =>
                                    setFollowUpDraft((current) =>
                                      current ? { ...current, status: event.target.value as FollowUp["status"] } : current,
                                    )
                                  }
                                  className="input"
                                >
                                  <option>Due</option>
                                  <option>Planned</option>
                                  <option>Done</option>
                                </select>
                              </Field>
                            </div>
                            <div className="flex flex-wrap justify-end gap-3">
                              <button
                                type="button"
                                onClick={cancelFollowUpCreate}
                                className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                className="rounded-full bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
                              >
                                Save reminder
                              </button>
                            </div>
                          </form>
                        </div>
                      ) : null}
                      {selectedFollowUps.length ? selectedFollowUps.map((item) => (
                        <div key={item.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 p-4">
                          {editingFollowUpId === item.id && followUpDraft ? (
                            <form onSubmit={(event) => saveFollowUpEdit(event, item.id)} className="w-full space-y-4">
                              <div className="grid gap-4 sm:grid-cols-2">
                                <Field label="Title">
                                  <input
                                    required
                                    value={followUpDraft.title}
                                    onChange={(event) =>
                                      setFollowUpDraft((current) =>
                                        current ? { ...current, title: event.target.value } : current,
                                      )
                                    }
                                    className="input"
                                  />
                                </Field>
                                <Field label="Due date">
                                  <input
                                    required
                                    type="date"
                                    value={followUpDraft.dueDate}
                                    onChange={(event) =>
                                      setFollowUpDraft((current) =>
                                        current ? { ...current, dueDate: event.target.value } : current,
                                      )
                                    }
                                    className="input"
                                  />
                                </Field>
                              </div>
                              <div className="grid gap-4 sm:grid-cols-[1.2fr_0.8fr]">
                                <Field label="Note">
                                  <textarea
                                    required
                                    value={followUpDraft.note}
                                    onChange={(event) =>
                                      setFollowUpDraft((current) =>
                                        current ? { ...current, note: event.target.value } : current,
                                      )
                                    }
                                    className="input min-h-24 resize-none"
                                  />
                                </Field>
                                <Field label="Status">
                                  <select
                                    value={followUpDraft.status}
                                    onChange={(event) =>
                                      setFollowUpDraft((current) =>
                                        current ? { ...current, status: event.target.value as FollowUp["status"] } : current,
                                      )
                                    }
                                    className="input"
                                  >
                                    <option>Due</option>
                                    <option>Planned</option>
                                    <option>Done</option>
                                  </select>
                                </Field>
                              </div>
                              <div className="flex flex-wrap justify-end gap-3">
                                <button
                                  type="button"
                                  onClick={cancelFollowUpEdit}
                                  className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="submit"
                                  className="rounded-full bg-slate-950 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
                                >
                                  Save update
                                </button>
                              </div>
                            </form>
                          ) : (
                            <>
                              <div>
                                <p className="font-semibold text-slate-950">{item.title}</p>
                                <p className="mt-1 text-sm text-slate-500">{formatLongDate(item.dueDate)}</p>
                                <p className="mt-2 text-sm font-medium text-slate-500">Status: {item.status}</p>
                                <p className="mt-2 max-w-xl text-sm text-slate-600">{item.note}</p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => startFollowUpEdit(item)}
                                  className="rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                                >
                                  Update
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void deleteFollowUp(item.id)}
                                  className="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
                                >
                                  Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => toggleFollowUpStatus(item.id)}
                                  className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                                    item.status === "Done" ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200" : "bg-orange-100 text-orange-700 hover:bg-orange-200"
                                  }`}
                                >
                                  {item.status === "Done" ? "Marked done" : "Mark as done"}
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      )) : (
                        !isAddingFollowUp ? (
                          <div className="rounded-2xl border border-dashed border-slate-300 p-5 text-sm text-slate-500">
                            No reminders yet for this contact. Use <span className="font-medium text-slate-700">Add reminder</span> to create the first one.
                          </div>
                        ) : null
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-dashed border-slate-300 p-8 text-sm text-slate-500">
                Add a contact to start building your relationship memory.
              </div>
            )}
          </div>

          <div className="rounded-[1.75rem] border border-orange-100 bg-white p-6 shadow-[0_20px_50px_rgba(251,146,60,0.12)]">
            <p className="text-sm uppercase tracking-[0.24em] text-orange-500">Add person</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-950">Create a new relationship record</h2>
             <p className="mt-3 text-sm leading-6 text-slate-600">
                Contacts, reminders, and relationship history are stored per user in Supabase so your changes stay with your account.
              </p>

            <form onSubmit={handlePersonCreate} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name"><input required value={personForm.name ?? ""} onChange={(event) => setPersonForm((current) => ({ ...current, name: event.target.value }))} className="input" placeholder="Selin Kara" /></Field>
                <Field label="Relation"><input required value={personForm.relation ?? ""} onChange={(event) => setPersonForm((current) => ({ ...current, relation: event.target.value }))} className="input" placeholder="Friend" /></Field>
                <Field label="Phone">
                  <div className="grid gap-3 sm:grid-cols-[0.95fr_1.45fr]">
                    <select
                      value={personForm.countryCode ?? "+90"}
                      onChange={(event) => setPersonForm((current) => ({ ...current, countryCode: event.target.value }))}
                      className="input"
                    >
                      {countryCodeOptions.map((option) => (
                        <option key={`${option.label}-${option.value}`} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      value={personForm.phoneNumber ?? ""}
                      onChange={(event) =>
                        setPersonForm((current) => ({
                          ...current,
                          phoneNumber: formatPhoneNumber(event.target.value),
                        }))
                      }
                      className="input"
                      inputMode="numeric"
                      maxLength={13}
                      placeholder="5xx xxx xx xx"
                    />
                  </div>
                </Field>
                <Field label="Birthday"><input required type="date" value={personForm.birthday ?? ""} onChange={(event) => setPersonForm((current) => ({ ...current, birthday: event.target.value }))} className="input" /></Field>
                <Field label="Preferred contact">
                  <select value={personForm.preferredContact ?? "Text"} onChange={(event) => setPersonForm((current) => ({ ...current, preferredContact: event.target.value as Person["preferredContact"] }))} className="input">
                    <option>Call</option><option>Text</option><option>WhatsApp</option><option>Email</option>
                  </select>
                </Field>
                <Field label="Priority">
                  <select value={personForm.priority ?? "Medium"} onChange={(event) => setPersonForm((current) => ({ ...current, priority: event.target.value as Person["priority"] }))} className="input">
                    <option>High</option><option>Medium</option><option>Low</option>
                  </select>
                </Field>
              </div>

              <Field label="Notes">
                <textarea value={personForm.notes ?? ""} onChange={(event) => setPersonForm((current) => ({ ...current, notes: event.target.value }))} className="input min-h-28 resize-none" placeholder="What matters in this relationship?" />
              </Field>

              <button
                type="submit"
                disabled={isSavingPerson || isLoadingData}
                className="w-full rounded-2xl bg-slate-950 px-5 py-4 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isSavingPerson ? "Saving..." : "Save contact"}
              </button>
            </form>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-3">
          <FeatureCard eyebrow="Authentication" title="Supabase-ready app shell" body="The prototype is organized so auth, user ownership, and RLS can slot in without reworking the UI surface." />
          <FeatureCard eyebrow="Delete flow" title="Cascade-safe removal" body="Deleting a person also removes their interactions, follow-ups, and occasions through the database cascade rules." />
          <FeatureCard eyebrow="Responsive UI" title="Built for phone and desktop" body="Cards stack smoothly on smaller screens while preserving the dashboard-first experience on larger layouts." />
        </section>
      </section>

      {deleteTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-[1.75rem] bg-white p-6 shadow-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.24em] text-rose-500">Confirm deletion</p>
            <h3 className="mt-3 text-2xl font-semibold text-slate-950">Delete {deleteTarget.name}?</h3>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              This removes the contact and also clears related interactions, follow-ups, and occasions from the app state.
            </p>
            <div className="mt-6 flex gap-3">
              <button type="button" onClick={() => setDeleteTarget(null)} className="flex-1 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50">Cancel</button>
              <button type="button" onClick={confirmDeletePerson} className="flex-1 rounded-2xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-700">Delete contact</button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function StatCard({
  label,
  value,
  helper,
  href,
  ctaLabel,
}: {
  label: string;
  value: string;
  helper: string;
  href: string;
  ctaLabel: string;
}) {
  return (
    <div className="flex h-full flex-col rounded-[1.5rem] border border-orange-100 bg-gradient-to-br from-orange-50 to-white p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-3 text-3xl font-semibold text-slate-950">{value}</p>
      <p className="mt-2 text-sm text-slate-500">{helper}</p>
      <a
        href={href}
        className="mt-auto inline-flex min-h-11 items-center justify-center rounded-full bg-rose-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-rose-700"
      >
        {ctaLabel}
      </a>
    </div>
  );
}

function InsightRow({ title, value }: { title: string; value: string }) {
  return <div className="rounded-2xl border border-white/10 bg-white/5 p-4"><p className="text-sm font-semibold text-orange-200">{title}</p><p className="mt-2 text-sm leading-6 text-slate-300">{value}</p></div>;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">{label}</dt><dd className="mt-2 text-sm text-slate-700">{value}</dd></div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700">{label}</span>{children}</label>;
}

function getReadableSyncError(message: string) {
  if (message.includes("Could not find the table 'public.people'")) {
    return "Supabase is connected, but the Warmly tables have not been created yet. Run the SQL in supabase/migrations/202603230001_init_warmly.sql in your Supabase SQL Editor, then refresh the app.";
  }

  return message;
}

function formatLastContact(isoDate: string) {
  return `${daysSince(isoDate)} days ago (${formatLongDate(isoDate)})`;
}

function FeatureCard({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
  return <div className="rounded-[1.75rem] border border-slate-200 bg-white/90 p-6 shadow-[0_20px_50px_rgba(15,23,42,0.06)]"><p className="text-sm uppercase tracking-[0.24em] text-orange-500">{eyebrow}</p><h3 className="mt-3 text-xl font-semibold text-slate-950">{title}</h3><p className="mt-3 text-sm leading-6 text-slate-600">{body}</p></div>;
}

function getSeedLockKey(userId: string, supabaseProjectHost: string) {
  return `warmly-seeding:${supabaseProjectHost}:${userId}`;
}

function isSeedInProgress(userId: string, supabaseProjectHost: string) {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    return window.sessionStorage.getItem(getSeedLockKey(userId, supabaseProjectHost)) === "true";
  } catch {
    return false;
  }
}

function setSeedInProgress(userId: string, supabaseProjectHost: string, isInProgress: boolean) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const key = getSeedLockKey(userId, supabaseProjectHost);
    if (isInProgress) {
      window.sessionStorage.setItem(key, "true");
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage issues and fall back to normal hydration behavior.
  }
}

async function waitForSeededData(
  supabase: ReturnType<typeof getSupabaseBrowserClient>,
  userId: string,
  supabaseProjectHost: string,
) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await new Promise((resolve) => window.setTimeout(resolve, 300));

    const loadedData = await loadWarmlyData(supabase, userId);
    if (loadedData?.people.length) {
      return loadedData;
    }

    if (!isSeedInProgress(userId, supabaseProjectHost)) {
      break;
    }
  }

  return null;
}

async function loadWarmlyData(supabase: ReturnType<typeof getSupabaseBrowserClient>, userId: string) {
  const [peopleResult, interactionsResult, followUpsResult, occasionsResult] = await Promise.all([
    supabase.from("people").select("*").eq("user_id", userId).order("created_at", { ascending: true }),
    supabase.from("interactions").select("*").eq("user_id", userId).order("interaction_at", { ascending: false }),
    supabase.from("follow_ups").select("*").eq("user_id", userId).order("due_at", { ascending: true }),
    supabase.from("occasions").select("*").eq("user_id", userId).order("occasion_date", { ascending: true }),
  ]);

  if (peopleResult.error || interactionsResult.error || followUpsResult.error || occasionsResult.error) {
    return null;
  }

  return {
    people: (peopleResult.data ?? []).map(mapPersonRow),
    interactions: (interactionsResult.data ?? []).map(mapInteractionRow),
    followUps: (followUpsResult.data ?? []).map(mapFollowUpRow),
    occasions: (occasionsResult.data ?? []).map(mapOccasionRow),
  } satisfies LoadedWarmlyData;
}

async function seedWarmlyData(supabase: ReturnType<typeof getSupabaseBrowserClient>, userId: string) {
  const personIdMap = new Map<string, string>();

  for (const seedPerson of peopleSeed) {
    const [countryCode, ...phoneParts] = seedPerson.phone.split(" ");
    const { data, error } = await supabase
      .from("people")
      .insert({
        user_id: userId,
        name: seedPerson.name,
        relation: seedPerson.relation,
        country_code: countryCode,
        phone_number: phoneParts.join(" "),
        birthday: seedPerson.birthday,
        preferred_contact: seedPerson.preferredContact,
        priority: seedPerson.priority,
        notes: seedPerson.notes,
        last_contacted_at: `${seedPerson.lastContacted}T00:00:00Z`,
      })
      .select("id")
      .single();

    if (error || !data?.id) {
      return false;
    }

    personIdMap.set(seedPerson.id, data.id);
  }

  for (const interaction of interactionSeed) {
    const mappedPersonId = personIdMap.get(interaction.personId);
    if (!mappedPersonId) continue;

    const { error } = await supabase.from("interactions").insert({
      user_id: userId,
      person_id: mappedPersonId,
      type: interaction.type,
      interaction_at: `${interaction.date}T00:00:00Z`,
      summary: interaction.summary,
      notes: interaction.notes,
    });

    if (error) return false;
  }

  for (const followUp of followUpSeed) {
    const mappedPersonId = personIdMap.get(followUp.personId);
    if (!mappedPersonId) continue;

    const { error } = await supabase.from("follow_ups").insert({
      user_id: userId,
      person_id: mappedPersonId,
      title: followUp.title,
      due_at: `${followUp.dueDate}T00:00:00Z`,
      note: followUp.note,
      status: followUp.status,
    });

    if (error) return false;
  }

  for (const occasion of occasionSeed) {
    const mappedPersonId = personIdMap.get(occasion.personId);
    if (!mappedPersonId) continue;

    const { error } = await supabase.from("occasions").insert({
      user_id: userId,
      person_id: mappedPersonId,
      title: occasion.title,
      occasion_date: occasion.date,
      kind: occasion.kind,
    });

    if (error) return false;
  }

  return true;
}

function mapPersonRow(row: {
  id: string;
  name: string;
  relation: string;
  country_code: string;
  phone_number: string;
  birthday: string | null;
  preferred_contact: Person["preferredContact"];
  priority: Person["priority"];
  notes: string;
  last_contacted_at: string | null;
}) {
  return {
    id: row.id,
    name: row.name,
    relation: row.relation,
    phone: `${row.country_code} ${row.phone_number}`.trim(),
    birthday: row.birthday ?? "",
    preferredContact: row.preferred_contact,
    priority: row.priority,
    notes: row.notes,
    lastContacted: toIsoDate(row.last_contacted_at) ?? TODAY_ISO,
  } satisfies Person;
}

function mapInteractionRow(row: {
  id: string;
  person_id: string;
  type: Interaction["type"];
  interaction_at: string;
  summary: string;
  notes: string;
}) {
  return {
    id: row.id,
    personId: row.person_id,
    type: row.type,
    date: toIsoDate(row.interaction_at) ?? TODAY_ISO,
    summary: row.summary,
    notes: row.notes,
  } satisfies Interaction;
}

function mapFollowUpRow(row: {
  id: string;
  person_id: string;
  title: string;
  due_at: string;
  note: string;
  status: FollowUp["status"];
}) {
  return {
    id: row.id,
    personId: row.person_id,
    title: row.title,
    dueDate: toIsoDate(row.due_at) ?? TODAY_ISO,
    note: row.note,
    status: row.status,
  } satisfies FollowUp;
}

function mapOccasionRow(row: {
  id: string;
  person_id: string;
  title: string;
  occasion_date: string;
  kind: Occasion["kind"];
}) {
  return {
    id: row.id,
    personId: row.person_id,
    title: row.title,
    date: row.occasion_date,
    kind: row.kind,
  } satisfies Occasion;
}

function toIsoDate(value: string | null) {
  return value ? value.slice(0, 10) : null;
}

function shiftMonth(monthIso: string, delta: number) {
  const baseDate = new Date(`${monthIso}T00:00:00`);
  return toMonthIso(new Date(baseDate.getFullYear(), baseDate.getMonth() + delta, 1));
}

function toMonthIso(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;
}

function formatCalendarMonth(monthIso: string) {
  return new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
  }).format(new Date(`${monthIso}T00:00:00`));
}

function buildCalendarDays(monthIso: string) {
  const monthStart = new Date(`${monthIso}T00:00:00`);
  const calendarStart = new Date(monthStart);
  calendarStart.setDate(calendarStart.getDate() - calendarStart.getDay());

  return Array.from({ length: 42 }, (_, index) => {
    const current = new Date(calendarStart);
    current.setDate(calendarStart.getDate() + index);
    const isoDate = [
      current.getFullYear(),
      String(current.getMonth() + 1).padStart(2, "0"),
      String(current.getDate()).padStart(2, "0"),
    ].join("-");

    return {
      isoDate,
      dayNumber: current.getDate(),
      inMonth: current.getMonth() === monthStart.getMonth(),
      isToday: isoDate === TODAY_ISO,
    };
  });
}

function createIcsFile(events: OccasionWithPerson[], productHost: string) {
  const dtStamp = formatIcsDateTime(TODAY_ISO);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Warmly//Relationship Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events.flatMap((event) => [
      "BEGIN:VEVENT",
      `UID:${escapeIcsText(`${event.id}@${productHost || "warmly.local"}`)}`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${formatIcsDate(event.date)}`,
      `DTEND;VALUE=DATE:${formatIcsDate(addDaysIso(event.date, 1))}`,
      `SUMMARY:${escapeIcsText(`${event.title} - ${event.audienceLabel}`)}`,
      `DESCRIPTION:${escapeIcsText(event.person ? `${event.kind} for ${event.person.name}` : `${event.kind} - ${event.audienceLabel}`)}`,
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];

  return `${lines.join("\r\n")}\r\n`;
}

function addDaysIso(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T00:00:00`);
  date.setDate(date.getDate() + days);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function formatIcsDate(isoDate: string) {
  return isoDate.replace(/-/g, "");
}

function formatIcsDateTime(isoDate: string) {
  return `${formatIcsDate(isoDate)}T000000Z`;
}

function escapeIcsText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}
