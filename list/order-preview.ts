import { signal } from "ziran";
import type { HabitRecord } from "../data/records";

// Pointer movement changes only the view; release submits one record commit.
export const orderPreview = signal<HabitRecord[]>([]);
