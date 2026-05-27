"use client";

import {
  CalendarClock,
  Check,
  Clipboard,
  Download,
  Edit3,
  ExternalLink,
  FileText,
  MailCheck,
  Plus,
  Save,
  Search,
  Send,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { FormEvent, useEffect, useMemo, useState } from "react";

import { seedContacts } from "./seedContacts";
import type { Contact, ContactStatus, OutreachType } from "./seedContacts";

type ContactForm = Omit<Required<Contact>, "id" | "createdAt" | "updatedAt">;

const statuses: ContactStatus[] = ["Nieuw", "Te contacteren", "Verzonden", "Opvolgen", "Reactie ontvangen", "Afgerond"];

const statusStyles: Record<ContactStatus, string> = {
  Nieuw: "bg-slate-100 text-slate-700 ring-slate-200",
  "Te contacteren": "bg-sky-50 text-sky-700 ring-sky-200",
  Verzonden: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  Opvolgen: "bg-amber-50 text-amber-800 ring-amber-200",
  "Reactie ontvangen": "bg-teal-50 text-teal-800 ring-teal-200",
  Afgerond: "bg-emerald-50 text-emerald-800 ring-emerald-200",
};

const emptyForm: ContactForm = {
  outreachType: "Email",
  name: "",
  organization: "",
  role: "",
  email: "",
  instagram: "",
  tiktok: "",
  channel: "E-mail",
  status: "Nieuw",
  followUpDate: "",
  context: "",
  notes: "",
};

const starterContacts: Contact[] = seedContacts;

type ContactsResponse = {
  contacts: Contact[];
};

type ContactResponse = {
  contact: Contact;
};

async function parseApiResponse<T>(response: Response) {
  const payload = (await response.json()) as T & { error?: string };

  if (!response.ok) {
    throw new Error(payload.error ?? "Outreach request failed.");
  }

  return payload;
}

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `contact-${Date.now()}`;
}

