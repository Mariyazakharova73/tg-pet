"use client";

import { useOrganizer } from "../model/useOrganizer";
import { OrganizerView } from "./OrganizerView";

export function OrganizerPage() {
  return <OrganizerView organizer={useOrganizer()} />;
}
