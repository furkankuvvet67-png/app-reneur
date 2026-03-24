export type Person = {
  id: string;
  name: string;
  relation: string;
  phone: string;
  birthday: string;
  preferredContact: "Call" | "Text" | "WhatsApp" | "Email";
  priority: "High" | "Medium" | "Low";
  notes: string;
  lastContacted: string;
};

export type Interaction = {
  id: string;
  personId: string;
  type: "Call" | "Coffee" | "Text" | "Dinner" | "Video" | "Email";
  date: string;
  summary: string;
  notes: string;
};

export type FollowUp = {
  id: string;
  personId: string;
  title: string;
  dueDate: string;
  note: string;
  status: "Due" | "Planned" | "Done";
};

export type Occasion = {
  id: string;
  personId: string;
  title: string;
  date: string;
  kind: "Birthday" | "Anniversary" | "Custom";
};

export function getTodayDate() {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

export function getTodayIso() {
  return toIsoDate(getTodayDate());
}

export const peopleSeed: Person[] = [
  {
    id: "p1",
    name: "Lina Erdem",
    relation: "Sister",
    phone: "+90 555 201 43 19",
    birthday: "1998-04-12",
    preferredContact: "Call",
    priority: "High",
    notes: "Recently moved to Izmir. Loves voice notes and Sunday check-ins.",
    lastContacted: "2026-03-02",
  },
  {
    id: "p2",
    name: "Emir Yildiz",
    relation: "Best Friend",
    phone: "+90 532 441 11 98",
    birthday: "1997-03-28",
    preferredContact: "WhatsApp",
    priority: "High",
    notes: "Preparing for a product design interview next month.",
    lastContacted: "2026-02-14",
  },
  {
    id: "p3",
    name: "Aylin Kaya",
    relation: "Cousin",
    phone: "+90 546 118 77 52",
    birthday: "1994-09-19",
    preferredContact: "Text",
    priority: "Medium",
    notes: "Ask about her new bakery opening and the family gathering.",
    lastContacted: "2026-01-30",
  },
  {
    id: "p4",
    name: "Mert Demir",
    relation: "Mentor",
    phone: "+90 533 982 61 07",
    birthday: "1988-11-02",
    preferredContact: "Email",
    priority: "Medium",
    notes: "Shares thoughtful career advice. Prefers concise updates by email.",
    lastContacted: "2026-03-11",
  },
];

export const interactionSeed: Interaction[] = [
  {
    id: "i1",
    personId: "p1",
    type: "Video",
    date: "2026-03-02",
    summary: "Talked about her new apartment and work schedule.",
    notes: "She sounded homesick. Suggested a family weekend trip in April.",
  },
  {
    id: "i2",
    personId: "p2",
    type: "Coffee",
    date: "2026-02-14",
    summary: "Caught up on interview prep and weekend plans.",
    notes: "Promised to review his portfolio before March ends.",
  },
  {
    id: "i3",
    personId: "p3",
    type: "Text",
    date: "2026-01-30",
    summary: "Checked in about the bakery lease and family news.",
    notes: "She invited everyone to the soft opening once the date is fixed.",
  },
  {
    id: "i4",
    personId: "p4",
    type: "Email",
    date: "2026-03-11",
    summary: "Sent a short career update and thanked him for feedback.",
    notes: "He recommended two books on leadership and asked for a follow-up.",
  },
];

export const followUpSeed: FollowUp[] = [
  {
    id: "f1",
    personId: "p2",
    title: "Review Emir's portfolio",
    dueDate: "2026-03-24",
    note: "Send 3 practical suggestions before his interview week.",
    status: "Due",
  },
  {
    id: "f2",
    personId: "p1",
    title: "Plan sibling getaway",
    dueDate: "2026-03-30",
    note: "Share two hotel options and ask about her available weekends.",
    status: "Planned",
  },
  {
    id: "f3",
    personId: "p4",
    title: "Reply with book reflections",
    dueDate: "2026-03-26",
    note: "Keep it concise and thank him for the recommendations.",
    status: "Due",
  },
];

export const occasionSeed: Occasion[] = [
  {
    id: "o1",
    personId: "p1",
    title: "Birthday",
    date: "2026-04-12",
    kind: "Birthday",
  },
  {
    id: "o2",
    personId: "p2",
    title: "Birthday",
    date: "2026-03-28",
    kind: "Birthday",
  },
  {
    id: "o3",
    personId: "p3",
    title: "Bakery opening",
    date: "2026-04-05",
    kind: "Custom",
  },
  {
    id: "o4",
    personId: "p4",
    title: "Mentorship anniversary",
    date: "2026-05-14",
    kind: "Anniversary",
  },
];

export function daysBetween(fromDate: Date, isoDate: string) {
  const target = new Date(`${isoDate}T00:00:00`);
  const diff = target.getTime() - fromDate.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function daysSince(isoDate: string, today = getTodayDate()) {
  const past = new Date(`${isoDate}T00:00:00`);
  const diff = today.getTime() - past.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
}

export function scorePerson(person: Person, followUps: FollowUp[], occasions: Occasion[]) {
  const priorityWeight = person.priority === "High" ? 28 : person.priority === "Medium" ? 18 : 10;
  const recencyWeight = Math.min(daysSince(person.lastContacted), 45);
  const followUpWeight = followUps.some((item) => item.personId === person.id && item.status !== "Done") ? 22 : 0;
  const nextOccasion = occasions
    .filter((item) => item.personId === person.id)
    .map((item) => daysBetween(getTodayDate(), item.date))
    .filter((days) => days >= 0)
    .sort((a, b) => a - b)[0];
  const occasionWeight = typeof nextOccasion === "number" && nextOccasion <= 14 ? 16 : 0;

  return priorityWeight + recencyWeight + followUpWeight + occasionWeight;
}

export function formatLongDate(isoDate: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${isoDate}T00:00:00`));
}

function toIsoDate(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
