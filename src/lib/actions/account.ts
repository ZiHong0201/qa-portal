"use server";

import { revalidatePath } from "next/cache";
import { auth, updateSession } from "@/auth";
import { prisma } from "@/lib/prisma";
import { authText } from "@/lib/text/auth";
import { type Result, authLang } from "@/lib/password.server";
import { NAME_MAX, tidyName } from "@/lib/names";

/**
 * A parent setting the name we address them by: in their emails, and to the
 * centre's staff on their children's pages. Only parents: a student's name is
 * the centre's to keep right, and staff's is set by the admin.
 */
export async function renameMe(_prev: Result, formData: FormData): Promise<Result> {
  const session = await auth();
  const t = authText[await authLang()];
  if (session?.user.role !== "PARENT") return { error: t.logInToRename };

  const name = tidyName(formData.get("name"));
  if (!name) return { error: t.enterYourName };
  if (name.length > NAME_MAX) return { error: t.nameTooLong };

  await prisma.user.update({ where: { id: session.user.id }, data: { name } });
  await updateSession({ user: { name } });
  // The top bar shows the name on every page.
  revalidatePath("/", "layout");
  return { success: t.nameSaved };
}
