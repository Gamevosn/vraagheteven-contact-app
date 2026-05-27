import { NextResponse } from "next/server";

import { readContacts, upsertContact } from "@/lib/outreach-store";
import type { Contact } from "@/app/seedContacts";

export async function GET() {
  try {
    const contacts = await readContacts();
    return NextResponse.json({ contacts });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to read outreach contacts." },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const contact = (await request.json()) as Contact;

    if (!contact.id || !contact.name.trim() || !contact.organization.trim()) {
      return NextResponse.json({ error: "Contact id, name and organization are required." }, { status: 400 });
    }

    const savedContact = await upsertContact(contact);
    return NextResponse.json({ contact: savedContact });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to save outreach contact." },
      { status: 500 },
    );
  }
}