function formatDateLabel(dateValue: string) {
  if (!dateValue) {
    return "Geen datum";
  }

  return new Intl.DateTimeFormat("nl-BE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(`${dateValue}T12:00:00`));
}

function getDateAfterDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function getOutreachType(contact: Contact): OutreachType {
  return contact.outreachType ?? "Email";
}

function normalizeContact(contact: Contact): Contact {
  return {
    ...contact,
    outreachType: getOutreachType(contact),
    instagram: contact.instagram ?? "",
    tiktok: contact.tiktok ?? "",
  };
}

function csvCell(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

function generateTemplate(contact: Contact) {
  const organizationName = contact.organization || "jullie organisatie";

  return `Dag ${contact.name || "team"},

Ik ben bezig met VraagHetEven, een laagdrempelig videoproject dat jongeren helpt met praktische vragen rond volwassen worden, administratie, geldzaken en zelfstandiger worden.

Ik kwam bij ${organizationName} terecht omdat jullie dicht bij jongeren staan en goed zicht hebben op wat er bij hen leeft.

Ik ben momenteel aan het onderzoeken rond welke onderwerpen jongeren het meest vragen hebben. Daarom wou ik graag aftoetsen:

- Over welke praktische thema's krijgen jullie vaak vragen van jongeren?
- Zijn er onderwerpen waarvan jullie merken dat jongeren ze moeilijk, onduidelijk of spannend vinden?
- Zijn er thema's waarvoor korte, duidelijke video's nuttig zouden kunnen zijn?

Daarnaast vroeg ik me af of er op termijn een eenvoudige samenwerking mogelijk zou zijn. Bijvoorbeeld: wanneer ik een video maak rond een thema dat aansluit bij jullie werking, kan ik jullie organisatie vermelden als relevante plek voor extra info of ondersteuning. Omgekeerd kunnen jullie de video delen met jullie netwerk als die nuttig is voor jullie doelgroep.

Uiteraard alleen als de inhoud inhoudelijk klopt, relevant is en jullie daar zelf achter staan.

Zou het mogelijk zijn om hierover kort jullie feedback te krijgen, of eventueel de juiste contactpersoon hiervoor door te sturen?`;
}

function generateSocialTemplate(contact: Contact) {
  const organizationName = contact.organization || contact.name || "jullie";

  return `Dag ${contact.name || "team"}, ik ben bezig met VraagHetEven: korte video's die jongeren helpen met praktische vragen rond volwassen worden, administratie en geldzaken.

Ik zag dat ${organizationName} ook jongeren informeert via social media. Mag ik kort vragen over welke praktische thema's jullie vaak vragen krijgen van jongeren?

Als er een match is, lijkt een eenvoudige samenwerking mij interessant: ik kan jullie organisatie vermelden bij relevante thema's, en jullie kunnen een video delen als die nuttig is voor jullie netwerk. Uiteraard alleen als de inhoud klopt en bij jullie past.`;
}

function generateSubject() {
  return "Vraag rond jongerenvragen en mogelijke samenwerking";
}

function createOutlookLink(contact: Contact, subject: string, body: string) {
  const recipient = contact.email.trim();
  const query = new URLSearchParams({
    path: "/mail/action/compose",
    to: recipient,
    subject,
    body,
  });

  return `https://outlook.office.com/owa/?${query.toString()}`;
}

function createMailtoLink(contact: Contact, subject: string, body: string) {
  const recipient = contact.email.trim();
  const query = new URLSearchParams({
    subject,
    body,
  });

  return `mailto:${encodeURIComponent(recipient)}?${query.toString()}`;
}

function createInstagramLink(handle: string) {
  return `https://www.instagram.com/${handle.replace("@", "")}/`;
}

function createTiktokLink(handle: string) {
  return `https://www.tiktok.com/${handle.startsWith("@") ? handle : `@${handle}`}`;
}

export default function OutreachTrackerPage() {
  const [contacts, setContacts] = useState<Contact[]>(starterContacts);
  const [form, setForm] = useState<ContactForm>(emptyForm);
  const [activeTab, setActiveTab] = useState<OutreachType>("Email");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>(starterContacts[0]?.id ?? "");
  const [query, setQuery] = useState("");
  const [emailOnly, setEmailOnly] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [statusDialogContactId, setStatusDialogContactId] = useState<string | null>(null);
  const [templateCopied, setTemplateCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadContacts() {
      try {
        const payload = await parseApiResponse<ContactsResponse>(await fetch("/api/outreach"));
        const nextContacts = payload.contacts.map(normalizeContact);

        if (!isMounted) {
          return;
        }

        setContacts(nextContacts);
        setSelectedId(nextContacts.find((contact) => getOutreachType(contact) === "Email")?.id ?? nextContacts[0]?.id ?? "");
        setSaveError("");
      } catch (error) {
        if (isMounted) {
          setSaveError(error instanceof Error ? error.message : "Kon contacten niet laden.");
        }
      } finally {
        if (isMounted) {
      }
    }
    }

    loadContacts();

    return () => {
      isMounted = false;
    };
  }, []);

  const tabContacts = contacts.filter((contact) => getOutreachType(contact) === activeTab);
  const selectedContact = contacts.find((contact) => contact.id === selectedId) ?? tabContacts[0] ?? contacts[0];
  const statusDialogContact = contacts.find((contact) => contact.id === statusDialogContactId);
  const generatedTemplate = selectedContact
    ? getOutreachType(selectedContact) === "Socials"
      ? generateSocialTemplate(selectedContact)
      : generateTemplate(selectedContact)
    : "";
  const generatedSubject = generateSubject();

  const dashboard = useMemo(() => {
    const dueToday = tabContacts.filter((contact) => {
      if (!contact.followUpDate) {
        return false;
      }

      const today = new Date();
      const todayValue = today.toISOString().slice(0, 10);
      return contact.followUpDate <= todayValue && contact.status !== "Afgerond";
    }).length;

    return {
      total: tabContacts.length,
      open: tabContacts.filter((contact) => contact.status !== "Afgerond").length,
      dueToday,
      replies: tabContacts.filter((contact) => contact.status === "Reactie ontvangen").length,
    };
  }, [tabContacts]);

  const visibleTabContacts = activeTab === "Email" && emailOnly
    ? tabContacts.filter((contact) => contact.email.trim().length > 0)
    : tabContacts;

  const filteredContacts = visibleTabContacts.filter((contact) => {
    const haystack =
      `${contact.name} ${contact.organization} ${contact.role} ${contact.email} ${contact.instagram ?? ""} ${contact.tiktok ?? ""} ${contact.context}`.toLowerCase();
    return haystack.includes(query.toLowerCase());
  });

  const tabCounts = {
    Email: contacts.filter((contact) => getOutreachType(contact) === "Email").length,
    Socials: contacts.filter((contact) => getOutreachType(contact) === "Socials").length,
  };

  function updateForm<K extends keyof ContactForm>(field: K, value: ContactForm[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function saveContact(contact: Contact) {
    const payload = await parseApiResponse<ContactResponse>(
      await fetch("/api/outreach", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(contact),
      }),
    );

    return normalizeContact(payload.contact);
  }

  async function patchStoredContact(id: string, patch: Partial<Contact>) {
    const payload = await parseApiResponse<ContactResponse>(
      await fetch(`/api/outreach/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      }),
    );

    return normalizeContact(payload.contact);
  }

  async function deleteStoredContact(id: string) {
    await parseApiResponse<{ ok: boolean }>(
      await fetch(`/api/outreach/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }),
    );
  }

  function handleTabChange(tab: OutreachType) {
    setActiveTab(tab);
    setQuery("");
    setEmailOnly(false);
    setEditingId(null);
    setForm({ ...emptyForm, outreachType: tab, channel: tab === "Email" ? "E-mail" : "Instagram/TikTok DM" });
    setSelectedId(contacts.find((contact) => getOutreachType(contact) === tab)?.id ?? "");
  }

  function resetForm() {
    setForm({ ...emptyForm, outreachType: activeTab, channel: activeTab === "Email" ? "E-mail" : "Instagram/TikTok DM" });
    setEditingId(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.name.trim() || !form.organization.trim()) {
      return;
    }

    const now = new Date().toISOString();

    if (editingId) {
      const previousContacts = contacts;
      const nextContact = {
        ...contacts.find((contact) => contact.id === editingId),
        ...form,
        id: editingId,
        createdAt: contacts.find((contact) => contact.id === editingId)?.createdAt ?? now,
        updatedAt: now,
      } as Contact;

      setContacts((current) =>
        current.map((contact) =>
          contact.id === editingId
            ? nextContact
            : contact,
        ),
      );
      setSelectedId(editingId);
      resetForm();
      try {
        const savedContact = await saveContact(nextContact);
        setContacts((current) => current.map((contact) => (contact.id === savedContact.id ? savedContact : contact)));
        setSaveError("");
      } catch (error) {
        setContacts(previousContacts);
        setSaveError(error instanceof Error ? error.message : "Kon contact niet bewaren.");
      }
      return;
    }

    const newContact: Contact = {
      ...form,
      id: createId(),
      createdAt: now,
      updatedAt: now,
    };

    const previousContacts = contacts;
    setContacts((current) => [newContact, ...current]);
    setSelectedId(newContact.id);
    resetForm();
    try {
      const savedContact = await saveContact(newContact);
      setContacts((current) => current.map((contact) => (contact.id === savedContact.id ? savedContact : contact)));
      setSaveError("");
    } catch (error) {
      setContacts(previousContacts);
      setSaveError(error instanceof Error ? error.message : "Kon contact niet bewaren.");
    }
  }

  function startEditing(contact: Contact) {
    setForm({
      outreachType: getOutreachType(contact),
      name: contact.name,
      organization: contact.organization,
      role: contact.role,
      email: contact.email,
      instagram: contact.instagram ?? "",
      tiktok: contact.tiktok ?? "",
      channel: contact.channel,
      status: contact.status,
      followUpDate: contact.followUpDate,
      context: contact.context,
      notes: contact.notes,
    });
    setActiveTab(getOutreachType(contact));
    setEditingId(contact.id);
    setSelectedId(contact.id);
  }

  async function removeContact(id: string) {
    const previousContacts = contacts;
    setContacts((current) => current.filter((contact) => contact.id !== id));
    if (selectedId === id) {
      setSelectedId(contacts.find((contact) => contact.id !== id)?.id ?? "");
    }
    if (editingId === id) {
      resetForm();
    }
    try {
      await deleteStoredContact(id);
      setSaveError("");
    } catch (error) {
      setContacts(previousContacts);
      setSaveError(error instanceof Error ? error.message : "Kon contact niet verwijderen.");
    }
  }

  async function updateStatus(id: string, status: ContactStatus) {
    const previousContacts = contacts;
    setContacts((current) =>
      current.map((contact) =>
        contact.id === id
          ? {
              ...contact,
              status,
              updatedAt: new Date().toISOString(),
            }
          : contact,
      ),
    );
    try {
      await patchStoredContact(id, { status });
      setSaveError("");
    } catch (error) {
      setContacts(previousContacts);
      setSaveError(error instanceof Error ? error.message : "Kon status niet bewaren.");
    }
  }

  async function updateFollowUpDate(id: string, followUpDate: string) {
    const previousContacts = contacts;
    setContacts((current) =>
      current.map((contact) =>
        contact.id === id
          ? {
              ...contact,
              followUpDate,
              updatedAt: new Date().toISOString(),
            }
          : contact,
      ),
    );
    try {
      await patchStoredContact(id, { followUpDate });
      setSaveError("");
    } catch (error) {
      setContacts(previousContacts);
      setSaveError(error instanceof Error ? error.message : "Kon opvolgdatum niet bewaren.");
    }
  }

  async function updateWorkflowPhase(id: string, status: ContactStatus, followUpDate?: string) {
    const previousContacts = contacts;
    setContacts((current) =>
      current.map((contact) =>
        contact.id === id
          ? {
              ...contact,
              status,
              followUpDate: followUpDate ?? contact.followUpDate,
              updatedAt: new Date().toISOString(),
            }
          : contact,
      ),
    );
    setStatusDialogContactId(null);
    try {
      await patchStoredContact(id, { status, ...(followUpDate !== undefined ? { followUpDate } : {}) });
      setSaveError("");
    } catch (error) {
      setContacts(previousContacts);
      setSaveError(error instanceof Error ? error.message : "Kon workflowfase niet bewaren.");
    }
  }

  function openOutlookCompose(contact: Contact) {
    window.open(createOutlookLink(contact, generatedSubject, generatedTemplate), "_blank", "noopener,noreferrer");
    setStatusDialogContactId(contact.id);
  }

  function openSocialProfile(contact: Contact, platform: "instagram" | "tiktok") {
    const handle = platform === "instagram" ? contact.instagram : contact.tiktok;

    if (!handle) {
      return;
    }

    const url = platform === "instagram" ? createInstagramLink(handle) : createTiktokLink(handle);
    window.open(url, "_blank", "noopener,noreferrer");
    setStatusDialogContactId(contact.id);
  }

  async function copyTemplate() {
    await navigator.clipboard.writeText(generatedTemplate);
    setTemplateCopied(true);
    window.setTimeout(() => setTemplateCopied(false), 1600);
  }

  function exportCsv() {
    const headers = [
      "Type",
      "Naam",
      "Organisatie",
      "Rol",
      "E-mail",
      "Instagram",
      "TikTok",
      "Kanaal",
      "Status",
      "Opvolgdatum",
      "Context",
      "Notities",
      "Aangemaakt",
      "Bijgewerkt",
    ];
    const rows = contacts.map((contact) => [
      getOutreachType(contact),
      contact.name,
      contact.organization,
      contact.role,
      contact.email,
      contact.instagram ?? "",
      contact.tiktok ?? "",
      contact.channel,
      contact.status,
      contact.followUpDate,
      contact.context,
      contact.notes,
      contact.createdAt,
      contact.updatedAt,
    ]);
    const csv = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "vraagheteven-outreach.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="min-h-screen bg-[#f6f4ed] text-slate-950">
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-5 py-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-teal-700">VraagHetEven</p>
            <h1 className="mt-2 text-3xl font-black tracking-normal text-slate-950 sm:text-4xl">Outreach tracker</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
              Houd contacten, opvolging en persoonlijke berichttemplates bij. Deze tool verstuurt niets automatisch:
              elk bericht blijft onder jouw controle.
            </p>
          </div>

          <button
            className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-slate-950 px-4 text-sm font-bold text-white transition hover:bg-teal-800"
            onClick={exportCsv}
            type="button"
          >
            <Download size={18} />
            Export CSV
          </button>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-7xl gap-5 px-5 py-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <Metric label="Contacten" value={dashboard.total} />
            <Metric label="Open" value={dashboard.open} />
            <Metric label="Opvolging" value={dashboard.dueToday} />
            <Metric label="Reacties" value={dashboard.replies} />
          </div>

          {saveError ? (
            <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
              {saveError}
            </div>
          ) : null}

          <form className="rounded-md border border-slate-200 bg-white p-4 shadow-sm" onSubmit={handleSubmit}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-base font-black text-slate-950">{editingId ? "Contact bewerken" : "Contact toevoegen"}</h2>
              {editingId ? (
                <button className="text-sm font-semibold text-slate-500 hover:text-slate-950" onClick={resetForm} type="button">
                  Annuleer
                </button>
              ) : null}
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Type</span>
                <select
                  className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  value={form.outreachType}
                  onChange={(event) => {
                    const nextType = event.target.value as OutreachType;
                    updateForm("outreachType", nextType);
                    updateForm("channel", nextType === "Email" ? "E-mail" : "Instagram/TikTok DM");
                  }}
                >
                  <option value="Email">Email</option>
                  <option value="Socials">Socials</option>
                </select>
              </label>
              <Field label="Naam" required value={form.name} onChange={(value) => updateForm("name", value)} />
              <Field
                label="Organisatie"
                required
                value={form.organization}
                onChange={(value) => updateForm("organization", value)}
              />
              <Field label="Rol" value={form.role} onChange={(value) => updateForm("role", value)} />
              <Field label="E-mail" type="email" value={form.email} onChange={(value) => updateForm("email", value)} />
              {form.outreachType === "Socials" ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                  <Field label="Instagram" value={form.instagram} onChange={(value) => updateForm("instagram", value)} />
                  <Field label="TikTok" value={form.tiktok} onChange={(value) => updateForm("tiktok", value)} />
                </div>
              ) : null}
              <Field label="Kanaal" value={form.channel} onChange={(value) => updateForm("channel", value)} />

              <label className="block">
                <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Status</span>
                <select
                  className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  value={form.status}
                  onChange={(event) => updateForm("status", event.target.value as ContactStatus)}
                >
                  {statuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>

              <Field
                label="Opvolgdatum"
                type="date"
                value={form.followUpDate}
                onChange={(value) => updateForm("followUpDate", value)}
              />

              <TextArea
                label="Waarom relevant?"
                value={form.context}
                onChange={(value) => updateForm("context", value)}
              />
              <TextArea label="Notities" value={form.notes} onChange={(value) => updateForm("notes", value)} />
            </div>

            <button
              className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-teal-700 px-4 text-sm font-black text-white transition hover:bg-teal-800"
              type="submit"
            >
              {editingId ? <Save size={18} /> : <Plus size={18} />}
              {editingId ? "Wijzigingen bewaren" : "Contact toevoegen"}
            </button>
          </form>
        </aside>

        <div className="space-y-5">
          <div className="grid gap-2 rounded-md border border-slate-200 bg-white p-2 shadow-sm sm:grid-cols-2">
            {(["Email", "Socials"] as OutreachType[]).map((tab) => (
              <button
                className={`flex h-11 items-center justify-center gap-2 rounded-md px-4 text-sm font-black transition ${
                  activeTab === tab
                    ? "bg-slate-950 text-white"
                    : "bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-950"
                }`}
                key={tab}
                onClick={() => handleTabChange(tab)}
                type="button"
              >
                {tab}
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    activeTab === tab ? "bg-white/18 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {tabCounts[tab]}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3 rounded-md border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <input
                className="h-11 w-full rounded-md border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                placeholder={`Zoek in ${activeTab.toLowerCase()} op naam, organisatie, rol of context`}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <div className="flex items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 ring-1 ring-amber-200">
              <MailCheck size={16} />
              Handmatige controle verplicht
            </div>
            {activeTab === "Email" ? (
              <label className="flex h-10 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700">
                <input
                  className="h-4 w-4 accent-teal-700"
                  checked={emailOnly}
                  onChange={(event) => setEmailOnly(event.target.checked)}
                  type="checkbox"
                />
                Alleen met e-mail
              </label>
            ) : null}
          </div>

          <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="overflow-x-auto rounded-md border border-slate-200 bg-white shadow-sm">
              <div className="grid min-w-[780px] grid-cols-[1.1fr_1fr_170px_150px_86px] border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs font-black uppercase tracking-[0.12em] text-slate-500">
                <span>Contact</span>
                <span>Context</span>
                <span>Status</span>
                <span>Opvolgdatum</span>
                <span className="text-right">Acties</span>
              </div>

              <div className="max-h-[720px] min-w-[780px] overflow-y-auto">
                {filteredContacts.length ? (
                  filteredContacts.map((contact) => (
                    <article
                      className={`grid grid-cols-[1.1fr_1fr_170px_150px_86px] gap-3 border-b border-slate-100 px-4 py-4 transition last:border-b-0 ${
                        selectedId === contact.id ? "bg-teal-50/55" : "bg-white hover:bg-slate-50"
                      }`}
                      key={contact.id}
                    >
                      <button className="text-left" onClick={() => setSelectedId(contact.id)} type="button">
                        <span className="flex items-center gap-2 text-sm font-black text-slate-950">
                          <UserRound size={17} />
                          {contact.name}
                        </span>
                        <span className="mt-1 block text-sm text-slate-600">{contact.organization}</span>
                        <span className="mt-1 block text-xs text-slate-500">
                          {contact.role || contact.email || contact.instagram || contact.tiktok || contact.channel}
                        </span>
                      </button>

                      <button className="text-left text-sm leading-5 text-slate-600" onClick={() => setSelectedId(contact.id)} type="button">
                        {contact.context || contact.notes || "Geen context toegevoegd."}
                      </button>

                      <select
                        className={`h-10 rounded-md px-2 text-sm font-bold outline-none ring-1 ${statusStyles[contact.status]}`}
                        value={contact.status}
                        onChange={(event) => updateStatus(contact.id, event.target.value as ContactStatus)}
                      >
                        {statuses.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>

                      <label className="relative">
                        <CalendarClock className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                        <input
                          className="h-10 w-full rounded-md border border-slate-200 bg-white pl-8 pr-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                          type="date"
                          value={contact.followUpDate}
                          onChange={(event) => updateFollowUpDate(contact.id, event.target.value)}
                        />
                      </label>

                      <div className="flex items-center justify-end gap-1">
                        <IconButton label="Bewerk contact" onClick={() => startEditing(contact)}>
                          <Edit3 size={17} />
                        </IconButton>
                        <IconButton label="Verwijder contact" onClick={() => removeContact(contact.id)}>
                          <Trash2 size={17} />
                        </IconButton>
                      </div>
                    </article>
                  ))
                ) : (
                  <div className="px-4 py-10 text-center text-sm text-slate-500">Geen contacten gevonden.</div>
                )}
              </div>
            </div>

            <aside className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700">Template</p>
                  <h2 className="mt-1 text-lg font-black text-slate-950">{selectedContact?.name ?? "Geen contact"}</h2>
                  <p className="mt-1 text-sm text-slate-500">{selectedContact?.organization ?? "Selecteer een contact."}</p>
                </div>
                <FileText className="mt-1 text-slate-400" size={22} />
              </div>

              {selectedContact ? (
                <>
                  <div className="mb-3 grid grid-cols-2 gap-2 text-xs">
                    <InfoPill label="Status" value={selectedContact.status} />
                    <InfoPill label="Opvolging" value={formatDateLabel(selectedContact.followUpDate)} />
                  </div>

                  {getOutreachType(selectedContact) === "Email" ? (
                    <div className="mb-3 rounded-md border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">Onderwerp</p>
                      <p className="mt-1 text-sm font-semibold text-slate-800">{generatedSubject}</p>
                    </div>
                  ) : (
                    <div className="mb-3 grid grid-cols-2 gap-2 text-xs">
                      <InfoPill label="Instagram" value={selectedContact.instagram || "Nog invullen"} />
                      <InfoPill label="TikTok" value={selectedContact.tiktok || "Nog invullen"} />
                    </div>
                  )}

                  <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-700">
                    {generatedTemplate}
                  </pre>

                  <div className="mt-4 grid gap-2 sm:grid-cols-3">
                    <button
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-slate-950 px-4 text-sm font-black text-white transition hover:bg-teal-800"
                      onClick={copyTemplate}
                      type="button"
                    >
                      {templateCopied ? <Check size={18} /> : <Clipboard size={18} />}
                      {templateCopied ? "Gekopieerd" : "Kopieer template"}
                    </button>

                    {getOutreachType(selectedContact) === "Email" ? (
                      <>
                        <button
                          className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-md px-4 text-sm font-black transition ${
                            selectedContact.email
                              ? "bg-teal-700 text-white hover:bg-teal-800"
                              : "pointer-events-none bg-slate-100 text-slate-400"
                          }`}
                          disabled={!selectedContact.email}
                          onClick={() => openOutlookCompose(selectedContact)}
                          type="button"
                        >
                          <Send size={18} />
                          Outlook
                        </button>

                        <a
                          aria-disabled={!selectedContact.email}
                          className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-md px-4 text-sm font-black ring-1 transition ${
                            selectedContact.email
                              ? "bg-white text-slate-800 ring-slate-200 hover:bg-slate-50"
                              : "pointer-events-none bg-slate-100 text-slate-400 ring-slate-100"
                          }`}
                          href={selectedContact.email ? createMailtoLink(selectedContact, generatedSubject, generatedTemplate) : undefined}
                        >
                          <ExternalLink size={18} />
                          Mail-app
                        </a>
                      </>
                    ) : (
                      <>
                        <button
                          className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-md px-4 text-sm font-black transition ${
                            selectedContact.instagram
                              ? "bg-teal-700 text-white hover:bg-teal-800"
                              : "pointer-events-none bg-slate-100 text-slate-400"
                          }`}
                          disabled={!selectedContact.instagram}
                          onClick={() => openSocialProfile(selectedContact, "instagram")}
                          type="button"
                        >
                          <Send size={18} />
                          Instagram
                        </button>

                        <button
                          className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-md px-4 text-sm font-black ring-1 transition ${
                            selectedContact.tiktok
                              ? "bg-white text-slate-800 ring-slate-200 hover:bg-slate-50"
                              : "pointer-events-none bg-slate-100 text-slate-400 ring-slate-100"
                          }`}
                          disabled={!selectedContact.tiktok}
                          onClick={() => openSocialProfile(selectedContact, "tiktok")}
                          type="button"
                        >
                          <ExternalLink size={18} />
                          TikTok
                        </button>
                      </>
                    )}
                  </div>

                  <p className="mt-3 text-xs leading-5 text-slate-500">
                    Gebruik dit als vertrekpunt. De knoppen openen alleen een concept of profiel; jij controleert en verstuurt zelf.
                  </p>
                </>
              ) : (
                <p className="text-sm text-slate-500">Voeg een contact toe om een template te genereren.</p>
              )}
            </aside>
          </div>
        </div>
      </section>

      {statusDialogContact ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 px-4 py-6">
          <section
            aria-labelledby="status-dialog-title"
            className="w-full max-w-lg rounded-md border border-slate-200 bg-white p-5 shadow-2xl"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-teal-700">Actie geopend</p>
                <h2 id="status-dialog-title" className="mt-1 text-xl font-black text-slate-950">
                  Welke fase zet je nu?
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Kies de nieuwe status voor {statusDialogContact.organization}. Dit verandert alleen je tracker.
                </p>
              </div>
              <button
                aria-label="Sluit statusscherm"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-950"
                onClick={() => setStatusDialogContactId(null)}
                type="button"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-5 grid gap-2">
              <button
                className="flex items-center justify-between rounded-md border border-indigo-200 bg-indigo-50 px-4 py-3 text-left text-sm font-black text-indigo-900 transition hover:bg-indigo-100"
                onClick={() => updateWorkflowPhase(statusDialogContact.id, "Verzonden", getDateAfterDays(7))}
                type="button"
              >
                <span>Verzonden, opvolging over 7 dagen</span>
                <Check size={18} />
              </button>

              <button
                className="flex items-center justify-between rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm font-black text-amber-900 transition hover:bg-amber-100"
                onClick={() => updateWorkflowPhase(statusDialogContact.id, "Opvolgen")}
                type="button"
              >
                <span>Opvolgen</span>
                <CalendarClock size={18} />
              </button>

              <div className="grid gap-2 sm:grid-cols-2">
                {statuses
                  .filter((status) => status !== "Verzonden" && status !== "Opvolgen")
                  .map((status) => (
                    <button
                      className={`rounded-md px-3 py-3 text-sm font-bold ring-1 transition hover:brightness-95 ${statusStyles[status]}`}
                      key={status}
                      onClick={() => updateWorkflowPhase(statusDialogContact.id, status)}
                      type="button"
                    >
                      {status}
                    </button>
                  ))}
              </div>
            </div>

            <p className="mt-4 text-xs leading-5 text-slate-500">
              Tip: kies “Verzonden” pas nadat je de mail in Outlook effectief zelf hebt verstuurd.
            </p>
          </section>
        </div>
      ) : null}
    </main>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-black text-slate-950">{value}</p>
    </div>
  );
}

function Field({
  label,
  onChange,
  required = false,
  type = "text",
  value,
}: {
  label: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: string;
  value: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{label}</span>
      <input
        className="mt-1 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
        required={required}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function TextArea({ label, onChange, value }: { label: string; onChange: (value: string) => void; value: string }) {
  return (
    <label className="block">
      <span className="text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{label}</span>
      <textarea
        className="mt-1 min-h-20 w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function IconButton({
  children,
  label,
  onClick,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={label}
      className="grid h-9 w-9 place-items-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-950"
      onClick={onClick}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}

function InfoPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-white px-3 py-2">
      <p className="font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
      <p className="mt-1 font-semibold text-slate-700">{value}</p>
    </div>
  );
}
