"use server";

import { revalidatePath } from "next/cache";
import { auth, updateSession } from "@/auth";
import { prisma } from "@/lib/prisma";
import { authText } from "@/lib/text/auth";
import { type Result, authLang } from "@/lib/password.server";

/**
 * A parent setting the name we address them by: in their emails, and to the
 * centre's staff on their children's pages. Only parents: a student's name is
 * the centre's to keep right, and staff's is set by the admin.
 */
export async function renameMe(_prev: Result, formData: FormData): Promise<Result> {
  const session = await auth();
  const t = authText[await authLang()];
  if (session?.user.role !== "PARENT") return { error: t.logInToRename };

  const raw = formData.get("name");
  // Runs of spaces collapse, so "  Mdm   Lim " is saved as "Mdm Lim".
  const name = (typeof raw === "string" ? raw : "").trim().replace(/\s+/g, " ");
  if (!name) return { error: t.enterYourName };
  if (name.length > 100) return { error: t.nameTooLong };

  await prisma.user.update({ where: { id: session.user.id }, data: { name } });
  await updateSession({ user: { name } });
  // The top bar shows the name on every page.
  revalidatePath("/", "layout");
  return { success: t.nameSaved };
}
