import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import { seedContacts } from "@/app/seedContacts";
import type { Contact, OutreachType } from "@/app/seedContacts";

const dataDir = path.join(process.cwd(), "data");
const databasePath = path.join(dataDir, "outreach-contacts.json");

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

function mergeSeedContacts(contacts: Contact[]) {
  const existingIds = new Set(contacts.map((contact) => contact.id));
  const missingSeedContacts = seedContacts.filter((contact) => !existingIds.has(contact.id));

  return [...missingSeedContacts, ...contacts].map(normalizeContact);
}

async function ensureDatabase() {
  await mkdir(dataDir, { recursive: true });

  try {
    await readFile(databasePath, "utf8");
  } catch {
    await writeContacts(seedContacts);
  }
}

export async function readContacts() {
  await ensureDatabase();
  const file = await readFile(databasePath, "utf8");
  const parsedContacts = JSON.parse(file) as Contact[];
  const contacts = mergeSeedContacts(parsedContacts);

  if (contacts.length !== parsedContacts.length) {
    await writeContacts(contacts);
  }

  return contacts;
}

export async function writeContacts(contacts: Contact[]) {
  await mkdir(dataDir, { recursive: true });
  const normalizedContacts = contacts.map(normalizeContact);
  const tempPath = `${databasePath}.tmp`;
  await writeFile(tempPath, `${JSON.stringify(normalizedContacts, null, 2)}\n`, "utf8");
  await rename(tempPath, databasePath);
  return normalizedContacts;
}

export async function upsertContact(nextContact: Contact) {
  const contacts = await readContacts();
  const now = new Date().toISOString();
  const normalizedContact = normalizeContact({
    ...nextContact,
    createdAt: nextContact.createdAt || now,
    updatedAt: now,
  });
  const exists = contacts.some((contact) => contact.id === normalizedContact.id);
  const nextContacts = exists
    ? contacts.map((contact) => (contact.id === normalizedContact.id ? normalizedContact : contact))
    : [normalizedContact, ...contacts];

  await writeContacts(nextContacts);
  return normalizedContact;
}

export async function patchContact(id: string, patch: Partial<Contact>) {
  const contacts = await readContacts();
  const existingContact = contacts.find((contact) => contact.id === id);

  if (!existingContact) {
    return null;
  }

  const updatedContact = normalizeContact({
    ...existingContact,
    ...patch,
    id,
    updatedAt: new Date().toISOString(),
  });

  await writeContacts(contacts.map((contact) => (contact.id === id ? updatedContact : contact)));
  return updatedContact;
}

export async function deleteContact(id: string) {
  const contacts = await readContacts();
  const nextContacts = contacts.filter((contact) => contact.id !== id);

  if (nextContacts.length === contacts.length) {
    return false;
  }

  await writeContacts(nextContacts);
  return true;
}
